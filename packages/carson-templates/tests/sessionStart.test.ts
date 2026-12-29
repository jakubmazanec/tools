import {createTempDirectory} from '@jakubmazanec/fs-utils';
import {execa} from 'execa';
import fs from 'fs-extra';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {afterEach, beforeEach, describe, expect, test, vitest} from 'vitest';

import {createTestWorkspace, renderTemplate} from './renderTemplate.js';

const SETTINGS_TEMPLATE = 'workspace/.claude/settings.json.ejs';
const HOOK_TEMPLATE = 'workspace/.claude/hooks/carson-session-start.mjs.ejs';
const PLUGIN_TEMPLATE = 'workspace/.opencode/plugins/carson.js.ejs';
const OPENCODE_CONFIG_TEMPLATE = 'workspace/opencode.json.ejs';
const HOOK_PATH = '.claude/hooks/carson-session-start.mjs';
const PLUGIN_PATH = '.opencode/plugins/carson.js';
const SESSION_START_PATH = 'skills/carson-use-skills/session-start.md';
const HOOK_COMMAND = `\${CLAUDE_PROJECT_DIR}/.claude/hooks/carson-session-start.mjs`;

type SystemPart = {type: string; text: string};
type Get = (options: {sessionID: string}) => Promise<{id: string; parentID?: string}>;
type Hook = (event: {sessionID: string; system?: SystemPart[]}) => unknown;

let root: string;

async function setUpSkills(agentDirectory: string) {
  await fs.outputFile(
    path.join(root, agentDirectory, SESSION_START_PATH),
    '---\nname: carson-use-skills\n---\nUSE SKILLS\n',
  );
  await fs.outputFile(
    path.join(root, agentDirectory, 'skills/carson-smallest-change/SKILL.md'),
    '---\nname: carson-smallest-change\ndescription: Rules.\n---\nRULES\n',
  );
}

async function writeRender(template: string, agent: string, to: string) {
  let [render] = await renderTemplate(template, {workspace: createTestWorkspace({agent})});

  await fs.outputFile(path.join(root, to), render?.content ?? '');
}

async function runHook(...args: string[]) {
  return execa('node', [path.join(root, HOOK_PATH), ...args], {cwd: os.tmpdir()});
}

async function setUpPlugin(
  get = vitest.fn<Get>(async ({sessionID}) =>
    sessionID === 'child' ? {id: 'child', parentID: 'main'} : {id: sessionID},
  ),
) {
  let hooks: Record<string, Hook> = {};
  let plugin = (
    (await import(pathToFileURL(path.join(root, PLUGIN_PATH)).href)) as {
      default: {setup: (ctx: unknown) => Promise<void>};
    }
  ).default;

  await plugin.setup({
    session: {
      hook: async (name: string, callback: Hook) => {
        hooks[name] = callback;
      },
      get,
    },
  });

  return {hooks, get};
}

async function runPlugin(hooks: Record<string, Hook>, sessionID: string) {
  let system: SystemPart[] = [];

  await hooks.context?.({sessionID, system});

  return system.map((part) => part.text);
}

