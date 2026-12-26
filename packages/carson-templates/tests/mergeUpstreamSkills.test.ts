import {createTempDirectory} from '@jakubmazanec/fs-utils';
import {execa} from 'execa';
import fs from 'fs-extra';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {afterEach, beforeEach, describe, expect, test, vitest} from 'vitest';

import {mergeUpstreamSkills} from '../source/main.js';
import {createTestWorkspace, renderTemplate} from './renderTemplate.js';

vitest.setConfig({testTimeout: 60_000});

const CONSTANTS_PATH = 'packages/carson-templates/source/constants.ts';
const SKILLS_PATH = 'packages/carson-templates/templates/workspace/skills';
const ALPHA_PATH = `${SKILLS_PATH}/carson-alpha/SKILL.md.ejs`;
const RUN_PATH = `${SKILLS_PATH}/carson-alpha/scripts/run.sh.ejs`;
const NEW_PATH = `${SKILLS_PATH}/carson-alpha/scripts/new.sh.ejs`;
const BETA_PATH = `${SKILLS_PATH}/carson-beta/SKILL.md.ejs`;
const ALPHA_TEXT =
  '---\nname: alpha\ndescription: Alpha.\n---\nLine one.\nUse kit:beta next.\nLine three.\n';
let root: string;
let upstream: string;
let workspace: string;
let v1: string;

function getHeader(to: string) {
  return `---\nto: <%- getSkillsDirectory(workspace) %>/${to}\nif: <%- Boolean(workspace.config.agent) %>\nstrategy: overwrite\n---\n`;
}

async function git(cwd: string, ...args: string[]) {
  let {stdout} = await execa(
    'git',
    [
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.com',
      '-c',
      'commit.gpgsign=false',
      ...args,
    ],
    {cwd},
  );

  return stdout;
}

async function read(file: string) {
  return fs.readFile(path.join(workspace, file), 'utf8');
}

async function commitFiles(cwd: string, files: Record<string, string | undefined> = {}) {
  for (let [file, content] of Object.entries(files)) {
    await (content === undefined ?
      fs.remove(path.join(cwd, file))
    : fs.outputFile(path.join(cwd, file), content));
  }

  await git(cwd, 'add', '--all');
  await git(cwd, 'commit', '--message', 'Change');

  return git(cwd, 'rev-parse', 'HEAD');
}

async function setSources({
  version,
  commit,
  skills = {alpha: 'carson-alpha', beta: 'carson-beta'},
  commentCommit = commit,
}: {
  version?: string;
  commit: string;
  skills?: Record<string, string> | undefined;
  commentCommit?: string;
}) {
  let comment =
    commentCommit ?
      `  // partially based on https://github.com/acme/kit/tree/${commentCommit} (see https://github.com/acme/kit/blob/${commentCommit}/LICENSE for license)\n`
    : '';

  await commitFiles(workspace, {
    [CONSTANTS_PATH]: `export const SKILL_SOURCES: SkillSources = {\n${comment}  'acme/kit': ${JSON.stringify({version, commit, skills})},\n};\n`,
  });
}

async function merge() {
  return mergeUpstreamSkills({cwd: workspace, templatesProjectPath: 'packages/carson-templates'});
}

async function importKit(skills?: Record<string, string>) {
  await setSources({version: 'v1.0.0', commit: v1, skills});
  await merge();
  await commitFiles(workspace);
}

async function tweak(file: string, from: string, to: string) {
  await commitFiles(workspace, {[file]: (await read(file)).replace(from, to)});
}

async function updateKit(
  files: Record<string, string | undefined>,
  skills?: Record<string, string>,
) {
  let v2 = await commitFiles(upstream, files);

  await setSources({version: 'v1.0.1', commit: v2, commentCommit: v1, skills});

  return v2;
}

