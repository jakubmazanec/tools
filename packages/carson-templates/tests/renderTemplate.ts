import {templateAttributesSchema, type Workspace} from '@jakubmazanec/carson';
import {Template} from '@jakubmazanec/template';
import path from 'node:path';

import * as templatesModule from '../source/main.js';
import {TEMPLATES_PATH} from './constants.js';

export async function renderTemplate(
  templatePath: string,
  data: Record<string, unknown>,
): Promise<Array<{to: string; content: string}>> {
  let template = await Template.read(path.resolve(TEMPLATES_PATH, templatePath), {
    attributesSchema: templateAttributesSchema,
  });
  let renders = await template.render({...templatesModule, ...data} as never, {
    disablePrettier: true,
  });

  return renders.map((render) => ({to: render.attributes.to, content: render.content}));
}

export function createTestWorkspace(
  options: {agent?: string | undefined; hasTemplatesProject?: boolean; branches?: string[]} = {},
) {
  let {agent, hasTemplatesProject, branches} = options;

  return {
    path: '/workspace',
    config: {
      template: '@jakubmazanec/carson-templates:workspace',
      ...(agent !== undefined && {agent}),
    },
    projects:
      hasTemplatesProject ?
        [
          {
            name: templatesModule.TEMPLATE_PACKAGE_NAME,
            relativePath: 'packages/carson-templates',
            config: {},
            packageJson: {
              name: templatesModule.TEMPLATE_PACKAGE_NAME,
              description: 'Collection of Carson templates.',
            },
          },
        ]
      : [],
    repository: {branches: branches ?? ['main', 'development']},
    packageJson: {name: 'test-workspace'},
    dependencyVersions: {},
  } as unknown as Workspace;
}
