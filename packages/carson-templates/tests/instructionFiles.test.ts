import {describe, expect, test} from 'vitest';

import {createTestWorkspace, renderTemplate} from './renderTemplate.js';

const PROJECT = {
  name: '@acme/lib',
  relativePath: 'packages/lib',
  config: {},
  packageJson: {name: '@acme/lib', description: 'A test library.'},
};

describe('instruction files', () => {
  test('root instruction file', async () => {
    let template = 'workspace/instructions.md.ejs';
    let claudeCode = await renderTemplate(template, {
      workspace: createTestWorkspace({agent: 'claude-code'}),
    });
    let opencode = await renderTemplate(template, {
      workspace: createTestWorkspace({agent: 'opencode'}),
    });

    expect(claudeCode).toHaveLength(1);
    expect(claudeCode[0]?.to).toBe('CLAUDE.md');
    expect(claudeCode[0]?.content).toMatch(
      /^@README\.md\n\nDecisions are recorded in `decisions\/`/,
    );
    expect(opencode).toHaveLength(1);
    expect(opencode[0]?.to).toBe('AGENTS.md');
    expect(opencode[0]?.content).toMatch(/^Decisions are recorded in `decisions\/`/);

    for (let render of [...claudeCode, ...opencode]) {
      expect(render.content).toContain('Always ask for approval before updating memory.');
    }

    await expect(renderTemplate(template, {workspace: createTestWorkspace()})).resolves.toEqual([]);
  });

  test.each(['library', 'react-library', 'app'])('package instruction files: %s', async (name) => {
    let template = `projects/${name}/instructions.md.ejs`;
    let claudeCode = await renderTemplate(template, {
      workspace: createTestWorkspace({agent: 'claude-code'}),
      project: PROJECT,
    });
    let opencode = await renderTemplate(template, {
      workspace: createTestWorkspace({agent: 'opencode'}),
      project: PROJECT,
    });

    expect(claudeCode).toHaveLength(1);
    expect(claudeCode[0]?.to).toBe('CLAUDE.md');
    expect(claudeCode[0]?.content).toContain('Package `@acme/lib`. A test library.');
    expect(claudeCode[0]?.content).not.toContain('TODO');
    expect(opencode).toHaveLength(1);
    expect(opencode[0]?.to).toBe('AGENTS.md');
    await expect(
      renderTemplate(template, {workspace: createTestWorkspace(), project: PROJECT}),
    ).resolves.toEqual([]);
  });

  test('README development section', async () => {
    let template = 'workspace/README.md.insert.development.ejs';
    let claudeCode = await renderTemplate(template, {
      workspace: createTestWorkspace({agent: 'claude-code', branches: ['main', 'development']}),
    });
    let opencode = await renderTemplate(template, {
      workspace: createTestWorkspace({agent: 'opencode', branches: []}),
    });

    expect(claudeCode).toHaveLength(1);
    expect(claudeCode[0]?.to).toBe('README.md');
    expect(claudeCode[0]?.content).toContain('Pull requests target `development`');
    expect(claudeCode[0]?.content).toContain('`CLAUDE.md`');
    expect(claudeCode[0]?.content).toContain('Start Claude Code at the repository root');
    expect(opencode).toHaveLength(1);
    expect(opencode[0]?.content).toContain('Pull requests need a changeset: `npx changeset`.');
    expect(opencode[0]?.content).toContain('`AGENTS.md`');
    expect(opencode[0]?.content).not.toContain('Start Claude Code');
    await expect(renderTemplate(template, {workspace: createTestWorkspace()})).resolves.toEqual([]);
  });

  test('new READMEs get the development markers', async () => {
    let [render] = await renderTemplate('workspace/README.md.create.ejs', {
      workspace: createTestWorkspace(),
    });

    expect(render?.content).toContain('<!-- development --><!-- development -->');
  });

  test('decision record template', async () => {
    let template = 'workspace/decisions/template.md.ejs';
    let renders = await renderTemplate(template, {
      workspace: createTestWorkspace({agent: 'opencode'}),
    });

    expect(renders).toHaveLength(1);
    expect(renders[0]?.to).toBe('decisions/template.md');
    expect(renders[0]?.content).toContain('## Consequences');
    await expect(renderTemplate(template, {workspace: createTestWorkspace()})).resolves.toEqual([]);
  });
});
