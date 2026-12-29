import {describe, expect, test} from 'vitest';

import {getInstructionsFile, getSkillsDirectory} from '../source/main.js';
import {createTestWorkspace} from './renderTemplate.js';

describe('agent path helpers', () => {
  test.each([
    ['claude-code', '.claude/skills', 'CLAUDE.md'],
    ['opencode', '.opencode/skills', 'AGENTS.md'],
  ])('%s', (agent, skillsDirectory, instructionsFile) => {
    let workspace = createTestWorkspace({agent});

    expect(getSkillsDirectory(workspace)).toBe(skillsDirectory);
    expect(getInstructionsFile(workspace)).toBe(instructionsFile);
  });

  test.each(['claude', 'Claude-Code', 'toString', undefined])('rejects %s', (agent) => {
    let workspace = createTestWorkspace({agent});

    expect(() => getSkillsDirectory(workspace)).toThrow('use "claude-code" or "opencode"');
    expect(() => getInstructionsFile(workspace)).toThrow('use "claude-code" or "opencode"');
  });
});
