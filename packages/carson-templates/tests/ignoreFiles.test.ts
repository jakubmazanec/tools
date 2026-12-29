import {describe, expect, test} from 'vitest';

import {FORMAT_IGNORE_PATTERNS} from '../source/main.js';
import {createTestWorkspace, renderTemplate} from './renderTemplate.js';

async function renderContent(
  template: string,
  data: Parameters<typeof renderTemplate>[1],
): Promise<string> {
  let renders = await renderTemplate(template, data);

  return renders[0]?.content ?? '';
}

function getLines(content: string) {
  return content.split('\n').filter((line) => line !== '' && !line.startsWith('#'));
}

describe('ignore files', () => {
  test('gitignore without an agent is unchanged', async () => {
    let content = await renderContent('workspace/.gitignore.ejs', {
      workspace: createTestWorkspace(),
    });

    expect(content).not.toContain('AI agents');
    expect(content.trimEnd().endsWith('packages/**/build')).toBe(true);
  });

  test('gitignore for Claude Code', async () => {
    let lines = getLines(
      await renderContent('workspace/.gitignore.ejs', {
        workspace: createTestWorkspace({agent: 'claude-code'}),
      }),
    );

    expect(lines).toEqual(
      expect.arrayContaining([
        '.worktrees/',
        '.superpowers/',
        'docs/replan/',
        '.claude/worktrees/',
        '**/.claude/settings.local.json',
        'CLAUDE.local.md',
      ]),
    );
  });

  test('gitignore for OpenCode', async () => {
    let lines = getLines(
      await renderContent('workspace/.gitignore.ejs', {
        workspace: createTestWorkspace({agent: 'opencode'}),
      }),
    );

    expect(lines).toEqual(expect.arrayContaining(['.worktrees/', '.superpowers/', 'docs/replan/']));
    expect(lines).not.toContain('.claude/worktrees/');
    expect(lines).not.toContain('CLAUDE.local.md');
  });

  test('gitattributes', async () => {
    let content = await renderContent('workspace/.gitattributes.ejs', {
      workspace: createTestWorkspace({agent: 'opencode'}),
    });

    expect(content).toContain('* text=auto eol=lf');
    await expect(
      renderTemplate('workspace/.gitattributes.ejs', {workspace: createTestWorkspace()}),
    ).resolves.toEqual([]);
  });

  test('prettierignore without an agent is unchanged', async () => {
    let content = await renderContent('workspace/.prettierignore.ejs', {
      workspace: createTestWorkspace(),
    });

    expect(getLines(content)).toEqual(FORMAT_IGNORE_PATTERNS);
  });

  test.each([
    ['claude-code', '.claude/skills/carson-alpha/'],
    ['opencode', '.opencode/skills/carson-alpha/'],
  ])('prettierignore lists fetched skill folders: %s', async (agent, folder) => {
    let content = await renderContent('workspace/.prettierignore.ejs', {
      workspace: createTestWorkspace({agent}),
      SKILL_SOURCES: {
        'acme/kit': {commit: 'a'.repeat(40), skills: {alpha: 'carson-alpha'}},
      },
    });

    expect(getLines(content)).toEqual([...FORMAT_IGNORE_PATTERNS, folder].sort());
  });

  test('an unknown agent fails even without skill sources', async () => {
    let error = await renderTemplate('workspace/.prettierignore.ejs', {
      workspace: createTestWorkspace({agent: 'claude'}),
      SKILL_SOURCES: {},
    }).catch((caught: unknown) => caught);

    expect(String((error as Error).cause)).toContain('use "claude-code" or "opencode"');
  });
});
