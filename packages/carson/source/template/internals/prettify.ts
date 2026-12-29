import path from 'node:path';
import prettier, {type Plugin} from 'prettier';
import packageJsonPrettierPlugin from 'prettier-plugin-packagejson';

import {PRETTIER_IGNORE_FILENAME} from '../../constants.js';

const NO_INFERRED_PARSER = /parser.*inferred/i;

export async function prettify(content: string, targetPath: string, basePath?: string) {
  let prettifiedContent = content;

  if (
    basePath &&
    (
      await prettier.getFileInfo(targetPath, {
        ignorePath: path.join(basePath, PRETTIER_IGNORE_FILENAME),
      })
    ).ignored
  ) {
    return content;
  }

  try {
    let prettierOptions = await prettier.resolveConfig(targetPath, {editorconfig: true});

    prettifiedContent = await prettier.format(content, {
      ...prettierOptions,
      filepath: targetPath,
      plugins: [...(prettierOptions?.plugins ?? []), packageJsonPrettierPlugin as Plugin],
    });
  } catch (error: unknown) {
    if (!NO_INFERRED_PARSER.test((error as Error).message)) {
      throw error;
    }
  }

  return prettifiedContent;
}
