import {describe, expect, test} from 'vitest';

import {parseSkillSources} from '../source/parseSkillSources.js';
import {renameSkillText} from '../source/renameSkillText.js';
import {SKILL_SOURCES_FIXTURE} from './skillSourcesFixture.js';

const SOURCES = parseSkillSources(SKILL_SOURCES_FIXTURE);
const ROWS = [
  [
    'obra/superpowers',
    '---\nname: brainstorming\ndescription: x\n---\nname: brainstorming\n',
    '---\nname: carson-design\ndescription: x\n---\nname: brainstorming\n',
  ],
  [
    'obra/superpowers',
    'Use superpowers:writing-plans and ponytail:ponytail-review, not superpowers:skill-name or `ponytail:` comments.',
    'Use carson-plan and carson-quality-review, not superpowers:skill-name or `ponytail:` comments.',
  ],
  [
    'kojott/claude-replan',
    'Run /replan, then /recheck; records go to docs/replan/ and ./replan/x.',
    'Run /carson-plan-review, then /carson-implementation-review; records go to docs/replan/ and ./replan/x.',
  ],
  [
    'DietrichGebert/ponytail',
    'Say `/ponytail lite|full|ultra` or /ponytail-audit.',
    'Say `/carson-smallest-change lite|full|ultra` or /carson-audit.',
  ],
  [
    'obra/superpowers',
    '[x](../using-superpowers/references/gemini-tools.md), ../subagent-driven-development, ../re-review-prompt.md',
    '[x](../carson-use-skills/references/gemini-tools.md), ../carson-implement, ../re-review-prompt.md',
  ],
  ['obra/superpowers', 'see using-superpowers/SKILL.md', 'see carson-use-skills/session-start.md'],
  [
    'obra/superpowers',
    'Use the writing-plans skill, then `ponytail-review`. A brainstorming session, docs/writing-plans/, my-writing-plans and writing-plans-extra stay.',
    'Use the carson-plan skill, then `carson-quality-review`. A brainstorming session, docs/writing-plans/, my-writing-plans and writing-plans-extra stay.',
  ],
  ['obra/superpowers', 'a\r\nb\r\n', 'a\nb\n'],
] as const;

describe(renameSkillText, () => {
  test.each(ROWS)('renames text of %s: %j', (upstream, input, expected) => {
    expect(renameSkillText(input, upstream, SOURCES)).toBe(expected);
  });

  test.each(ROWS)('is idempotent for %s: %j', (upstream, _input, expected) => {
    expect(renameSkillText(expected, upstream, SOURCES)).toBe(expected);
  });
});
