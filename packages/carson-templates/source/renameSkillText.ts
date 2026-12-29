import _ from 'lodash';

import {SESSION_START_SKILL_NAME, type SkillSources} from './constants.js';

function replaceSkills(
  text: string,
  skills: Array<[string, string]>,
  pattern: (escapedSkill: string) => string,
  replacement: (name: string) => string,
) {
  let result = text;

  for (let [skill, name] of skills) {
    result = result.replaceAll(new RegExp(pattern(_.escapeRegExp(skill)), 'gm'), replacement(name));
  }

  return result;
}

export function renameSkillText(text: string, upstream: string, sources: SkillSources) {
  let skills = Object.entries(sources[upstream]?.skills ?? {});
  let result = text.replaceAll('\r\n', '\n');

  result = replaceSkills(
    result,
    skills.filter(([, name]) => name === SESSION_START_SKILL_NAME),
    (skill) => String.raw`(?<![\w-])${skill}/SKILL\.md`,
    () => `${SESSION_START_SKILL_NAME}/session-start.md`,
  );
  result = result.replace(/^---\n[\s\S]*?\n---\n/, (frontMatter) =>
    replaceSkills(
      frontMatter,
      skills,
      (skill) => `^name: ${skill}$`,
      (name) => `name: ${name}`,
    ),
  );

  for (let [key, {skills: keySkills}] of Object.entries(sources)) {
    result = replaceSkills(
      result,
      Object.entries(keySkills),
      (skill) =>
        String.raw`(?<![\w-])${_.escapeRegExp(key.slice(key.indexOf('/') + 1))}:${skill}(?![\w-])`,
      (name) => name,
    );
    // a name without a hyphen can be an ordinary word ("a brainstorming session")
    result = replaceSkills(
      result,
      Object.entries(keySkills).filter(([skill]) => skill.includes('-')),
      (skill) => String.raw`(?<![\w./-])${skill}(?![\w-])`,
      (name) => name,
    );
  }

  result = replaceSkills(
    result,
    skills,
    (skill) => String.raw`(?<![\w./-])/${skill}(?![\w-])`,
    (name) => `/${name}`,
  );

  return replaceSkills(
    result,
    skills,
    (skill) => String.raw`\.\./${skill}(?![\w-])`,
    (name) => `../${name}`,
  );
}
