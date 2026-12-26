import glob from 'fast-glob';
import _ from 'lodash';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {simpleGit, type SimpleGit} from 'simple-git';

import {SESSION_START_SKILL_NAME, type SkillSources, TEMPLATE_PACKAGE_NAME} from './constants.js';
import {parseSkillSources, SKILL_PATH_REGEXP} from './parseSkillSources.js';
import {renameSkillText} from './renameSkillText.js';

export type MergeUpstreamSkillsOptions = {cwd?: string; templatesProjectPath: string};
export type MergeUpstreamSkillsResult = {conflicts: string[]; changesetPath: string | undefined};

function createGit(baseDir: string) {
  return simpleGit({
    baseDir,
    binary: 'git',
    maxConcurrentProcesses: 1,
    // simple-git strips ambient `GIT_*` variables; these let a caller redirect upstream URLs
    allowEnvironment: ['GIT_CONFIG_COUNT', 'GIT_CONFIG_KEY_0', 'GIT_CONFIG_VALUE_0'],
  });
}

function withNewline(text: string) {
  return text.replace(/\n?$/, '\n');
}

async function readUpstreamSkill(
  git: SimpleGit,
  key: string,
  commit: string,
  skill: string,
  sources: SkillSources,
) {
  let directory = `${sources[key]?.path ?? 'skills'}/${skill}/`;
  let files = new Map<string, string>();

  // unlike `<commit>:<directory>`, a path lists nothing when the folder does not exist
  for (let line of (await git.raw(['ls-tree', '-r', '--name-only', commit, directory])).split(
    '\n',
  )) {
    if (line) {
      let file = line.slice(directory.length);

      if (!SKILL_PATH_REGEXP.test(file)) {
        throw new Error(`Unsafe upstream path "${skill}/${file}" in "${key}"`);
      }

      let content = (await git.binaryCatFile(['blob', `${commit}:${line}`])) as Buffer;

      if (content.includes(0)) {
        throw new Error(`NUL byte in upstream file "${skill}/${file}" in "${key}"`);
      }

      files.set(
        file,
        renameSkillText(content.toString(), key, sources).replaceAll(/<%|%>/g, (match) =>
          match.replace('%', '%%'),
        ),
      );
    }
  }

  return files;
}

