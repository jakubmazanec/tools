import fg from 'fast-glob';
import _ from 'lodash';
import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, test} from 'vitest';

import {SKILL_SOURCES} from '../source/main.js';
import {renameSkillText} from '../source/renameSkillText.js';
import {TEMPLATES_PATH} from './constants.js';
import {createTestWorkspace, renderTemplate} from './renderTemplate.js';

const SKILLS_DIRECTORY = 'workspace/skills';
const FRONT_MATTER = /^---\n[\S\s]*?\n---\n/;
const HERMES_TOOLS = 'carson-use-skills/references/hermes-tools.md.ejs';
const SESSION_START_FILES = [
  'carson-use-skills/session-start.md.ejs',
  'carson-smallest-change/SKILL.md.ejs',
];
const SOURCES = Object.entries(SKILL_SOURCES);
const UPSTREAM_BY_FOLDER = new Map(
  SOURCES.flatMap(([upstream, {skills}]) =>
    Object.values(skills).map((name) => [name, upstream] as const),
  ),
);
const TEMPLATES = fg
  .sync('**/*.ejs', {cwd: path.join(TEMPLATES_PATH, SKILLS_DIRECTORY)})
  .map((file) => {
    let text = fs.readFileSync(path.join(TEMPLATES_PATH, SKILLS_DIRECTORY, file), 'utf8');
    let folder = file.split('/')[0]!;

    return {
      file,
      folder,
      text,
      body: text.replace(FRONT_MATTER, ''),
      upstream: UPSTREAM_BY_FOLDER.get(folder),
    };
  });
const FETCHED_TEMPLATES = TEMPLATES.filter(({upstream}) => upstream !== undefined);

function alternation(words: string[]) {
  return words.map((word) => _.escapeRegExp(word)).join('|');
}

describe('skill templates', () => {
  test('has merged every skill source', () => {
    let constants = fs.readFileSync(path.resolve(TEMPLATES_PATH, '../source/constants.ts'), 'utf8');

    // only the merge updates the commit in the attribution comment
    expect(
      SOURCES.filter(
        ([upstream, {commit, skills}]) =>
          !constants.includes(`https://github.com/${upstream}/tree/${commit}`) ||
          Object.values(skills).some((name) => !TEMPLATES.some(({folder}) => folder === name)),
      ).map(([upstream]) => upstream),
    ).toEqual([]);
  });

  test('has no conflict markers', () => {
    expect(TEMPLATES.filter(({text}) => /^<{7} yours/m.test(text)).map(({file}) => file)).toEqual(
      [],
    );
  });

  test('has no upstream skill names left', () => {
    let upstreamNames = alternation(SOURCES.flatMap(([, {skills}]) => Object.keys(skills)));
    let patterns = [
      new RegExp(
        String.raw`(?<![\w-])(${alternation(SOURCES.map(([upstream]) => upstream.slice(upstream.indexOf('/') + 1)))}):[a-z]`,
      ),
      new RegExp(String.raw`(?<![\w./-])/(${upstreamNames})(?![\w-])`),
      new RegExp(String.raw`\.\./(${upstreamNames})(?![\w-])`),
    ];

    expect(
      FETCHED_TEMPLATES.filter(({file, body}) => {
        let text = file === HERMES_TOOLS ? body.replaceAll('superpowers:skill-name', '') : body;

        return patterns.some((pattern) => pattern.test(text));
      }).map(({file}) => file),
    ).toEqual([]);
  });

  test('keeps docs/replan in the replan skills', () => {
    for (let name of Object.values(SKILL_SOURCES['kojott/claude-replan']?.skills ?? {})) {
      expect(TEMPLATES.find(({file}) => file === `${name}/SKILL.md.ejs`)?.body).toContain(
        'docs/replan',
      );
    }
  });

  test('renders for both agents and only with an agent', async () => {
    expect(TEMPLATES).not.toHaveLength(0);

    await Promise.all(
      TEMPLATES.map(async ({file, folder}) => {
        let [claudeCode, openCode, noAgent] = await Promise.all(
          ['claude-code', 'opencode', undefined].map(async (agent) =>
            renderTemplate(`${SKILLS_DIRECTORY}/${file}`, {
              workspace: createTestWorkspace({agent, hasTemplatesProject: true}),
            }),
          ),
        );

        expect(claudeCode).toHaveLength(1);
        expect(claudeCode?.[0]?.to.startsWith(`.claude/skills/${folder}/`)).toBe(true);
        expect(openCode).toHaveLength(1);
        expect(openCode?.[0]?.to.startsWith(`.opencode/skills/${folder}/`)).toBe(true);
        expect(noAgent).toEqual([]);
      }),
    );
  });

  test.each(['carson-update-template-dependencies', 'carson-update-upstream-skills'])(
    'renders %s only where carson-templates is present',
    async (name) => {
      await expect(
        renderTemplate(`${SKILLS_DIRECTORY}/${name}/SKILL.md.ejs`, {
          workspace: createTestWorkspace({agent: 'claude-code'}),
        }),
      ).resolves.toEqual([]);
    },
  );

  test('leaves nothing for the rename transform', () => {
    for (let {body, upstream} of FETCHED_TEMPLATES) {
      expect(body).toBe(renameSkillText(body, upstream!, SKILL_SOURCES));
    }
  });

  test('keeps the session-start text under 9,000 characters', () => {
    let sessionStart = SESSION_START_FILES.flatMap((file) =>
      TEMPLATES.filter((template) => template.file === file),
    )
      .map(({body}) => body.replace(FRONT_MATTER, '').trim())
      .join('\n\n');

    expect(sessionStart.length).toBeLessThanOrEqual(9000);
  });
});
