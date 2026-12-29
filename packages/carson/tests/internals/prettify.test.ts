import path from 'node:path';
import {describe, expect, test} from 'vitest';

import {prettify} from '../../source/template/internals/prettify.js';
import {TEST_FILES_PATH} from '../constants.js';

describe('prettify()', () => {
  test('works', async () => {
    await expect(
      prettify('export const foo   =   "42"', path.join(TEST_FILES_PATH, 'foo.js')),
    ).resolves.toBe("export const foo = '42';\n");
  });

  test('works for unknown extensions', async () => {
    await expect(prettify('foo', path.join(TEST_FILES_PATH, 'foo.foo'))).resolves.toBe('foo');
  });

  test('leaves files listed in the .prettierignore of the base path unformatted', async () => {
    let raw = 'export const foo   =   "42"';

    await expect(
      prettify(raw, path.join(TEST_FILES_PATH, 'ignored/foo.js'), TEST_FILES_PATH),
    ).resolves.toBe(raw);
    await expect(
      prettify(raw, path.join(TEST_FILES_PATH, 'foo.js'), TEST_FILES_PATH),
    ).resolves.toBe("export const foo = '42';\n");
  });
});