export async function mergeUpstreamSkills({
  cwd = process.cwd(),
  templatesProjectPath,
}: MergeUpstreamSkillsOptions): Promise<MergeUpstreamSkillsResult> {
  let git = createGit(cwd);
  let constantsPath = path.posix.join(templatesProjectPath, 'source/constants.ts');
  let skillsPath = path.posix.join(templatesProjectPath, 'templates/workspace/skills');

  // a second run over a conflicted file would nest the conflict markers
  if (!(await git.status(['--', skillsPath])).isClean()) {
    throw new Error(`Refusing to run with uncommitted changes in ${skillsPath}`);
  }

  let constants = await fs.promises.readFile(path.resolve(cwd, constantsPath), 'utf8');
  let sources = parseSkillSources(constants);
  let templates = new Map<string, string>();
  let folders = new Set<string | undefined>();
  let changes = new Map<string, string | undefined>();
  let paragraphs: string[] = [];

  for (let file of await glob('**', {cwd: path.resolve(cwd, skillsPath), dot: true})) {
    folders.add(file.split('/')[0]);
    templates.set(
      `${skillsPath}/${file}`,
      await fs.promises.readFile(path.resolve(cwd, skillsPath, file), 'utf8'),
    );
  }

  let temporaryDirectory = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'carson-skills-'));

  try {
    let temporaryGit = createGit(temporaryDirectory);

    await temporaryGit.init(true);

    for (let [key, source] of Object.entries(sources)) {
      let url = `https://github.com/${key}`;
      let baseCommit = new RegExp(`${_.escapeRegExp(url)}/tree/([0-9a-f]{40})`).exec(
        constants,
      )?.[1];

      if (baseCommit === undefined) {
        throw new Error(`Missing attribution comment for "${key}"`);
      }

      let skills = Object.entries(source.skills).filter(
        ([, name]) => baseCommit !== source.commit || !folders.has(name),
      );

      if (skills.length === 0) {
        continue;
      }

      let files: string[] = [];

      constants = constants.replaceAll(
        new RegExp(`(${_.escapeRegExp(url)}/(?:tree|blob)/)[0-9a-f]{40}`, 'g'),
        `$1${source.commit}`,
      );

      await temporaryGit.fetch(['--depth', '1', url, ...new Set([baseCommit, source.commit])]);

      for (let [skill, name] of skills) {
        let baseFiles =
          folders.has(name) ?
            await readUpstreamSkill(temporaryGit, key, baseCommit, skill, sources)
          : new Map<string, string>();
        let nextFiles = await readUpstreamSkill(temporaryGit, key, source.commit, skill, sources);

        if (nextFiles.size === 0) {
          throw new Error(`Missing upstream skill "${skill}" in "${key}"`);
        }

        for (let rest of new Set([...baseFiles.keys(), ...nextFiles.keys()])) {
          let to = `${name}/${name === SESSION_START_SKILL_NAME && rest === 'SKILL.md' ? 'session-start.md' : rest}`;
          let file = `${skillsPath}/${to}.ejs`;
          let yours = templates.get(file)?.replace(/^---\n[\S\s]*?\n---\n/, '');
          let base = baseFiles.get(rest);
          let next = nextFiles.get(rest);
          let body: string | undefined;

          if (next === undefined) {
            body =
              yours === undefined || yours === base ?
                undefined
              : `<<<<<<< yours\n${withNewline(yours)}=======\n>>>>>>> upstream-new (deleted upstream)\n`;
          } else if (base === undefined) {
            body =
              yours === undefined || yours === next ?
                next
              : `<<<<<<< yours\n${withNewline(yours)}=======\n${withNewline(next)}>>>>>>> upstream-new\n`;
          } else if (yours === undefined) {
            body =
              base === next ? undefined : (
                `<<<<<<< yours (deleted)\n=======\n${withNewline(next)}>>>>>>> upstream-new\n`
              );
          } else {
            for (let [fileName, text] of Object.entries({yours, base, next})) {
              await fs.promises.writeFile(path.join(temporaryDirectory, fileName), text);
            }

            // writes the result into `yours`; resolves on conflicts, which write no stderr
            await temporaryGit.raw([
              'merge-file',
              '--diff3',
              '-L',
              'yours',
              '-L',
              'upstream-old',
              '-L',
              'upstream-new',
              'yours',
              'base',
              'next',
            ]);

            body = await fs.promises.readFile(path.join(temporaryDirectory, 'yours'), 'utf8');
          }

          let content =
            body === undefined ? undefined : (
              `---\nto: <%- getSkillsDirectory(workspace) %>/${to}\nif: <%- Boolean(workspace.config.agent) %>\nstrategy: overwrite\n---\n${body}`
            );

          if (content !== templates.get(file)) {
            files.push(file);
            changes.set(file, content);
          }
        }
      }

      if (files.length === 0) {
        continue;
      }

      let version = source.version ?? source.commit.slice(0, 7);

      files.sort();
      paragraphs.push(
        [
          baseCommit === source.commit ?
            `Skills from \`${key}\` imported at \`${version}\`.`
          : `Skills from \`${key}\` updated from \`${baseCommit.slice(0, 7)}\` to \`${version}\` (${url}/compare/${baseCommit}...${source.commit}).`,
          ...Object.entries({
            Added: files.filter((file) => !templates.has(file)),
            Removed: files.filter((file) => changes.get(file) === undefined),
            Check: files.filter(
              (file) =>
                !file.endsWith('.md.ejs') ||
                file.endsWith(`/${SESSION_START_SKILL_NAME}/session-start.md.ejs`) ||
                file.endsWith('/carson-smallest-change/SKILL.md.ejs'),
            ),
          })
            .filter(([, list]) => list.length > 0)
            .map(([label, list]) => `${label}: ${list.map((file) => `\`${file}\``).join(', ')}.`),
        ].join(' '),
      );
    }
  } finally {
    await fs.promises.rm(temporaryDirectory, {recursive: true, force: true});
  }

  let conflicts = [...changes]
    .filter(([, content]) => /^<{7} yours/m.test(content ?? ''))
    .map(([file]) => file);
  let changesetPath =
    paragraphs.length > 0 ?
      `.changeset/skills-update-${await git.revparse(['--short', 'HEAD'])}.md`
    : undefined;

  changes.set(constantsPath, constants);

  if (changesetPath !== undefined) {
    changes.set(
      changesetPath,
      `---\n'${TEMPLATE_PACKAGE_NAME}': minor\n---\n${paragraphs.join('\n\n')}\n`,
    );
  }

  for (let [file, content] of changes) {
    let absolutePath = path.resolve(cwd, file);

    if (content === undefined) {
      await fs.promises.rm(absolutePath, {force: true});
    } else {
      await fs.promises.mkdir(path.dirname(absolutePath), {recursive: true});
      await fs.promises.writeFile(absolutePath, content);
    }
  }

  return {conflicts, changesetPath};
}