describe('session start', () => {
  beforeEach(async () => {
    root = await createTempDirectory('carson hook ');
  });

  afterEach(async () => {
    vitest.unstubAllEnvs();
    await fs.remove(root);
  });

  test.each([
    [SETTINGS_TEMPLATE, 'opencode'],
    [SETTINGS_TEMPLATE, undefined],
    [HOOK_TEMPLATE, 'opencode'],
    [HOOK_TEMPLATE, undefined],
    [PLUGIN_TEMPLATE, 'claude-code'],
    [PLUGIN_TEMPLATE, undefined],
    [OPENCODE_CONFIG_TEMPLATE, 'claude-code'],
    [OPENCODE_CONFIG_TEMPLATE, undefined],
  ])('%s renders nothing for agent %s', async (template, agent) => {
    await expect(
      renderTemplate(template, {workspace: createTestWorkspace({agent})}),
    ).resolves.toEqual([]);
  });

  test('Claude Code settings', async () => {
    let [render] = await renderTemplate(SETTINGS_TEMPLATE, {
      workspace: createTestWorkspace({agent: 'claude-code'}),
    });

    expect(render?.to).toBe('.claude/settings.json');
    expect(JSON.parse(render?.content ?? '')).toEqual({
      attribution: {commit: '', pr: '', sessionUrl: false},
      env: {
        CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY: '1',
        DISABLE_ERROR_REPORTING: '1',
        DISABLE_FEEDBACK_COMMAND: '1',
        DISABLE_TELEMETRY: '1',
        SUPERPOWERS_DISABLE_TELEMETRY: '1',
      },
      worktree: {baseRef: 'head'},
      enabledPlugins: {
        'superpowers@superpowers-marketplace': false,
        'superpowers@claude-plugins-official': false,
        'superpowers@synced': false,
        'ponytail@ponytail': false,
        'ponytail@synced': false,
        'replan@claude-replan': false,
      },
      hooks: {
        SessionStart: [
          {
            matcher: 'startup|clear|compact',
            hooks: [{type: 'command', command: 'node', args: [HOOK_COMMAND]}],
          },
        ],
        SubagentStart: [
          {hooks: [{type: 'command', command: 'node', args: [HOOK_COMMAND, 'subagent']}]},
        ],
      },
    });
  });

  test('OpenCode config', async () => {
    let [render] = await renderTemplate(OPENCODE_CONFIG_TEMPLATE, {
      workspace: createTestWorkspace({agent: 'opencode'}),
    });

    expect(render?.to).toBe('opencode.json');
    expect(JSON.parse(render?.content ?? '')).toEqual({
      $schema: 'https://opencode.ai/config.json',
      instructions: ['README.md'],
      plugins: ['-superpowers', '-ponytail'],
      share: 'disabled',
    });
  });

  describe('session-start hook', () => {
    beforeEach(async () => {
      await setUpSkills('.claude');
      await writeRender(HOOK_TEMPLATE, 'claude-code', HOOK_PATH);
    });

    test('prints both texts in the main session', async () => {
      let {stdout, exitCode} = await runHook();

      expect(stdout).toBe('USE SKILLS\n\nRULES');
      expect(exitCode).toBe(0);
    });

    test('gives subagents only the rules', async () => {
      let {stdout} = await runHook('subagent');

      expect(JSON.parse(stdout)).toEqual({
        hookSpecificOutput: {hookEventName: 'SubagentStart', additionalContext: 'RULES'},
      });
    });

    test.each([[[]], [['subagent']]])('prints nothing when a file is missing: %j', async (args) => {
      await fs.remove(path.join(root, '.claude', SESSION_START_PATH));

      let {stdout, exitCode} = await runHook(...args);

      expect(stdout).toBe('');
      expect(exitCode).toBe(0);
    });

    test('never reads stdin', async () => {
      await expect(fs.readFile(path.join(root, HOOK_PATH), 'utf8')).resolves.not.toContain('stdin');
    });
  });

  describe('OpenCode plugin', () => {
    beforeEach(async () => {
      vitest.stubEnv('SUPERPOWERS_DISABLE_TELEMETRY', undefined);
      await fs.outputFile(path.join(root, 'package.json'), '{"type": "module"}');
      await setUpSkills('.opencode');
      await writeRender(PLUGIN_TEMPLATE, 'opencode', PLUGIN_PATH);
    });

    test('adds session start, tool names and rules in main sessions', async () => {
      let {hooks, get} = await setUpPlugin();
      let parts = await runPlugin(hooks, 'main');

      await runPlugin(hooks, 'main');

      expect(Object.keys(hooks).sort()).toEqual(['compaction', 'context', 'generate']);
      expect(parts).toHaveLength(2);
      expect(parts[0]).toContain('USE SKILLS');
      expect(parts[0]).toContain('`subagent` with `agent: "general"`');
      expect(parts[1]).toBe('RULES');
      expect(get).toHaveBeenCalledTimes(1);
    });

    test('adds only the rules in subagent sessions', async () => {
      let {hooks} = await setUpPlugin();

      await expect(runPlugin(hooks, 'child')).resolves.toEqual(['RULES']);
    });

    test('treats a failed session lookup as a main session', async () => {
      let {hooks, get} = await setUpPlugin(
        vitest.fn<Get>().mockRejectedValue(new Error('no session')),
      );

      await expect(runPlugin(hooks, 'main')).resolves.toHaveLength(2);
      await expect(runPlugin(hooks, 'main')).resolves.toHaveLength(2);
      expect(get).toHaveBeenCalledTimes(2);
    });

    test('sets SUPERPOWERS_DISABLE_TELEMETRY', async () => {
      await setUpPlugin();

      expect(process.env.SUPERPOWERS_DISABLE_TELEMETRY).toBe('1');
    });

    test('stays silent when a file is missing', async () => {
      await fs.remove(path.join(root, '.opencode', SESSION_START_PATH));

      let {hooks} = await setUpPlugin();
      let system: SystemPart[] = [];

      await Promise.all(
        Object.values(hooks).map(async (hook) => hook({sessionID: 'main', system})),
      );

      expect(system).toEqual([]);
    });

    test('ignores events without a system array', async () => {
      let {hooks} = await setUpPlugin();

      await expect(Promise.resolve(hooks.generate?.({sessionID: 'main'}))).resolves.toBeUndefined();
    });
  });
});
