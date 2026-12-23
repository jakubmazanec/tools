import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, test} from 'vitest';

import {SKILL_SOURCES} from '../source/main.js';
import {TEMPLATES_PATH} from './constants.js';
import {createTestWorkspace, renderTemplate} from './renderTemplate.js';
import {SKILL_SOURCES_FIXTURE} from './skillSourcesFixture.js';

type RenovateConfig = {
  enabledManagers: string[];
  packageRules: unknown[];
  customManagers?: Array<{managerFilePatterns: string[]; matchStrings: string[]}>;
};

async function renderRenovateConfig(hasTemplatesProject: boolean) {
  let [render] = await renderTemplate('workspace/renovate.json.ejs', {
    workspace: createTestWorkspace({hasTemplatesProject}),
  });

  return JSON.parse(render!.content) as RenovateConfig;
}

async function renderWorkflow(hasTemplatesProject: boolean) {
  let [render] = await renderTemplate('workspace/.github/workflows/update-pull-request.yaml.ejs', {
    workspace: createTestWorkspace({hasTemplatesProject}),
  });

  return render!.content;
}

function findSources(constantsFile: string, matchString: string) {
  return [...constantsFile.matchAll(new RegExp(matchString, 'g'))].map((match) => {
    let {depName, currentValue, currentDigest} = match.groups!;

    return [depName, currentValue, currentDigest];
  });
}

describe('upstream skill updates', () => {
  test('generates the merge script only where carson-templates is present', async () => {
    let renders = await renderTemplate('workspace/.github/tools/merge-upstream-skills.ts.ejs', {
      workspace: createTestWorkspace({hasTemplatesProject: true}),
    });

    expect(renders).toHaveLength(1);
    expect(renders[0]?.to).toBe('tools/scripts/merge-upstream-skills.mts');
    expect(renders[0]?.content).toContain("templatesProjectPath: 'packages/carson-templates'");
    expect(renders[0]?.content).toContain("from '@jakubmazanec/carson-templates'");
    await expect(
      renderTemplate('workspace/.github/tools/merge-upstream-skills.ts.ejs', {
        workspace: createTestWorkspace(),
      }),
    ).resolves.toEqual([]);
  });

  test('runs the merge between Generate changeset and Update Carson', async () => {
    let workflow = await renderWorkflow(true);

    expect(workflow.indexOf('- name: Generate changeset')).toBeLessThan(
      workflow.indexOf('- name: Merge upstream skills'),
    );
    expect(workflow.indexOf('- name: Merge upstream skills')).toBeLessThan(
      workflow.indexOf('- name: Update Carson'),
    );
    expect(workflow).toContain('run: npx tsx tools/scripts/merge-upstream-skills.mts');
    await expect(renderWorkflow(false)).resolves.not.toContain('Merge upstream skills');
  });

  test('tracks skill sources in Renovate only where carson-templates is present', async () => {
    let withProject = await renderRenovateConfig(true);
    let withoutProject = await renderRenovateConfig(false);

    expect(withProject.enabledManagers).toEqual([
      'npm',
      'nodenv',
      'nvm',
      'github-actions',
      'custom.regex',
    ]);
    expect(withProject.packageRules.at(-1)).toEqual({
      matchManagers: ['custom.regex'],
      groupName: 'Skills',
      minimumReleaseAge: '60 days',
      schedule: ['at any time'],
    });
    expect(withProject.packageRules).toHaveLength(withoutProject.packageRules.length + 1);
    expect(withProject.customManagers).toEqual([
      {
        customType: 'regex',
        managerFilePatterns: ['/^packages/carson-templates/source/constants\\.ts$/'],
        matchStrings: [
          "'(?<depName>[^']+)': \\{\\s*version: '(?<currentValue>[^']+)',\\s*commit: '(?<currentDigest>[0-9a-f]{40})'",
        ],
        datasourceTemplate: 'github-tags',
      },
    ]);
    expect(withoutProject.customManagers).toBeUndefined();
    expect(withoutProject.enabledManagers).toHaveLength(4);
  });

  test('Renovate finds every versioned skill source', async () => {
    let [matchString] = (await renderRenovateConfig(true)).customManagers![0]!.matchStrings;
    let constantsFile = fs.readFileSync(
      path.resolve(TEMPLATES_PATH, '../source/constants.ts'),
      'utf8',
    );

    expect(findSources(SKILL_SOURCES_FIXTURE, matchString!)).toEqual([
      ['obra/superpowers', 'v7.1.0', '522986dabe61efd8bee711a6ffe30df679cf6195'],
      ['DietrichGebert/ponytail', 'v5.4.0', '4b36f09c2754e7663f93afe1ee8b79b684e59356'],
    ]);
    expect(findSources(constantsFile, matchString!)).toEqual(
      Object.entries(SKILL_SOURCES)
        .filter(([, source]) => source.version !== undefined)
        .map(([name, source]) => [name, source.version, source.commit]),
    );
  });
});
