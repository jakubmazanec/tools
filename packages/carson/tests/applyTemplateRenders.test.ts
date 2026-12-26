import {createTempDirectory} from '@jakubmazanec/fs-utils';
import fs from 'fs-extra';
import path from 'node:path';
import {describe, expect, test} from 'vitest';

import {applyTemplateRenders} from '../source/template/applyTemplateRenders.js';
import {type TemplateRenders} from '../source/template/TemplateRenders.js';

describe('applyTemplateRenders()', () => {
  test('writes .prettierignore first and leaves the files it lists unformatted', async () => {
    let raw = 'export const foo   =   "42"';
    let targetPath = await createTempDirectory('carson-apply-');
    let templateRenders = [
      ['.claude/skills/x/a.js', raw],
      ['.prettierignore', '.claude/skills/x/\n'],
      ['b.js', raw],
    ].map(([to, content]) => ({
      attributes: {to, strategy: 'overwrite'},
      data: {},
      content,
      template: {path: to},
    })) as unknown as TemplateRenders;

    await applyTemplateRenders({templateRenders, targetPath, ignoreStrategies: []});

    let a = await fs.readFile(path.join(targetPath, '.claude/skills/x/a.js'), 'utf8');
    let b = await fs.readFile(path.join(targetPath, 'b.js'), 'utf8');

    expect(a).toBe(raw);
    expect(b).not.toBe(raw);

    await applyTemplateRenders({templateRenders, targetPath, ignoreStrategies: []});

    await expect(fs.readFile(path.join(targetPath, '.claude/skills/x/a.js'), 'utf8')).resolves.toBe(
      a,
    );
    await expect(fs.readFile(path.join(targetPath, 'b.js'), 'utf8')).resolves.toBe(b);

    await fs.remove(targetPath);
  });
});
