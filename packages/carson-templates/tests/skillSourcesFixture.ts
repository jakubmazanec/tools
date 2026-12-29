export const SKILL_SOURCES_FIXTURE = `import {type SkillSources} from './constants.js';

export const OTHER = 1;

export const SKILL_SOURCES: SkillSources = {
  // partially based on https://github.com/obra/superpowers/tree/522986dabe61efd8bee711a6ffe30df679cf6195 (see https://github.com/obra/superpowers/blob/522986dabe61efd8bee711a6ffe30df679cf6195/LICENSE for license)
  'obra/superpowers': {
    version: 'v7.1.0',
    commit: '522986dabe61efd8bee711a6ffe30df679cf6195',
    skills: {
      brainstorming: 'carson-design',
      'writing-plans': 'carson-plan',
      'subagent-driven-development': 'carson-implement',
      'executing-plans': 'carson-implement-without-subagents',
      'finishing-a-development-branch': 'carson-finish-branch',
      'using-git-worktrees': 'carson-worktree',
      'requesting-code-review': 'carson-review',
      'test-driven-development': 'carson-develop',
      'systematic-debugging': 'carson-debug',
      'verification-before-completion': 'carson-verify',
      'writing-skills': 'carson-write-skill',
      'using-superpowers': 'carson-use-skills',
    },
  },
  // partially based on https://github.com/DietrichGebert/ponytail/tree/4b36f09c2754e7663f93afe1ee8b79b684e59356 (see https://github.com/DietrichGebert/ponytail/blob/4b36f09c2754e7663f93afe1ee8b79b684e59356/LICENSE for license)
  'DietrichGebert/ponytail': {
    version: 'v5.4.0',
    commit: '4b36f09c2754e7663f93afe1ee8b79b684e59356',
    skills: {
      ponytail: 'carson-smallest-change',
      'ponytail-review': 'carson-quality-review',
      'ponytail-audit': 'carson-audit',
    },
  },
  // partially based on https://github.com/kojott/claude-replan/tree/4b25be2591730a3347a22ef1f3910c1561be4c72 (see https://github.com/kojott/claude-replan/blob/4b25be2591730a3347a22ef1f3910c1561be4c72/LICENSE for license: MIT with the Commons Clause License Condition v1.0)
  'kojott/claude-replan': {
    commit: '4b25be2591730a3347a22ef1f3910c1561be4c72',
    path: 'plugin/skills',
    skills: {
      replan: 'carson-plan-review',
      recheck: 'carson-implementation-review',
    },
  },
};
`;