describe(mergeUpstreamSkills, () => {
  beforeEach(async () => {
    root = await createTempDirectory('carson-merge-');
    upstream = path.join(root, 'upstream/acme/kit');
    workspace = path.join(root, 'workspace');

    await fs.ensureDir(upstream);
    await fs.ensureDir(workspace);
    await git(upstream, 'init');
    await git(workspace, 'init');

    v1 = await commitFiles(upstream, {
      'skills/alpha/SKILL.md': ALPHA_TEXT,
      'skills/alpha/scripts/run.sh': 'echo run\n',
      'skills/beta/SKILL.md': '---\nname: beta\n---\nBeta.\n',
    });

    await commitFiles(workspace, {
      [CONSTANTS_PATH]: 'export const SKILL_SOURCES: SkillSources = {};\n',
    });

    vitest.stubEnv('GIT_CONFIG_COUNT', '1');
    vitest.stubEnv(
      'GIT_CONFIG_KEY_0',
      `url.${pathToFileURL(path.join(root, 'upstream')).href}/.insteadOf`,
    );
    vitest.stubEnv('GIT_CONFIG_VALUE_0', 'https://github.com/');
  });

  afterEach(async () => {
    vitest.unstubAllEnvs();
    await fs.remove(root);
  });

  test('imports a new upstream', async () => {
    await setSources({version: 'v1.0.0', commit: v1});

    let {conflicts, changesetPath} = await merge();

    await expect(read(ALPHA_PATH)).resolves.toBe(
      `${getHeader('carson-alpha/SKILL.md')}---\nname: carson-alpha\ndescription: Alpha.\n---\nLine one.\nUse carson-beta next.\nLine three.\n`,
    );
    await expect(fs.pathExists(path.join(workspace, RUN_PATH))).resolves.toBe(true);
    await expect(fs.pathExists(path.join(workspace, BETA_PATH))).resolves.toBe(true);
    expect(conflicts).toEqual([]);

    let changeset = await read(changesetPath!);

    expect(changeset).toContain("'@jakubmazanec/carson-templates': minor");
    expect(changeset).toContain('Skills from `acme/kit` imported at `v1.0.0`.');
    await expect(read(CONSTANTS_PATH)).resolves.toContain(`https://github.com/acme/kit/tree/${v1}`);
  });

  test('does nothing when run again', async () => {
    await importKit();

    await expect(merge()).resolves.toEqual({conflicts: [], changesetPath: undefined});
    await expect(git(workspace, 'status', '--porcelain')).resolves.toBe('');
  });

  test('keeps a tweak and takes the upstream change', async () => {
    await importKit();
    await tweak(ALPHA_PATH, 'Line one.', 'Line one, tweaked.');

    let v2 = await updateKit({
      'skills/alpha/SKILL.md': ALPHA_TEXT.replace('Line three.', 'Line three, new.'),
    });
    let {conflicts, changesetPath} = await merge();
    let content = await read(ALPHA_PATH);

    expect(content).toContain('\nLine one, tweaked.\nUse carson-beta next.\nLine three, new.\n');
    expect(conflicts).toEqual([]);

    let changeset = await read(changesetPath!);

    expect(changeset).toContain("'@jakubmazanec/carson-templates': minor");
    expect(changeset).toContain(
      `Skills from \`acme/kit\` updated from \`${v1.slice(0, 7)}\` to \`v1.0.1\` (https://github.com/acme/kit/compare/${v1}...${v2}).`,
    );
    await expect(read(CONSTANTS_PATH)).resolves.toContain(
      `https://github.com/acme/kit/tree/${v2} (see https://github.com/acme/kit/blob/${v2}/LICENSE`,
    );
  });

  test('reports a conflict', async () => {
    await importKit();
    await tweak(ALPHA_PATH, 'Line three.', 'Line three, mine.');
    await updateKit({
      'skills/alpha/SKILL.md': ALPHA_TEXT.replace('Line three.', 'Line three, new.'),
    });

    let {conflicts} = await merge();
    let content = await read(ALPHA_PATH);

    expect(conflicts).toEqual([ALPHA_PATH]);
    expect(content.startsWith(getHeader('carson-alpha/SKILL.md'))).toBe(true);
    expect(content).toContain('\n<<<<<<< yours\n');
    expect(content).toContain('\n||||||| upstream-old\n');
    expect(content).toContain('\n>>>>>>> upstream-new\n');
  });

  test('deletes and adds files like upstream', async () => {
    await importKit();
    await updateKit({
      'skills/alpha/scripts/run.sh': undefined,
      'skills/alpha/scripts/new.sh': 'echo new\n',
    });

    let {changesetPath} = await merge();

    await expect(fs.pathExists(path.join(workspace, RUN_PATH))).resolves.toBe(false);
    await expect(fs.pathExists(path.join(workspace, NEW_PATH))).resolves.toBe(true);

    let changeset = await read(changesetPath!);
    let check = changeset.slice(changeset.indexOf('Check:'));

    expect(changeset).toContain(`Added: \`${NEW_PATH}\`.`);
    expect(changeset).toContain(`Removed: \`${RUN_PATH}\`.`);
    expect(check).toContain(NEW_PATH);
    expect(check).toContain(RUN_PATH);
  });

  test('keeps a tweaked file that upstream deleted', async () => {
    await importKit();
    await tweak(RUN_PATH, 'echo run', 'echo mine');
    await updateKit({'skills/alpha/scripts/run.sh': undefined});

    let {conflicts} = await merge();

    await expect(read(RUN_PATH)).resolves.toBe(
      `${getHeader('carson-alpha/scripts/run.sh')}<<<<<<< yours\necho mine\n=======\n>>>>>>> upstream-new (deleted upstream)\n`,
    );
    expect(conflicts).toEqual([RUN_PATH]);
  });

  test('fails on a missing mapped skill and writes nothing', async () => {
    await setSources({commit: v1, skills: {alpha: 'carson-alpha', gamma: 'carson-gamma'}});

    await expect(merge()).rejects.toThrow(/"gamma" in "acme\/kit"/);
    await expect(git(workspace, 'status', '--porcelain')).resolves.toBe('');
  });

  test.each([
    ['a dot-file', {'skills/alpha/.prettierrc.cjs': 'module.exports = {};\n'}, /\.prettierrc\.cjs/],
    ['a NUL byte', {'skills/alpha/data.txt': 'a\0b\n'}, /NUL/],
  ])('refuses unsafe upstream content: %s', async (_name, files, error) => {
    await importKit();
    await updateKit(files);

    await expect(merge()).rejects.toThrow(error);
    await expect(git(workspace, 'status', '--porcelain')).resolves.toBe('');
  });

  test('escapes EJS', async () => {
    let v2 = await commitFiles(upstream, {
      'skills/alpha/SKILL.md': ALPHA_TEXT.replace('Line one.', 'Use <%= value %> here.'),
    });

    await setSources({commit: v2});
    await merge();

    await expect(read(ALPHA_PATH)).resolves.toContain('Use <%%= value %%> here.');
    await expect(
      renderTemplate(path.join(workspace, ALPHA_PATH), {
        workspace: createTestWorkspace({agent: 'claude-code'}),
      }),
    ).resolves.toEqual([
      {
        to: '.claude/skills/carson-alpha/SKILL.md',
        content: expect.stringContaining('Use <%= value %> here.') as unknown,
      },
    ]);
  });

  test('refuses uncommitted changes', async () => {
    await importKit();
    await fs.appendFile(path.join(workspace, ALPHA_PATH), 'Edit.\n');

    await expect(merge()).rejects.toThrow(/uncommitted/);
  });

  test('imports when another commit follows the skill sources', async () => {
    await setSources({version: 'v1.0.0', commit: v1});
    await commitFiles(workspace, {'other.txt': 'Other.\n'});

    let {changesetPath} = await merge();

    await expect(fs.pathExists(path.join(workspace, ALPHA_PATH))).resolves.toBe(true);
    await expect(read(changesetPath!)).resolves.toContain('imported at `v1.0.0`.');
  });

  test('updates when another commit follows the skill sources', async () => {
    await importKit();

    let v2 = await updateKit({
      'skills/alpha/SKILL.md': ALPHA_TEXT.replace('Line three.', 'Line three, new.'),
    });

    await commitFiles(workspace, {'other.txt': 'Other.\n'});

    let {changesetPath} = await merge();

    await expect(read(ALPHA_PATH)).resolves.toContain('Line three, new.');
    await expect(read(changesetPath!)).resolves.toContain(
      `updated from \`${v1.slice(0, 7)}\` to \`v1.0.1\` (https://github.com/acme/kit/compare/${v1}...${v2}).`,
    );
  });

  test('runs with uncommitted skill sources', async () => {
    await setSources({version: 'v1.0.0', commit: v1});
    await git(workspace, 'reset', '--soft', 'HEAD~1');
    await merge();

    await expect(fs.pathExists(path.join(workspace, ALPHA_PATH))).resolves.toBe(true);
  });

  test('imports a skill added to the map and leaves the others alone', async () => {
    await importKit({alpha: 'carson-alpha'});
    await tweak(ALPHA_PATH, 'Line one.', 'Line one, tweaked.');
    await setSources({version: 'v1.0.0', commit: v1});

    let {changesetPath} = await merge();

    await expect(git(workspace, 'status', '--porcelain', '--untracked-files=all')).resolves.toBe(
      `?? ${changesetPath!}\n?? ${BETA_PATH}`,
    );
    await expect(read(changesetPath!)).resolves.toContain(
      `Skills from \`acme/kit\` imported at \`v1.0.0\`. Added: \`${BETA_PATH}\`.`,
    );
  });

  test('leaves a skill folder that is not in the map untouched', async () => {
    await importKit();
    await updateKit(
      {'skills/beta/SKILL.md': '---\nname: beta\n---\nBeta, new.\n'},
      {alpha: 'carson-alpha'},
    );

    await expect(merge()).resolves.toEqual({conflicts: [], changesetPath: undefined});
    await expect(git(workspace, 'status', '--porcelain')).resolves.toBe(` M ${CONSTANTS_PATH}`);
  });

  test('reports a conflict and deletes nothing when upstream renames a skill folder', async () => {
    await importKit();
    await updateKit(
      {
        'skills/alpha/SKILL.md': undefined,
        'skills/alpha/scripts/run.sh': undefined,
        'skills/alpha-new/SKILL.md': ALPHA_TEXT.replace('name: alpha', 'name: alpha-new').replace(
          'Line three.',
          'Line three, new.',
        ),
      },
      {'alpha-new': 'carson-alpha', beta: 'carson-beta'},
    );

    let {conflicts} = await merge();
    let content = await read(ALPHA_PATH);

    expect(conflicts).toEqual([ALPHA_PATH]);
    expect(content).toContain('\nLine three.\n=======\n');
    expect(content).toContain('\nLine three, new.\n>>>>>>> upstream-new\n');
    await expect(fs.pathExists(path.join(workspace, RUN_PATH))).resolves.toBe(true);
  });

  test('requires the attribution comment', async () => {
    await setSources({commit: v1, commentCommit: ''});

    await expect(merge()).rejects.toThrow(/attribution/);
  });
});
