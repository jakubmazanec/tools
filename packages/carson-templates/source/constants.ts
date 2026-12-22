import fs from 'node:fs';
import {createRequire} from 'node:module';
import semver from 'semver';

export const AUTHOR_NAME = 'Jakub Mazanec';
export const AUTHOR_EMAIL = 'jakub@mazanec.dev';
export const AUTHOR = `${AUTHOR_NAME} <${AUTHOR_EMAIL}>`;
export const BOT_NAME = 'Bot';
export const BOT_EMAIL = 'bot@mazanec.dev';
export const BOT = `${BOT_NAME} <${BOT_EMAIL}>`;

export const BUILD_DIRECTORY = 'build';
export const STORYBOOK_BUILD_DIRECTORY = 'storybook-static';
export const SOURCE_DIRECTORY = 'source';

export const APP_PORT = 5000;

export const CARSON_PACKAGE_NAME = '@jakubmazanec/carson';
export const TEMPLATE_PACKAGE_NAME = '@jakubmazanec/carson-templates';
export const LINTER_CONFIG_PACKAGE_NAME = '@jakubmazanec/eslint-config';
export const CHANGELOG_PACKAGE_NAME = '@jakubmazanec/changesets-changelog';

export const MAIN_BRANCH_NAMES = new Set(['main', 'master']);
export const DEVELOPMENT_BRANCH_NAMES = new Set(['dev', 'develop', 'development']);

export const AGENT_FILES: Record<string, {instructionsFile: string; skillsDirectory: string}> = {
  'claude-code': {instructionsFile: 'CLAUDE.md', skillsDirectory: '.claude/skills'},
  opencode: {instructionsFile: 'AGENTS.md', skillsDirectory: '.opencode/skills'},
};

export const LINT_IGNORES = [
  '.cache/**',
  '.turbo/**',
  'bin/**',
  'coverage/**',
  'node_modules/**',
  'public/**',
  '**/*.d.ts',
  '**/*.json',
  '**/*.md',
  '**/*.mdx',
  `${BUILD_DIRECTORY}/**`,
].sort();

export const FORMAT_IGNORE_PATTERNS = [
  '.cache/',
  '.turbo/',
  'coverage/',
  'node_modules/',
  'public/',
  'npm-shrinkwrap.json',
  'package-lock.json',
  'LICENSE.md',
  `${BUILD_DIRECTORY}/`,
].sort();

export const ECMASCRIPT_VERSION = 2025;

export const TSCONFIG_COMPILER_OPTIONS = {
  composite: true,
  erasableSyntaxOnly: true,
  exactOptionalPropertyTypes: true,
  forceConsistentCasingInFileNames: true,
  isolatedModules: true,
  jsx: 'react-jsx',
  lib: ['dom', `es${ECMASCRIPT_VERSION}`],
  module: 'node16',
  moduleResolution: 'node16',
  noEmitOnError: true,
  noImplicitOverride: true,
  noImplicitReturns: true,
  noUncheckedIndexedAccess: true,
  skipLibCheck: true,
  target: `es${ECMASCRIPT_VERSION}`,
  types: ['node'],
};

export const PRETTIER_OPTIONS = {
  arrowParens: 'always',
  bracketSameLine: false,
  bracketSpacing: false,
  embeddedLanguageFormatting: 'auto',
  experimentalTernaries: true,
  htmlWhitespaceSensitivity: 'css',
  jsxSingleQuote: false,
  printWidth: 100,
  proseWrap: 'always',
  quoteProps: 'as-needed',
  requirePragma: false,
  semi: true,
  singleQuote: true,
  trailingComma: 'all',
  // TODO: remove when this is fixed: https://github.com/prettier/prettier/issues/15956
  overrides: [
    {
      files: ['tsconfig.json'],
      options: {
        trailingComma: 'none',
      },
    },
  ],
};

export const TYPEDOC_CONFIG = {
  plugin: 'typedoc-plugin-markdown',
  entryPoints: [`./${SOURCE_DIRECTORY}/main.ts`],
  out: 'docs',
  readme: 'none',
  githubPages: false,
  hideBreadcrumbs: true,
};

