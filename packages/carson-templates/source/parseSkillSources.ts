import _ from 'lodash';
import vm from 'node:vm';

import {type SkillSources} from './constants.js';

export const SKILL_PATH_REGEXP = /^[A-Za-z0-9_-][A-Za-z0-9._-]*(\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/;

const SKILL_NAME_REGEXP = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

function assertValid(isValid: boolean, key: string, field: string) {
  if (!isValid) {
    throw new Error(`Invalid ${field} in SKILL_SOURCES entry "${key}"`);
  }
}

export function parseSkillSources(constantsSource: string): SkillSources {
  let literal = /export const SKILL_SOURCES\b[^=]*=\s*(\{[\s\S]*?\});/.exec(constantsSource)?.[1];

  if (literal === undefined) {
    return {};
  }

  let sources = vm.runInNewContext(`(${literal})`) as Record<
    string,
    {version?: unknown; commit?: unknown; path?: unknown; skills?: unknown}
  >;

  for (let [key, {version, commit, path, skills}] of Object.entries(sources)) {
    assertValid(/^[\w.-]+\/[\w.-]+$/.test(key), key, 'key');
    assertValid(typeof commit === 'string' && /^[0-9a-f]{40}$/.test(commit), key, 'commit');
    assertValid(
      version === undefined || (typeof version === 'string' && version !== ''),
      key,
      'version',
    );
    assertValid(
      path === undefined || (typeof path === 'string' && SKILL_PATH_REGEXP.test(path)),
      key,
      'path',
    );
    assertValid(_.isPlainObject(skills), key, 'skills');

    for (let [skill, name] of Object.entries(skills as Record<string, unknown>)) {
      assertValid(SKILL_NAME_REGEXP.test(skill), key, `skill key "${skill}"`);
      assertValid(
        typeof name === 'string' && SKILL_NAME_REGEXP.test(name),
        key,
        `skill value of "${skill}"`,
      );
    }
  }

  return sources as SkillSources;
}
