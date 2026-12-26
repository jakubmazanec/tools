import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, test} from 'vitest';

import {SKILL_SOURCES} from '../source/constants.js';
import {parseSkillSources} from '../source/parseSkillSources.js';
import {SKILL_SOURCES_FIXTURE} from './skillSourcesFixture.js';

const COMMIT = '4b25be2591730a3347a22ef1f3910c1561be4c72';

describe(parseSkillSources, () => {
  test('parses the spec literal', () => {
    let result = parseSkillSources(SKILL_SOURCES_FIXTURE);

    expect(Object.keys(result)).toEqual([
      'obra/superpowers',
      'DietrichGebert/ponytail',
      'kojott/claude-replan',
    ]);
    expect(result['obra/superpowers']).toMatchObject({
      version: 'v7.1.0',
      commit: '522986dabe61efd8bee711a6ffe30df679cf6195',
    });
    expect(Object.keys(result['obra/superpowers']!.skills)).toHaveLength(12);
    expect(result['kojott/claude-replan']).toEqual({
      commit: COMMIT,
      path: 'plugin/skills',
      skills: {replan: 'carson-plan-review', recheck: 'carson-implementation-review'},
    });
  });

  test('returns an empty object without the constant', () => {
    expect(parseSkillSources('export const OTHER = 1;\n')).toEqual({});
  });

  test('matches the real constants.ts', () => {
    let source = fs.readFileSync(path.join(import.meta.dirname, '../source/constants.ts'), 'utf8');

    expect(parseSkillSources(source)).toEqual(SKILL_SOURCES);
  });

  test.each([
    ['key', `{'superpowers': {commit: '${COMMIT}', skills: {a: 'b'}}}`],
    ['commit', `{'a/b': {commit: 'abc', skills: {a: 'b'}}}`],
    ['version', `{'a/b': {version: '', commit: '${COMMIT}', skills: {a: 'b'}}}`],
    ['path', `{'a/b': {commit: '${COMMIT}', path: '../x', skills: {a: 'b'}}}`],
    ['skills', `{'a/b': {commit: '${COMMIT}', skills: []}}`],
    ['skill key', `{'a/b': {commit: '${COMMIT}', skills: {'a/b': 'c'}}}`],
    ['skill value', `{'a/b': {commit: '${COMMIT}', skills: {a: '.hidden'}}}`],
  ])('rejects an invalid %s', (_field, literal) => {
    expect(() => parseSkillSources(`export const SKILL_SOURCES = ${literal};\n`)).toThrow(
      /^Invalid .* in SKILL_SOURCES entry "[\w./]+"$/,
    );
  });
});