// dependencies
let require = createRequire(import.meta.url);
let templatesPackageJson = JSON.parse(
  fs.readFileSync(require.resolve(`${TEMPLATE_PACKAGE_NAME}/package.json`), {
    encoding: 'utf8',
  }),
) as {
  version: string;
  peerDependencies: Record<string, string>;
  engines: {node: string; npm: string};
};
let carsonPackageVersion =
  semver
    .minVersion(templatesPackageJson.peerDependencies[CARSON_PACKAGE_NAME] ?? '^1.0.0')
    ?.format() ?? '1.0.0';
let isCarsonPackageVersionPrerelease = !!semver.prerelease(carsonPackageVersion)?.length;
let templatesPackageVersion = templatesPackageJson.version;
let isTemplatesPackageVersionPrerelease = !!semver.prerelease(templatesPackageVersion)?.length;

export const DEPENDENCY_VERSIONS: Record<string, string> = {
  [CARSON_PACKAGE_NAME]:
    isCarsonPackageVersionPrerelease ? carsonPackageVersion : `^${carsonPackageVersion}`,
  [TEMPLATE_PACKAGE_NAME]:
    isTemplatesPackageVersionPrerelease ? templatesPackageVersion : `^${templatesPackageVersion}`,
  [CHANGELOG_PACKAGE_NAME]: '^2.0.0',
  [LINTER_CONFIG_PACKAGE_NAME]: '^5.0.0',

  '@changesets/cli': '^3.0.0',
  '@chromatic-com/storybook': '^5.0.0',
  '@react-router/dev': '^8.0.0',
  '@react-router/fs-routes': '^8.0.0',
  '@react-router/node': '^8.0.0',
  '@react-router/serve': '^8.0.0',
  '@storybook/addon-links': '^10.0.0',
  '@storybook/addon-docs': '^10.0.0',
  '@storybook/react-vite': '^10.0.0',
  '@types/lodash': '^4.0.0',
  '@types/react': '^19.0.0',
  '@types/semver': '^7.0.0',
  '@types/react-dom': '^19.0.0',
  '@vitest/browser-playwright': '^5.0.0',
  '@vitest/coverage-v8': '^5.0.0',
  chromatic: '^18.0.0',
  concurrently: '^10.0.0',
  'cross-env': '^10.0.0',
  'del-cli': '^8.0.0',
  esbuild: '^0.28.0',
  eslint: '^9.0.0',
  execa: '^10.0.0',
  isbot: '^5.0.0',
  lodash: '^4.0.0',
  'patch-package': '^8.0.0',
  playwright: '^1.60.0',
  prettier: '^3.0.0',
  'prettier-plugin-packagejson': '^3.0.0',
  'prettier-plugin-tailwindcss': '^0.8.0',
  react: '^19.0.0',
  'react-dom': '^19.0.0',
  'react-router': '^8.0.0',
  semver: '^7.0.0',
  storybook: '^10.0.0',
  tailwindcss: '^4.0.0',
  '@tailwindcss/vite': '^4.0.0',
  tsx: '^4.0.0',
  turbo: '^2.0.0',
  typedoc: '^0.28.0',
  'typedoc-plugin-markdown': '^4.0.0',
  typescript: '^6.0.0',
  vite: '^8.0.0',
  vitest: '^5.0.0',
  'vitest-browser-react': '^2.0.0',

  node: '^26.0.0',
  '@types/node': '^26.0.0',
  npm: '^12.0.0',

  gel: '^6.7.0',
};

// the `node` and `npm` literals above only mark the major version for
// `create-dependencies-changeset.mts`; templates require what this package itself requires
Object.assign(DEPENDENCY_VERSIONS, templatesPackageJson.engines);

export type SkillSource = {
  version?: string;
  commit: string;
  path?: string;
  skills: Record<string, string>;
};
export type SkillSources = Record<string, SkillSource>;

export const SESSION_START_SKILL_NAME = 'carson-use-skills';

export const SKILL_SOURCES: SkillSources = {};

// tests
export const TEST_GLOB = 'tests/**/*.test.?(c|m)[jt]s?(x)';
export const BROWSER_TEST_GLOB = 'tests/**/*.browser.test.?(c|m)[jt]s?(x)';

// commands
export const FORMAT_COMMAND = 'prettier . --write --ignore-unknown';
export const TEST_COMMAND = 'vitest run --coverage --passWithNoTests';
