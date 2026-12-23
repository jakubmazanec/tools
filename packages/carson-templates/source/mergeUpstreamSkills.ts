import glob from 'fast-glob';
import _ from 'lodash';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import semver from 'semver';
import {simpleGit, type SimpleGit} from 'simple-git';

import {
  SESSION_START_SKILL_NAME,
  type SkillSource,
  type SkillSources,
  TEMPLATE_PACKAGE_NAME,
} from './constants.js';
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

function getTemplateTo(skill: string, file: string) {
  return `${skill}/${skill === SESSION_START_SKILL_NAME && file === 'SKILL.md' ? 'session-start.md' : file}`;
}

function withNewline(text: string) {
  return text.replace(/\n?$/, '\n');
}

async function readUpstream(
  git: SimpleGit,
  key: string,
  commit: string,
  source: SkillSource,
  sources: SkillSources,
) {
  let bodies = new Map<string, Map<string, string>>();

  for (let skill of Object.keys(source.skills)) {
    let tree = `${commit}:${source.path ?? 'skills'}/${skill}`;
    let files = new Map<string, string>();

    bodies.set(skill, files);

    for (let file of (await git.raw(['ls-tree', '-r', '--name-only', tree])).split('\n')) {
      if (file) {
        if (!SKILL_PATH_REGEXP.test(file)) {
          throw new Error(`Unsafe upstream path "${skill}/${file}" in "${key}"`);
        }

        let content = (await git.binaryCatFile(['blob', `${tree}/${file}`])) as Buffer;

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
  }

  return bodies;
}

export async function mergeUpstreamSkills({
  cwd = process.cwd(),
  templatesProjectPath,
}: MergeUpstreamSkillsOptions): Promise<MergeUpstreamSkillsResult> {
  let git = createGit(cwd);
  let constantsPath = path.posix.join(templatesProjectPath, 'source/constants.ts');
  let skillsPath = path.posix.join(templatesProjectPath, 'templates/workspace/skills');

  // a second run over a conflicted file would nest the conflict markers
  if (!(await git.status(['--', constantsPath, skillsPath])).isClean()) {
    throw new Error(
      `Refusing to run with uncommitted changes in ${constantsPath} or ${skillsPath}`,
    );
  }

  let oldSources = parseSkillSources(await git.show([`HEAD~1:./${constantsPath}`]));
  let constants = await fs.promises.readFile(path.resolve(cwd, constantsPath), 'utf8');
  let sources = parseSkillSources(constants);
  let headNames = new Set(Object.values(sources).flatMap(({skills}) => Object.values(skills)));
  let templates = new Map<string, string>();
  let changes = new Map<string, string | undefined>();
  let removedDirectories: string[] = [];
  let paragraphs: string[] = [];
  let isPatch = true;

  for (let file of await glob('**', {cwd: path.resolve(cwd, skillsPath), dot: true})) {
    templates.set(
      `${skillsPath}/${file}`,
      await fs.promises.readFile(path.resolve(cwd, skillsPath, file), 'utf8'),
    );
  }

  let temporaryDirectory = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'carson-skills-'));

  try {
    let temporaryGit = createGit(temporaryDirectory);

    await temporaryGit.init(true);

    for (let key of _.union(Object.keys(oldSources), Object.keys(sources))) {
      let url = `https://github.com/${key}`;
      let old = oldSources[key];
      let source = sources[key];
      let oldEntries = Object.entries(old?.skills ?? {});
      let summary = `Skills from \`${key}\` removed.`;
      let keyChanges = new Map<string, string | undefined>();

      for (let [, oldName] of oldEntries) {
        // a folder still mapped at `HEAD` (an upstream rename, a swap) is rewritten, not removed
        if (!headNames.has(oldName)) {
          removedDirectories.push(`${skillsPath}/${oldName}`);

          for (let file of templates.keys()) {
            if (file.startsWith(`${skillsPath}/${oldName}/`)) {
              keyChanges.set(file, undefined);
            }
          }
        }
      }

      if (source) {
        let baseCommit = new RegExp(`${_.escapeRegExp(url)}/tree/([0-9a-f]{40})`).exec(
          constants,
        )?.[1];

        if (baseCommit === undefined) {
          throw new Error(`Missing attribution comment for "${key}"`);
        }

        if (old && baseCommit === source.commit && _.isEqual(old.skills, source.skills)) {
          continue;
        }

        let version = source.version ?? source.commit.slice(0, 7);

        summary =
          old ?
            `Skills from \`${key}\` updated from \`${old.version ?? baseCommit.slice(0, 7)}\` to \`${version}\` (${url}/compare/${baseCommit}...${source.commit}).`
          : `Skills from \`${key}\` imported at \`${version}\`.`;
        constants = constants.replaceAll(
          new RegExp(`(${_.escapeRegExp(url)}/(?:tree|blob)/)[0-9a-f]{40}`, 'g'),
          `$1${source.commit}`,
        );

        await temporaryGit.fetch([
          '--depth',
          '1',
          url,
          ...new Set(old ? [baseCommit, source.commit] : [source.commit]),
        ]);

        let baseBodies =
          old ?
            await readUpstream(temporaryGit, key, baseCommit, old, oldSources)
          : new Map<string, Map<string, string>>();
        let nextBodies = await readUpstream(temporaryGit, key, source.commit, source, sources);

        for (let [skill, name] of Object.entries(source.skills)) {
          // after an upstream rename, the old skill mapped to the same name is the base
          let [oldSkill, oldName] = oldEntries.find(([entrySkill]) => entrySkill === skill) ??
            oldEntries.find(
              ([entrySkill, entryName]) =>
                entryName === name && !Object.hasOwn(source.skills, entrySkill),
            ) ?? [skill, name];
          let baseFiles = baseBodies.get(oldSkill) ?? new Map<string, string>();
          let nextFiles = nextBodies.get(skill) ?? new Map<string, string>();

          for (let rest of new Set([...baseFiles.keys(), ...nextFiles.keys()])) {
            let to = getTemplateTo(name, rest);
            let yours = templates
              .get(`${skillsPath}/${getTemplateTo(oldName, rest)}.ejs`)
              ?.replace(/^---\n[\S\s]*?\n---\n/, '');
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

            keyChanges.set(
              `${skillsPath}/${to}.ejs`,
              body === undefined ? undefined : (
                `---\nto: <%- getSkillsDirectory(workspace) %>/${to}\nif: <%- Boolean(workspace.config.agent) %>\nstrategy: overwrite\n---\n${body}`
              ),
            );
          }
        }
      }

      for (let [file, content] of keyChanges) {
        if (content === templates.get(file)) {
          keyChanges.delete(file);
        }
      }

      if (keyChanges.size === 0) {
        continue;
      }

      let files = [...keyChanges.keys()].sort();
      let oldVersion = semver.coerce(old?.version);
      let newVersion = semver.coerce(source?.version);

      isPatch &&=
        oldVersion !== null &&
        newVersion !== null &&
        semver.diff(oldVersion, newVersion) === 'patch' &&
        _.isEqual(old?.skills, source?.skills);
      paragraphs.push(
        [
          summary,
          ...Object.entries({
            Added: files.filter((file) => !templates.has(file)),
            Removed: files.filter((file) => keyChanges.get(file) === undefined),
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
      changes = new Map([...changes, ...keyChanges]);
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
      `---\n'${TEMPLATE_PACKAGE_NAME}': ${isPatch ? 'patch' : 'minor'}\n---\n${paragraphs.join('\n\n')}\n`,
    );
  }

  for (let directory of removedDirectories) {
    await fs.promises.rm(path.resolve(cwd, directory), {recursive: true, force: true});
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
