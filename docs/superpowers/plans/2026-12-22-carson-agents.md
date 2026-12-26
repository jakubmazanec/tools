# Carson AI agent support, iteration 1: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`)
> syntax for tracking.

**Goal:** One `agent` setting in `.carson/workspace.json` makes Carson generate instruction files,
the `carson-*` skills, session-start text and settings for Claude Code or OpenCode 2, and skills
derived from upstream projects stay mergeable through Renovate without AI in CI.

**Architecture:** Carson learns to skip files listed in `.prettierignore`. carson-templates gets the
agent templates, two path helpers and a `mergeUpstreamSkills` function in `source/`; a thin
generated script calls that function from the Renovate workflow, and it writes the skill templates
from the upstream commits pinned in `SKILL_SOURCES`. Work lands as pull request 1 (everything,
`agent` not yet set in tools), a never-merged rehearsal, pull request 2 (first import and switch-on
in tools), six tweak pull requests, the release and the apps pull request.

**Tech Stack:** TypeScript 6 (ESM, Node 26), EJS templates read by `@jakubmazanec/template`, vitest
5, Prettier 3.9 (`getFileInfo`), git (`fetch` by SHA, `merge-file --diff3`), Renovate regex
manager, Claude Code hooks, OpenCode 2 plugin API.

**Spec:** `docs/superpowers/specs/2026-12-19-carson-agents-design.md` (decisions D1 to D63 in
`docs/superpowers/specs/2026-12-14-carson-agents-notes.md`). Section numbers below (5.3, 5.6, ...)
refer to the spec.

**Changed on 2026-12-26 (decision 64 in the notes):** upstream skills are merged by hand, not in CI.
Tasks 1 to 10 stay as the record of what was built first. Since then: `mergeUpstreamSkills` looks at
the skill folders instead of `HEAD~1`, runs with an uncommitted `constants.ts`, never removes or
renames a skill folder and always writes a `minor` changeset; `update-pull-request.yaml` has no merge
step; `tests/skills.test.ts` fails until the merge has run; `carson-resolve-skill-conflicts` became
`carson-update-upstream-skills`, which also runs the merge.

## Global Constraints

- The setting is `workspace.config.agent`, exactly `"claude-code"` or `"opencode"`. Missing: nothing
  from this plan is generated. Any other value: `carson update workspace` fails with
  `Unknown agent "<value>" in .carson/workspace.json; use "claude-code" or "opencode".`
- No other option, flag or config key (D22, D46).
- Every `if:` renders to a literal `true` or `false`: wrap it in `Boolean(...)` or use `===`.
- No "DO NOT EDIT" header in instruction files, skills, `decisions/template.md`, the README section
  or the JSON settings files (D15). Generated scripts, the plugin, `.gitignore`, `.gitattributes` and
  `.prettierignore` keep the existing header comment.
- No attribution inside skill files and no copied LICENSE files; the comment above each
  `SKILL_SOURCES` entry is the only attribution (D11, D12, D33, D62).
- Hook script and OpenCode plugin: Node built-ins only, no network, no child processes, never read
  stdin; on any error the hook prints nothing and exits 0, the plugin never throws.
- Upstream text never runs as EJS: every `<%` becomes `<%%` and every `%>` becomes `%%>` when it
  enters a template.
- Hooks need no Git Bash: exec form (`command` plus `args`).
- The `SKILL_SOURCES` literal stays plain JavaScript: no `as const`, `satisfies` or computed keys
  inside it; in each entry `version` comes first and `commit` right after it.
- Never hand-edit machine-owned files: `packages/*/docs/**`, `typedoc.config.cjs`,
  `CONTRIBUTING.md`, `.github/workflows/*.yaml`, `tools/scripts/*.mts`, Carson's generated files in
  the workspace. Regenerate with `npm run prepare` (rebuilds carson and carson-templates, runs
  `carson update workspace`) and commit the result.
- Never run the carson-templates smoke tests locally: no `npm test` at the root or in
  carson-templates, no `turbo run test` that includes carson-templates. Allowed locally: single test
  files (`npx vitest run tests/<file>.test.ts` in `packages/carson-templates`), all its other tests
  (`npx vitest run --exclude "**/smoke-tests.test.ts"`), carson's whole task
  (`npx turbo run test --no-daemon --filter=@jakubmazanec/carson`) and
  `npx turbo run typecheck lint --no-daemon --filter=@jakubmazanec/carson-templates`. CI runs
  `npm test`.
- After switching branches run `npx turbo run build --no-daemon` before trusting lint, typecheck or
  tests: stale `build/` folders break them.
- Changesets: `npx changeset add --empty` (random name), then fill in front matter and text. The
  only hand-named changeset is the merge function's `skills-update-<short hash>.md`.
- Commit messages and pull request texts: no AI attribution, no em dashes. Ask Jakub before every
  push, pull request, merge, release or deletion of an untracked file.
- CI fails if `git status --porcelain` is non-empty after `npm ci` or `npm test`: commit
  regenerated files.

Plan decisions that go beyond the spec's wording (spec section 7 leaves script structure, test
setup and the `generate` hook to the builder):

1. The merge logic lives in carson-templates `source/mergeUpstreamSkills.ts` (with
   `parseSkillSources` and `renameSkillText` next to it) and runs git through simple-git, as
   Carson's own source does (`getRepositoryBranches.ts`, `getRepositoryUrl.ts`). `simple-git`
   (`^4.0.2`, Carson's range) is added to the `dependencies` of carson-templates, because Carson
   imports the package's main module in every workspace, so published source cannot rely on a
   devDependency. The generated
   `tools/scripts/merge-upstream-skills.mts` only calls it. Reason: the skills test must run the
   same rename transform (5.6, "a template that the rename transform would still change"), and
   `source/` is typechecked, linted and covered, which `tools/scripts` never is (section 8).
2. Self-references are rewritten for every mapped upstream skill name, not only the four 5.6 lists.
   Upstream ponytail contains `` `/ponytail lite|full|ultra` ``; with only four names the skills
   test ("any `/ponytail...` self-reference") would fail on the first import, before the
   level-switching tweak removes that text.
3. A sibling helper `getInstructionsFile(workspace)` (5.1 allows one): the root and package
   instruction files and the README section need the file name.
4. The OpenCode plugin also registers on the `generate` session hook, as upstream superpowers does
   to keep the prompt prefix the same for all request kinds; it ignores events without a `system`
   array.
5. The skills test does not look for unescaped EJS, because the planned `session-start.md` tweak
   adds EJS on purpose; the merge tests pin the escape instead.
6. Where section 8 runs `npm test` locally (rehearsal, workflow simulation), this plan runs the
   allowed checks above; CI runs the rest.

## Review Focus

1. A workspace without `agent` (apps today, tools until pull request 2): `carson update workspace`
   output must stay byte-identical to today. Tests: every new template test renders with no agent
   and expects no render; Task 8 compares no-agent `.gitignore` and `.prettierignore` with today's
   content; in Task 5 regeneration in tools changes only the three carson-templates-only files.
2. A typo in `agent` (`"claude"`) must fail loudly even while `SKILL_SOURCES` is empty, not generate
   half a setup. Test: Task 8, the `.prettierignore` render rejects.
3. Session-start files missing (a checkout before `carson update`, a renamed skill) or a repository
   path with spaces: the hook prints nothing and exits 0, the plugin adds nothing and never throws.
   Tests: Task 7.
4. Upstream text with EJS delimiters, CRLF, NUL bytes or dot-file paths: escaped, normalized or
   refused with nothing written. Tests: Tasks 3 and 4.
5. A second `carson update workspace` (CI's `npm ci` after a local update) must change nothing:
   `.prettierignore` is written before the files it lists. Tests: Task 1 applies twice; Tasks 11
   and 12 run `npm ci` and check `git status`.

---

## File map

carson (`packages/carson/`):

- Modify `source/constants.ts`, `source/template/internals/prettify.ts`, every `prettify` caller in
  `source/template/internals/`, `source/template/applyTemplateRenders.ts`.
- Create `tests/applyTemplateRenders.test.ts`, `tests/test-files/.prettierignore`; modify
  `tests/internals/prettify.test.ts`.

carson-templates (`packages/carson-templates/`):

- `source/`: modify `constants.ts` (`AGENT_FILES`, skill source types, `SESSION_START_SKILL_NAME`,
  `SKILL_SOURCES`) and `main.ts`; create `getSkillsDirectory.ts`, `getInstructionsFile.ts`,
  `parseSkillSources.ts`, `renameSkillText.ts`, `mergeUpstreamSkills.ts`.
- `templates/workspace/`: create `instructions.md.ejs`, `README.md.insert.development.ejs`,
  `decisions/template.md.ejs`, `.claude/settings.json.ejs`,
  `.claude/hooks/carson-session-start.mjs.ejs`, `.opencode/plugins/carson.js.ejs`,
  `opencode.json.ejs`, `.gitattributes.ejs`, `.github/tools/merge-upstream-skills.ts.ejs`,
  `skills/carson-update-template-dependencies/SKILL.md.ejs`,
  `skills/carson-resolve-skill-conflicts/SKILL.md.ejs`; modify `README.md.create.ejs`,
  `.gitignore.ejs`, `.prettierignore.ejs`, `renovate.json.ejs`,
  `.github/workflows/update-pull-request.yaml.ejs`. Fetched skills arrive in Task 12 as
  `skills/<name>/<path>.ejs`, written by the merge function.
- `templates/projects/`: create `library/instructions.md.ejs`, `react-library/instructions.md.ejs`,
  `app/instructions.md.ejs`.
- `tests/`: create `renderTemplate.ts`, `skillSourcesFixture.ts`, `getSkillsDirectory.test.ts`,
  `parseSkillSources.test.ts`, `renameSkillText.test.ts`, `mergeUpstreamSkills.test.ts`,
  `skillUpdates.test.ts`, `instructionFiles.test.ts`, `sessionStart.test.ts`,
  `ignoreFiles.test.ts`, `skills.test.ts`; modify `smoke-tests.test.ts`.
- Modify `package.json` (devDependency `@jakubmazanec/template`; dependency `simple-git`),
  `README.md` ("Usage").

---

### Task 1: Carson leaves files listed in `.prettierignore` unformatted

**Files:**

- Modify: `packages/carson/source/constants.ts`
- Modify: `packages/carson/source/template/internals/prettify.ts`
- Modify: `createUsingTemplateRender.ts`, `overwriteUsingTemplateRender.ts`,
  `mergeUsingTemplateRender.ts`, `insertUsingTemplateRender.ts`,
  `uninsertUsingTemplateRenderSnapshot.ts`, `unmergeUsingTemplateRenderSnapshot.ts`,
  `deleteUsingTemplateRenderSnapshot.ts` in `packages/carson/source/template/internals/`
- Modify: `packages/carson/source/template/applyTemplateRenders.ts`
- Create: `packages/carson/tests/test-files/.prettierignore` (one line: `ignored/`)
- Modify: `packages/carson/tests/internals/prettify.test.ts`
- Create: `packages/carson/tests/applyTemplateRenders.test.ts`

**Interfaces:**

- Produces: `PRETTIER_IGNORE_FILENAME = '.prettierignore'` in carson `source/constants.ts`;
  `prettify(content: string, targetPath: string, basePath?: string): Promise<string>`, which returns
  `content` unchanged when `basePath` is given and
  `(await prettier.getFileInfo(targetPath, {ignorePath: path.join(basePath, PRETTIER_IGNORE_FILENAME)})).ignored`.

- [ ] **Step 1: Prepare the branch**

Run: `git switch agents-support` (it holds the spec commit), then `npx turbo run build --no-daemon`.
Expected: build succeeds for 12 packages.

- [ ] **Step 2: Write the failing tests**

In `tests/internals/prettify.test.ts`:

```ts
test('leaves files listed in the .prettierignore of the base path unformatted', async () => {
  let raw = 'export const foo   =   "42"';

  await expect(
    prettify(raw, path.join(TEST_FILES_PATH, 'ignored/foo.js'), TEST_FILES_PATH),
  ).resolves.toBe(raw);
  await expect(prettify(raw, path.join(TEST_FILES_PATH, 'foo.js'), TEST_FILES_PATH)).resolves.toBe(
    "export const foo = '42';\n",
  );
});
```

New `tests/applyTemplateRenders.test.ts`, test
`'writes .prettierignore first and leaves the files it lists unformatted'`: in a
`createTempDirectory('carson-apply-')` folder apply three `overwrite` renders in this order (the
order `renderCarsonTemplate` sorts them into): `.claude/skills/x/a.js` with
`export const foo   =   "42"`, `.prettierignore` with `.claude/skills/x/\n`, `b.js` with the same
raw code (`templateRenders` built as `{attributes: {to, strategy: 'overwrite'}, data: {}, content,
template: {path: to}}`, cast to `TemplateRenders`; `ignoreStrategies: []`, no `snapshotPath`).
Assert `a.js` equals the raw code and `b.js` does not. Apply the same renders a second time and
assert both files are byte-identical to the first run.

- [ ] **Step 3: Run the tests to verify they fail**

Run (in `packages/carson`):
`npx vitest run tests/internals/prettify.test.ts tests/applyTemplateRenders.test.ts`
Expected: FAIL, the ignored files come back formatted.

- [ ] **Step 4: Implement**

`prettify` as in Interfaces. Every `prettify` call in `source/template/internals/` passes the
function's `basePath` (`saveProjectConfig` and `saveWorkspaceConfig` stay as they are). In
`applyTemplateRenders` the third loop ("strategies that change files") iterates
`_.sortBy(templateRenders, (templateRender) => templateRender.attributes.to !== PRETTIER_IGNORE_FILENAME)`;
`saveTemplateRenderSnapshots` keeps receiving the original `templateRenders`, so committed
`.carson/*.snapshot` files keep their order.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx turbo run test --no-daemon --filter=@jakubmazanec/carson`
Expected: PASS (build, typecheck, lint, vitest).

- [ ] **Step 6: Changeset and commit**

`npx changeset add --empty`, then set the front matter to `'@jakubmazanec/carson': minor` and the
text to: "Files listed in the `.prettierignore` of the workspace or project are no longer formatted
when Carson writes them; Carson writes `.prettierignore` before the other files."

```bash
git add packages/carson .changeset
git commit -m "Skip formatting of files listed in .prettierignore in Carson"
```

---

### Task 2: Agent path helpers and the template test harness

**Files:**

- Modify: `packages/carson-templates/source/constants.ts`, `source/main.ts`
- Create: `source/getSkillsDirectory.ts`, `source/getInstructionsFile.ts`
- Modify: `package.json`, `package-lock.json`, `tsconfig.json` (reference regenerated by Carson)
- Create: `tests/renderTemplate.ts`, `tests/getSkillsDirectory.test.ts`

**Interfaces:**

- Produces, exported from `main.ts`:
  - `AGENT_FILES: Record<string, {instructionsFile: string; skillsDirectory: string}>` =
    `{'claude-code': {instructionsFile: 'CLAUDE.md', skillsDirectory: '.claude/skills'}, opencode:
    {instructionsFile: 'AGENTS.md', skillsDirectory: '.opencode/skills'}}`.
  - `getSkillsDirectory(workspace: Workspace | Workspace<false>): string` and
    `getInstructionsFile(workspace: Workspace | Workspace<false>): string`. Both throw
    `new Error(`Unknown agent "${String(agent)}" in .carson/workspace.json; use "claude-code" or "opencode".`)`
    unless `Object.hasOwn(AGENT_FILES, agent)`.
- Produces in `tests/renderTemplate.ts` (used by every later test):
  - `renderTemplate(templatePath: string, data: Record<string, unknown>): Promise<Array<{to: string; content: string}>>`:
    `Template.read(path.resolve(TEMPLATES_PATH, templatePath), {attributesSchema: templateAttributesSchema})`
    (`Template` from `@jakubmazanec/template`, schema from `@jakubmazanec/carson`), then
    `render({...templatesModule, ...data}, {disablePrettier: true})` with
    `import * as templatesModule from '../source/main.js'` (cast the data as Carson's own call
    needs). Keys in `data` override module exports, so tests can pass a fake `SKILL_SOURCES`.
    Absolute paths work too.
  - `createTestWorkspace(options?: {agent?: string; hasTemplatesProject?: boolean; branches?: string[]}): Workspace`:
    `{path: '/workspace', config: {template: '@jakubmazanec/carson-templates:workspace', agent},
    projects: hasTemplatesProject ? [{name: TEMPLATE_PACKAGE_NAME, relativePath:
    'packages/carson-templates', config: {}, packageJson: {name: TEMPLATE_PACKAGE_NAME,
    description: 'Collection of Carson templates.'}}] : [], repository: {branches: branches ??
    ['main', 'development']}, packageJson: {name: 'test-workspace'}, dependencyVersions: {}}`,
    leaving `agent` out when undefined, cast `as unknown as Workspace`.

- [ ] **Step 1: Add the devDependency**

Run: `npm install --save-dev @jakubmazanec/template@^3.0.0 --workspace packages/carson-templates`,
then `npm run prepare`.
Expected: `git status --short` lists only `package-lock.json`,
`packages/carson-templates/package.json` and `packages/carson-templates/tsconfig.json` (new
`packages/template` reference).

- [ ] **Step 2: Write the failing test**

`tests/getSkillsDirectory.test.ts`:

```ts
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
```

- [ ] **Step 3: Run it to verify it fails**

Run (in `packages/carson-templates`): `npx vitest run tests/getSkillsDirectory.test.ts`
Expected: FAIL, the helpers do not exist.

- [ ] **Step 4: Implement the constant, the two helpers and `tests/renderTemplate.ts`**

- [ ] **Step 5: Run it to verify it passes**

Run: `npx vitest run tests/getSkillsDirectory.test.ts`, then
`npx turbo run typecheck lint --no-daemon --filter=@jakubmazanec/carson-templates`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add package-lock.json packages/carson-templates
git commit -m "Add agent path helpers to carson-templates"
```

---

### Task 3: Skill sources and the rename transform

**Files:**

- Modify: `packages/carson-templates/source/constants.ts`
- Create: `source/parseSkillSources.ts`, `source/renameSkillText.ts` (not exported from `main.ts`)
- Create: `tests/skillSourcesFixture.ts`, `tests/parseSkillSources.test.ts`,
  `tests/renameSkillText.test.ts`

**Interfaces:**

- Produces in `constants.ts` (exported through `main.ts`):
  - `type SkillSource = {version?: string; commit: string; path?: string; skills: Record<string, string>}`;
    `type SkillSources = Record<string, SkillSource>`;
  - `SESSION_START_SKILL_NAME = 'carson-use-skills'`;
  - `export const SKILL_SOURCES: SkillSources = {};` placed after `DEPENDENCY_VERSIONS`.
- Produces in `parseSkillSources.ts`:
  - `SKILL_PATH_REGEXP = /^[A-Za-z0-9_-][A-Za-z0-9._-]*(\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/`;
  - `parseSkillSources(constantsSource: string): SkillSources`: cuts the literal with
    `/export const SKILL_SOURCES\b[^=]*=\s*(\{[\s\S]*?\});/` (no match: `{}`), evaluates
    `` `(${literal})` `` with `vm.runInNewContext`, then validates and throws an `Error` naming the
    key and field: key `/^[\w.-]+\/[\w.-]+$/`, `commit` `/^[0-9a-f]{40}$/`, `version` absent or a
    non-empty string, `path` absent or matching `SKILL_PATH_REGEXP`, `skills` a plain object whose
    keys and values are single segments `/^[A-Za-z0-9_-][A-Za-z0-9._-]*$/`.
- Produces in `renameSkillText.ts`:
  `renameSkillText(text: string, upstream: string, sources: SkillSources): string`. `upstream` is
  the key the text comes from. Rules in this order, names escaped with `_.escapeRegExp`:
  1. `\r\n` to `\n`;
  2. for the skill of `upstream` mapped to `SESSION_START_SKILL_NAME`:
     `(?<![\w-])<x>/SKILL\.md` to `carson-use-skills/session-start.md`;
  3. inside the leading front matter only (text starts with `---\n`, up to the next `\n---\n`):
     `^name: <x>$` to `name: <mapped>`, for the skills of `upstream`;
  4. for every key in `sources`, prefix = the part after `/`:
     `(?<![\w-])<prefix>:<x>(?![\w-])` to `<mapped>`, for the skills of that key;
  5. `(?<![\w./-])/<x>(?![\w-])` to `/<mapped>`, for the skills of `upstream`;
  6. `\.\./<x>(?![\w-])` to `../<mapped>`, for the skills of `upstream`.

  It does not escape EJS; `mergeUpstreamSkills` does.

- [ ] **Step 1: Write the fixture and the failing tests**

`tests/skillSourcesFixture.ts` exports `SKILL_SOURCES_FIXTURE: string`: an `import` line, one
other `export const`, then the `SKILL_SOURCES` literal from 5.6 verbatim (comments included),
declared as `export const SKILL_SOURCES: SkillSources = {`.

`tests/parseSkillSources.test.ts`:

- `'parses the spec literal'`: result has the three keys;
  `result['obra/superpowers']` has `version: 'v7.1.0'`,
  `commit: '522986dabe61efd8bee711a6ffe30df679cf6195'` and 12 skills;
  `result['kojott/claude-replan']` equals
  `{commit: '4b25be2591730a3347a22ef1f3910c1561be4c72', path: 'plugin/skills', skills: {replan: 'carson-plan-review', recheck: 'carson-implementation-review'}}`.
- `'returns an empty object without the constant'`:
  `parseSkillSources('export const OTHER = 1;\n')` equals `{}`.
- `'matches the real constants.ts'`: parsing `source/constants.ts` equals the imported
  `SKILL_SOURCES`.
- `'rejects invalid entries'` (`test.each`, each a one-entry literal): key `'superpowers'`, commit
  `'abc'`, `path: '../x'`, skill key `'a/b'`, skill value `'.hidden'`; each throws.

`tests/renameSkillText.test.ts`, with `sources = parseSkillSources(SKILL_SOURCES_FIXTURE)`:

| upstream | input | expected |
|---|---|---|
| `obra/superpowers` | `---\nname: brainstorming\ndescription: x\n---\nname: brainstorming\n` | `---\nname: carson-design\ndescription: x\n---\nname: brainstorming\n` |
| `obra/superpowers` | ``Use superpowers:writing-plans and ponytail:ponytail-review, not superpowers:skill-name or `ponytail:` comments.`` | ``Use carson-plan and carson-quality-review, not superpowers:skill-name or `ponytail:` comments.`` |
| `kojott/claude-replan` | `Run /replan, then /recheck; records go to docs/replan/ and ./replan/x.` | `Run /carson-plan-review, then /carson-implementation-review; records go to docs/replan/ and ./replan/x.` |
| `DietrichGebert/ponytail` | ``Say `/ponytail lite|full|ultra` or /ponytail-audit.`` | ``Say `/carson-smallest-change lite|full|ultra` or /carson-audit.`` |
| `obra/superpowers` | `[x](../using-superpowers/references/gemini-tools.md), ../subagent-driven-development, ../re-review-prompt.md` | `[x](../carson-use-skills/references/gemini-tools.md), ../carson-implement, ../re-review-prompt.md` |
| `obra/superpowers` | `see using-superpowers/SKILL.md` | `see carson-use-skills/session-start.md` |
| `obra/superpowers` | `a\r\nb\r\n` | `a\nb\n` |

Plus `'is idempotent'`: for every row, renaming the expected output again returns it unchanged.

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/parseSkillSources.test.ts tests/renameSkillText.test.ts`
Expected: FAIL, modules missing.

- [ ] **Step 3: Implement the constants, `parseSkillSources` and `renameSkillText`**

- [ ] **Step 4: Run them to verify they pass**

Run: the same command, then
`npx turbo run typecheck lint --no-daemon --filter=@jakubmazanec/carson-templates`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/carson-templates
git commit -m "Add skill sources and the skill rename transform"
```

---

### Task 4: `mergeUpstreamSkills`

**Files:**

- Create: `packages/carson-templates/source/mergeUpstreamSkills.ts`
- Modify: `source/main.ts`, `package.json` (dependency `simple-git`), `package-lock.json`
- Create: `tests/mergeUpstreamSkills.test.ts`

**Interfaces:**

- Consumes: `parseSkillSources`, `SKILL_PATH_REGEXP`, `renameSkillText`,
  `SESSION_START_SKILL_NAME`, `TEMPLATE_PACKAGE_NAME`; `renderTemplate`, `createTestWorkspace`
  (Task 2) in the test.
- Produces, exported from `main.ts`:

```ts
export type MergeUpstreamSkillsOptions = {cwd?: string; templatesProjectPath: string};
export type MergeUpstreamSkillsResult = {conflicts: string[]; changesetPath: string | undefined};
export async function mergeUpstreamSkills(
  options: MergeUpstreamSkillsOptions,
): Promise<MergeUpstreamSkillsResult>;
```

`cwd` defaults to `process.cwd()`; returned paths are relative to it with `/` separators.

Behaviour is 5.6 steps 1 to 5, with these decisions:

- Files: `<templatesProjectPath>/source/constants.ts`, skill templates under
  `<templatesProjectPath>/templates/workspace/skills/`.
- git runs through `simpleGit({baseDir, binary: 'git', maxConcurrentProcesses: 1})`, as in
  Carson's `getRepositoryBranches.ts`; it rejects when git exits non-zero with stderr output.
  `init`, `fetch`, `revparse`, `show` and `status` use their methods; `ls-tree` and `merge-file`
  go through `raw()`. `git merge-file` exits with the conflict count but writes no stderr on
  conflicts (checked), so the call resolves; it writes yours in place, and a conflict is a
  `<<<<<<< yours` line in the result. A real merge-file error (exit 255) writes stderr and
  rejects.
- Upstream URL `https://github.com/<key>`. Both commits are fetched with `--depth 1` into a bare
  repository in `fs.promises.mkdtemp(path.join(os.tmpdir(), 'carson-skills-'))`, removed in
  `finally`. Files are read with `binaryCatFile(['blob', '<sha>:<path>'])`, which returns a
  Buffer (keeps the final newline, allows the NUL check), and listed with
  `git ls-tree -r --name-only`.
- Base: a key missing from `HEAD~1` has no base, all its skills count as newly added. Otherwise the
  base is the SHA after `/tree/` on the line of `constants.ts` at `HEAD` that contains
  `https://github.com/<key>/tree/`; no such line rejects with
  `Missing attribution comment for "<key>"`.
- Skills are matched by upstream name over both maps: "yours" is read from the `HEAD~1` mapped
  folder and written to the `HEAD` mapped folder (the old folder is removed when the name
  changed). Base text is renamed with the `HEAD~1` sources, new text with the `HEAD` sources.
- Template path: upstream `<x>/<rest>` becomes `<mapped>/<rest>.ejs`, and `SKILL.md` becomes
  `session-start.md` when `<mapped>` is `SESSION_START_SKILL_NAME`. Upstream `<rest>` must match
  `SKILL_PATH_REGEXP`.
- Template = header + body. Header, exactly:

```
---
to: <%- getSkillsDirectory(workspace) %>/<mapped>/<renamed rest>
if: <%- Boolean(workspace.config.agent) %>
strategy: overwrite
---
```

  Body = `renameSkillText(text, key, sources)`, then `<%` to `<%%` and `%>` to `%%>`. Merging uses
  bodies only; the header is put back on top.
- Conflict texts that `merge-file` does not produce (`yours` and `next` are bodies ending with
  `\n`, one is added when missing):
  - deleted upstream, yours changed:
    `` `<<<<<<< yours\n${yours}=======\n>>>>>>> upstream-new (deleted upstream)\n` ``;
  - deleted in yours, changed upstream:
    `` `<<<<<<< yours (deleted)\n=======\n${next}>>>>>>> upstream-new\n` ``;
  - new upstream file, yours already has other content:
    `` `<<<<<<< yours\n${yours}=======\n${next}>>>>>>> upstream-new\n` ``.
- Every change is computed in memory first; any error rejects before a file is written.
- The attribution comment line gets the `HEAD` commit after `/tree/` and after `/blob/`.
- Changeset, only when a template changed: `.changeset/skills-update-<git rev-parse --short HEAD>.md`

```
---
'@jakubmazanec/carson-templates': <patch or minor>
---
<one paragraph per upstream whose templates changed>
```

  A paragraph: "Skills from `<key>` updated from `<old>` to `<new>`
  (https://github.com/<key>/compare/<base sha>...<new sha>)." or, for a new upstream, "Skills from
  `<key>` imported at `<new>`.", where `<old>`/`<new>` is the `version`, else the 7-character
  commit; then "Added: ...", "Removed: ..." and "Check: ..." with template paths in backticks,
  "Check" listing changed templates not ending in `.md.ejs` plus changed
  `carson-use-skills/session-start.md.ejs` and `carson-smallest-change/SKILL.md.ejs`; empty
  sentences are left out. `patch` only when every such upstream had a `version` at both commits,
  `semver.diff(semver.coerce(old), semver.coerce(new)) === 'patch'` and an unchanged `skills` map;
  otherwise `minor`.

- [ ] **Step 1: Add simple-git to the package's dependencies**

Run: `npm install simple-git@^4.0.2 --workspace packages/carson-templates`
Expected: `simple-git` appears in `dependencies` of `packages/carson-templates/package.json`;
`package-lock.json` changes; `npm run prepare` leaves no further changes.

- [ ] **Step 2: Write the failing tests**

`tests/mergeUpstreamSkills.test.ts`, `vitest.setConfig({testTimeout: 60_000})`. `beforeEach`:

- `root = await createTempDirectory('carson-merge-')`; helper `git(cwd, ...args)` runs git with
  `-c user.name=Test -c user.email=test@example.com -c commit.gpgsign=false` (CI has no git
  identity);
- upstream repository `<root>/upstream/acme/kit` with `skills/alpha/SKILL.md` =
  `---\nname: alpha\ndescription: Alpha.\n---\nLine one.\nUse kit:beta next.\nLine three.\n`,
  `skills/alpha/scripts/run.sh` = `echo run\n`, `skills/beta/SKILL.md` = `---\nname: beta\n---\nBeta.\n`;
  commit `v1`;
- workspace repository `<root>/workspace` with
  `packages/carson-templates/source/constants.ts` = `export const SKILL_SOURCES: SkillSources = {};\n`,
  committed;
- `vitest.stubEnv` `GIT_CONFIG_COUNT=1`,
  `GIT_CONFIG_KEY_0=url.<pathToFileURL(<root>/upstream).href>/.insteadOf`,
  `GIT_CONFIG_VALUE_0=https://github.com/` (redirects the GitHub URL to the local repositories;
  checked to work with `--depth 1` fetches of non-tip commits);
- helper `setSources({version, commit, skills = {alpha: 'carson-alpha', beta: 'carson-beta'}, commentCommit = commit})`
  writes `constants.ts` with the attribution comment (`// partially based on
  https://github.com/acme/kit/tree/<commentCommit> (see
  https://github.com/acme/kit/blob/<commentCommit>/LICENSE for license)`) and the entry, then
  commits; `merge()` returns
  `mergeUpstreamSkills({cwd: workspace, templatesProjectPath: 'packages/carson-templates'})`
  (awaited in every test).

Tests (template paths below are under `packages/carson-templates/templates/workspace/skills/`):

1. `'imports a new upstream'`: `setSources({version: 'v1.0.0', commit: v1})`; `merge()`.
   `carson-alpha/SKILL.md.ejs` equals the header for `carson-alpha/SKILL.md` plus
   `---\nname: carson-alpha\ndescription: Alpha.\n---\nLine one.\nUse carson-beta next.\nLine three.\n`;
   `carson-alpha/scripts/run.sh.ejs` and `carson-beta/SKILL.md.ejs` exist; `conflicts` is `[]`;
   the changeset contains `'@jakubmazanec/carson-templates': minor` and
   ``Skills from `acme/kit` imported at `v1.0.0`.``; the comment line contains `v1`.
2. `'does nothing when run again'`: after test 1's output is committed, `merge()` returns
   `changesetPath: undefined` and `git status --porcelain` is empty.
3. `'keeps a tweak and takes the upstream change'`: import and commit; change `Line one.` to
   `Line one, tweaked.` in the template and commit; upstream commit `v2` changes `Line three.` to
   `Line three, new.`; `setSources({version: 'v1.0.1', commit: v2, commentCommit: v1})`; `merge()`.
   The body has both lines, `conflicts` is `[]`, the changeset is `patch` and contains
   `https://github.com/acme/kit/compare/<v1>...<v2>`.
4. `'reports a conflict'`: as 3, but the tweak changes `Line three.` to `Line three, mine.`.
   `conflicts` equals `['packages/carson-templates/templates/workspace/skills/carson-alpha/SKILL.md.ejs']`;
   the file still starts with the header and contains `\n<<<<<<< yours\n`,
   `\n||||||| upstream-old\n` and `\n>>>>>>> upstream-new\n`.
5. `'deletes and adds files like upstream'`: `v2` deletes `scripts/run.sh` and adds
   `scripts/new.sh`; `run.sh.ejs` is gone, `new.sh.ejs` exists, the changeset names both and lists
   them after "Check:".
6. `'keeps a tweaked file that upstream deleted'`: `run.sh.ejs` tweaked, `v2` deletes it; the file
   stays with `<<<<<<< yours` and `(deleted upstream)`; it is in `conflicts`.
7. `'fails on a missing mapped skill and writes nothing'`: `skills: {alpha: 'carson-alpha', gamma:
   'carson-gamma'}`; `merge()` rejects with `/gamma/`; `git status --porcelain` is empty.
8. `'refuses unsafe upstream content'` (`test.each`): `v2` adds `skills/alpha/.prettierrc.cjs`;
   `v2` adds a file containing a NUL byte. Each rejects, `git status --porcelain` is empty.
9. `'escapes EJS'`: upstream `SKILL.md` body contains `Use <%= value %> here.`; the template
   contains `Use <%%= value %%> here.`, and
   `renderTemplate(<absolute template path>, {workspace: createTestWorkspace({agent: 'claude-code'})})`
   returns content containing `Use <%= value %> here.`.
10. `'refuses uncommitted changes'`: an uncommitted edit to a skill template makes `merge()` reject
    with `/uncommitted/`.
11. `'deletes a skill removed from the map'`: import and commit, then `skills: {alpha:
    'carson-alpha'}` with the same commit; the `carson-beta` folder is gone, the changeset is
    `minor`.
12. `'requires the attribution comment'`: an entry without the comment line rejects with
    `/attribution/`.

- [ ] **Step 3: Run them to verify they fail**

Run: `npx vitest run tests/mergeUpstreamSkills.test.ts`
Expected: FAIL, `mergeUpstreamSkills` does not exist.

- [ ] **Step 4: Implement `mergeUpstreamSkills`**

- [ ] **Step 5: Run them to verify they pass**

Run: the same command, then
`npx turbo run typecheck lint --no-daemon --filter=@jakubmazanec/carson-templates`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add package-lock.json packages/carson-templates
git commit -m "Add mergeUpstreamSkills to carson-templates"
```

---

### Task 5: Merge script, workflow step and Renovate rule

**Files:**

- Create: `templates/workspace/.github/tools/merge-upstream-skills.ts.ejs`
- Modify: `templates/workspace/.github/workflows/update-pull-request.yaml.ejs`,
  `templates/workspace/renovate.json.ejs`
- Create: `tests/skillUpdates.test.ts`
- Regenerated in tools: `tools/scripts/merge-upstream-skills.mts`,
  `.github/workflows/update-pull-request.yaml`, `renovate.json`, `.carson/workspace.snapshot`

**Interfaces:**

- Consumes: `mergeUpstreamSkills` (Task 4), `renderTemplate`, `createTestWorkspace` (Task 2),
  `SKILL_SOURCES_FIXTURE` (Task 3).
- Produces: `tools/scripts/merge-upstream-skills.mts` in workspaces that contain carson-templates.

Template content:

- Script: header like `create-templates-changeset.ts.ejs` (`to:
  'tools/scripts/merge-upstream-skills.mts'`, the same `if:`, `strategy: overwrite`), the DO NOT
  EDIT comment, then `import {mergeUpstreamSkills} from '<%- TEMPLATE_PACKAGE_NAME %>';`, one top-level `await` call
  with `templatesProjectPath: '<relativePath of the carson-templates project>'`, and output: the
  changeset path or `No skill templates changed.`, then `Conflict: <path>` per conflict. Errors
  propagate (exit 1); conflicts exit 0 (D37).
- Workflow: the step from 5.6 between "Generate changeset" and "Update Carson", inside an EJS block
  that renders only where carson-templates is present.
- Renovate: exactly as 5.6 describes: `'custom.regex'` spread into `enabledManagers`, the Skills
  rule spread last into `packageRules`, `customManagers` in the existing conditional object with
  `managerFilePatterns` built from `relativePath`.

- [ ] **Step 1: Write the failing tests**

`tests/skillUpdates.test.ts` (workspaces from `createTestWorkspace({hasTemplatesProject})`):

- `'generates the merge script only where carson-templates is present'`: with it, one render to
  `tools/scripts/merge-upstream-skills.mts` containing
  `templatesProjectPath: 'packages/carson-templates'` and `from '@jakubmazanec/carson-templates'`;
  without it, `[]`.
- `'runs the merge between Generate changeset and Update Carson'`: in the rendered workflow,
  `indexOf('- name: Generate changeset') < indexOf('- name: Merge upstream skills') <
  indexOf('- name: Update Carson')` and it contains
  `run: npx tsx tools/scripts/merge-upstream-skills.mts`; without the project, no
  `Merge upstream skills`.
- `'tracks skill sources in Renovate only where carson-templates is present'`: with the project,
  `enabledManagers` equals `['npm', 'nodenv', 'nvm', 'github-actions', 'custom.regex']`;
  `packageRules.at(-1)` equals `{matchManagers: ['custom.regex'], groupName: 'Skills',
  minimumReleaseAge: '60 days', schedule: ['at any time']}`; `packageRules.length` is one more
  than without the project; `customManagers` equals the 5.6 block with `managerFilePatterns:
  ['/^packages/carson-templates/source/constants\\.ts$/']`. Without the project: no
  `customManagers`, four `enabledManagers`.
- `'Renovate finds every versioned skill source'`: `new RegExp(matchStrings[0], 'g')` over
  `SKILL_SOURCES_FIXTURE` yields exactly
  `[['obra/superpowers', 'v7.1.0', '522986dabe61efd8bee711a6ffe30df679cf6195'],
  ['DietrichGebert/ponytail', 'v5.4.0', '4b36f09c2754e7663f93afe1ee8b79b684e59356']]`
  (`depName`, `currentValue`, `currentDigest`); over the real `source/constants.ts` it yields one
  match per `SKILL_SOURCES` entry with a `version`, with that entry's `version` and `commit`.

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/skillUpdates.test.ts`
Expected: FAIL (no script template, no step, no Renovate entries).

- [ ] **Step 3: Implement the three templates**

- [ ] **Step 4: Run them to verify they pass**

Run: the same command. Expected: PASS.

- [ ] **Step 5: Regenerate tools and validate**

Run: `npm run prepare`, then `git status --short`.
Expected: besides the template and test files exactly `.carson/workspace.snapshot`,
`.github/workflows/update-pull-request.yaml`, `renovate.json` and `tools/scripts/merge-upstream-skills.mts`.

Run: `npx --yes --package renovate -- renovate-config-validator`
Expected: `Config validated successfully`.

Run: `npx tsx tools/scripts/merge-upstream-skills.mts`
Expected: `No skill templates changed.` and no new changes in `git status` (both commits have an
empty `SKILL_SOURCES`; this checks the generated import works).

- [ ] **Step 6: Commit**

```bash
git add packages/carson-templates .carson .github renovate.json tools
git commit -m "Generate the upstream skills merge script, workflow step and Renovate rule"
```

---

### Task 6: Instruction files, README section and decision records

**Files:**

- Create: `templates/workspace/instructions.md.ejs`,
  `templates/workspace/README.md.insert.development.ejs`,
  `templates/workspace/decisions/template.md.ejs`
- Modify: `templates/workspace/README.md.create.ejs`
- Create: `templates/projects/library/instructions.md.ejs`,
  `templates/projects/react-library/instructions.md.ejs`,
  `templates/projects/app/instructions.md.ejs`
- Create: `tests/instructionFiles.test.ts`

**Interfaces:**

- Consumes: `getInstructionsFile` (Task 2), existing `getDevelopmentBranch`.

Template content (all `strategy: overwrite` unless stated, `if: <%- Boolean(workspace.config.agent) %>`):

- `instructions.md.ejs`: `to: <%- getInstructionsFile(workspace) %>`; body `@README.md` plus a
  blank line for `claude-code` only, then the decisions paragraph from 5.3 verbatim.
- `projects/library/instructions.md.ejs`: same `to:` and `if:`; body
  `<%# TODO: package-specific instructions (iteration 2) -%>` followed by one line:
  ``Package `<%- project.name %>`. <%- project.packageJson.description ?? '' %>``.
  `react-library` and `app`: header `extends: '../library/instructions.md.ejs'` only, like
  `templates/workspace/.prettierignore.ejs` today.
- `README.md.insert.development.ejs`: `to: 'README.md'`, `strategy: [insert, development]`,
  leading blank line like `README.md.insert.ejs`; the 5.3 draft with three variations: first bullet
  `` Pull requests target `<branch>` and need a changeset: `npx changeset`. `` when
  `getDevelopmentBranch(workspace)` returns a branch, else
  `` Pull requests need a changeset: `npx changeset`. ``; `` `CLAUDE.md` `` in the third bullet is
  `getInstructionsFile(workspace)`; the last bullet only for `claude-code`.
- `README.md.create.ejs`: a `<!-- development --><!-- development -->` paragraph after the projects
  markers, before `## License`.
- `decisions/template.md.ejs`: `to: 'decisions/template.md'`; body from 5.3 verbatim.

- [ ] **Step 1: Write the failing tests**

`tests/instructionFiles.test.ts`:

- `'root instruction file'`: `claude-code` gives one render to `CLAUDE.md` whose content starts
  with ``@README.md\n\nDecisions are recorded in `decisions/` ``; `opencode` gives `AGENTS.md`
  starting with ``Decisions are recorded in `decisions/` ``; no agent gives `[]`.
- `'package instruction files'` (`test.each` over `library`, `react-library`, `app`, project
  `{name: '@acme/lib', relativePath: 'packages/lib', config: {}, packageJson: {name: '@acme/lib',
  description: 'A test library.'}}`): `claude-code` gives `CLAUDE.md` containing
  ``Package `@acme/lib`. A test library.`` and no `TODO`; `opencode` gives `AGENTS.md`; no agent
  gives `[]`.
- `'README development section'`: `claude-code` with branches `['main', 'development']` contains
  ``Pull requests target `development` ``, `` `CLAUDE.md` `` and
  `Start Claude Code at the repository root`; `opencode` with branches `[]` contains
  ``Pull requests need a changeset: `npx changeset`.`` and `` `AGENTS.md` ``, not
  `Start Claude Code`; no agent gives `[]`.
- `'new READMEs get the development markers'`: `README.md.create.ejs` content contains
  `<!-- development --><!-- development -->`.
- `'decision record template'`: with an agent, one render to `decisions/template.md` containing
  `## Consequences`; no agent gives `[]`.

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/instructionFiles.test.ts`
Expected: FAIL, templates missing.

- [ ] **Step 3: Implement the templates**

- [ ] **Step 4: Run them to verify they pass**

Run: the same command, then `npm run prepare` and `git status --short`.
Expected: PASS; no generated file in tools changes (`agent` is not set there).

- [ ] **Step 5: Commit**

```bash
git add packages/carson-templates
git commit -m "Add agent instruction files, README section and decision record template"
```

---

### Task 7: Settings, session-start hook and OpenCode plugin

**Files:**

- Create: `templates/workspace/.claude/settings.json.ejs`,
  `templates/workspace/.claude/hooks/carson-session-start.mjs.ejs`,
  `templates/workspace/.opencode/plugins/carson.js.ejs`, `templates/workspace/opencode.json.ejs`
- Create: `tests/sessionStart.test.ts`

**Interfaces:**

- Reads at run time: `<skills dir>/carson-use-skills/session-start.md` and
  `<skills dir>/carson-smallest-change/SKILL.md`, found relative to `import.meta.url`
  (`new URL('../skills/...', import.meta.url)`), front matter stripped with
  `/^---\r?\n[\s\S]*?\r?\n---\r?\n/`, then trimmed.

Template content (all `strategy: overwrite`):

- `settings.json.ejs`: `to: '.claude/settings.json'`, `if: <%- workspace.config.agent === 'claude-code' %>`,
  body `<%- JSON.stringify(settings) %>` where `settings` is the 5.5 JSON exactly.
- `carson-session-start.mjs.ejs`: `to: '.claude/hooks/carson-session-start.mjs'`, same `if:`, the
  DO NOT EDIT comment. Reads both files with `fs.readFileSync`; with `process.argv[2] ===
  'subagent'` writes `JSON.stringify({hookSpecificOutput: {hookEventName: 'SubagentStart',
  additionalContext: rules}})`, otherwise writes `` `${sessionStart}\n\n${rules}\n` ``; the whole
  body in `try` with an empty `catch`; no `process.exit`, nothing touches stdin.
- `carson.js.ejs`: `to: '.opencode/plugins/carson.js'`, `if: <%- workspace.config.agent === 'opencode' %>`,
  the DO NOT EDIT comment, `export default {id: 'carson', async setup(ctx) {...}}`:
  - sets `process.env.SUPERPOWERS_DISABLE_TELEMETRY = '1'`;
  - reads both files once; on a read error returns without registering anything;
  - `mainText` = `` `${sessionStart}\n\n${TOOL_NAMES}` ``, where `TOOL_NAMES` is this text:

    ```md
    **Tool names in OpenCode.** The skills name Claude Code tools; use these instead:

    - `Agent` or `Task` (subagent): `subagent` with `agent: "general"`; it runs in the background
      and its result wakes you.
    - `Bash`: `shell`.
    - `Edit`: `edit`; `Write`: `write` (`patch` only on GPT models).
    - `Read`: `read`; `Grep`: `grep`; `Glob`: `glob`.
    - `WebFetch`: `webfetch`; `WebSearch`: `websearch`.
    - `Skill`: `skill` (takes `id`).
    - `TodoWrite`: `todowrite`, only with `experimental.todo`; otherwise track the plan in a
      Markdown file.
    ```

  - one async `inject(event)`: returns unless `Array.isArray(event?.system)`; pushes
    `{type: 'text', text: mainText}` when the session is a main session, then always
    `{type: 'text', text: rules}`; catches every error;
  - main session: `(await ctx.session.get({sessionID: event.sessionID}))?.parentID === undefined`,
    cached per session id in a `Map` created in `setup`; a failed lookup counts as main and is not
    cached;
  - `await ctx.session.hook(name, inject)` for `context`, `compaction` and `generate`, each in its
    own `try`.
- `opencode.json.ejs`: `to: 'opencode.json'`, the OpenCode `if:`, body
  `<%- JSON.stringify({$schema: 'https://opencode.ai/config.json', instructions: ['README.md'], plugins: ['-superpowers', '-ponytail']}) %>`.

- [ ] **Step 1: Write the failing tests**

`tests/sessionStart.test.ts`. Helper `setUpSkills(root, agentDirectory)` writes
`<agentDirectory>/skills/carson-use-skills/session-start.md` =
`---\nname: carson-use-skills\n---\nUSE SKILLS\n` and
`<agentDirectory>/skills/carson-smallest-change/SKILL.md` =
`---\nname: carson-smallest-change\ndescription: Rules.\n---\nRULES\n`. Temporary folders come from
`createTempDirectory('carson hook ')` (with a space).

- `'Claude Code settings'`: `claude-code` content parsed as JSON equals the 5.5 object; `opencode`
  and no agent give `[]`.
- `'OpenCode config'`: `opencode` parses to
  `{$schema: 'https://opencode.ai/config.json', instructions: ['README.md'], plugins: ['-superpowers', '-ponytail']}`;
  `claude-code` and no agent give `[]`.
- `'hook prints both texts in the main session'`: write the rendered hook to
  `.claude/hooks/carson-session-start.mjs`; `execa('node', [hookPath], {cwd: os.tmpdir()})` gives
  stdout `USE SKILLS\n\nRULES` and exit code 0.
- `'hook gives subagents only the rules'`: with argument `subagent`, `JSON.parse(stdout)` equals
  `{hookSpecificOutput: {hookEventName: 'SubagentStart', additionalContext: 'RULES'}}`.
- `'hook prints nothing when a file is missing'`: after deleting `session-start.md`, both modes
  give stdout `''` and exit code 0.
- `'hook never reads stdin'`: the rendered content does not contain `stdin`.
- Plugin tests (rendered to `.opencode/plugins/carson.js`, plus `package.json`
  `{"type": "module"}` in the temporary root, imported with `pathToFileURL`; fake
  `ctx = {session: {hook: async (name, callback) => { hooks[name] = callback; }, get: vitest.fn(async ({sessionID}) => sessionID === 'child' ? {id: 'child', parentID: 'main'} : {id: sessionID})}}`):
  - `'adds session start, tool names and rules in main sessions'`: hooks registered for
    `context`, `compaction` and `generate`; `{sessionID: 'main', system: []}` ends with two parts,
    the first containing `USE SKILLS` and `` `subagent` with `agent: "general"` ``, the second
    `RULES`; a second event for `main` does not call `get` again;
  - `'adds only the rules in subagent sessions'`: `{sessionID: 'child', system: []}` ends with one
    part, `RULES`;
  - `'treats a failed session lookup as a main session'`: `get` rejects; two parts;
  - `'sets SUPERPOWERS_DISABLE_TELEMETRY'`: after `setup`, the variable is `'1'` (restore with
    `vitest.unstubAllEnvs`);
  - `'stays silent when a file is missing'`: `setup` resolves, and no registered hook adds parts;
  - `'ignores events without a system array'`: `hooks.generate({sessionID: 'main'})` resolves.

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/sessionStart.test.ts`
Expected: FAIL, templates missing.

- [ ] **Step 3: Implement the four templates**

- [ ] **Step 4: Run them to verify they pass**

Run: the same command, then `npm run prepare` and `git status --short`.
Expected: PASS; no generated file in tools changes.

- [ ] **Step 5: Commit**

```bash
git add packages/carson-templates
git commit -m "Add agent settings, session-start hook and OpenCode plugin templates"
```

---

### Task 8: `.gitignore`, `.gitattributes` and `.prettierignore`

**Files:**

- Modify: `templates/workspace/.gitignore.ejs`, `templates/workspace/.prettierignore.ejs`
- Create: `templates/workspace/.gitattributes.ejs`, `tests/ignoreFiles.test.ts`

**Interfaces:**

- Consumes: `getSkillsDirectory`, `SKILL_SOURCES`, `FORMAT_IGNORE_PATTERNS`.

Template content:

- `.gitignore.ejs`: at the end, when `agent` is set, a `# AI agents` section with `.worktrees/`,
  `.superpowers/`, `docs/replan/`, and for `claude-code` also `.claude/worktrees/`,
  `**/.claude/settings.local.json` and `CLAUDE.local.md` (5.8). Without `agent` the output is
  unchanged.
- `.gitattributes.ejs`: `to: '.gitattributes'`, `if: <%- Boolean(workspace.config.agent) %>`,
  `strategy: overwrite`, the `#` DO NOT EDIT comment, then `* text=auto eol=lf`.
- `.prettierignore.ejs` (workspace): its own content instead of `extends`: the comment block of
  `projects/library/.prettierignore.ejs`, then
  `[...FORMAT_IGNORE_PATTERNS, ...skillFolders].sort().join('\n')`. With `agent` set it first calls
  `getSkillsDirectory(workspace)` (this call validates the value even when `SKILL_SOURCES` is empty)
  and `skillFolders` lists `<skills directory>/<mapped name>/` for every mapped name in every
  `SKILL_SOURCES` entry; without `agent`, `skillFolders` is empty.

- [ ] **Step 1: Write the failing tests**

`tests/ignoreFiles.test.ts` (`lines` = non-empty lines not starting with `#`):

- `'gitignore without an agent is unchanged'`: content does not contain `AI agents`, and its
  trimmed end is `packages/**/build`.
- `'gitignore for Claude Code'`: contains each of the six entries.
- `'gitignore for OpenCode'`: contains `.worktrees/`, `.superpowers/` and `docs/replan/`, not
  `.claude/worktrees/` or `CLAUDE.local.md`.
- `'gitattributes'`: with an agent, content contains `* text=auto eol=lf`; no agent gives `[]`.
- `'prettierignore without an agent is unchanged'`: `lines` equals `FORMAT_IGNORE_PATTERNS`.
- `'prettierignore lists fetched skill folders'` (`test.each` over `claude-code` with
  `.claude/skills/carson-alpha/` and `opencode` with `.opencode/skills/carson-alpha/`, passing
  `SKILL_SOURCES: {'acme/kit': {commit: 'a'.repeat(40), skills: {alpha: 'carson-alpha'}}}`):
  `lines` equals `[...FORMAT_IGNORE_PATTERNS, folder].sort()`.
- `'an unknown agent fails even without skill sources'`: `agent: 'claude'` with
  `SKILL_SOURCES: {}` makes `renderTemplate` reject with `use "claude-code" or "opencode"`.

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/ignoreFiles.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement the three templates**

- [ ] **Step 4: Run them to verify they pass**

Run: the same command, then `npm run prepare` and `git status --short`.
Expected: PASS; tools' `.gitignore` and `.prettierignore` unchanged.

- [ ] **Step 5: Commit**

```bash
git add packages/carson-templates
git commit -m "Add agent entries to generated ignore files and .gitattributes"
```

---

### Task 9: Jakub's two skills and the skills test

**Files:**

- Create: `templates/workspace/skills/carson-update-template-dependencies/SKILL.md.ejs`,
  `templates/workspace/skills/carson-resolve-skill-conflicts/SKILL.md.ejs`
- Create: `tests/skills.test.ts`

**Interfaces:**

- Consumes: `getSkillsDirectory`, `SKILL_SOURCES`, `renameSkillText` (Task 3), `renderTemplate`,
  `createTestWorkspace`.

Header of both skills:

```
---
to: <%- getSkillsDirectory(workspace) %>/<name>/SKILL.md
if: <%- Boolean(workspace.config.agent && workspace.projects.some((project) => project.name === TEMPLATE_PACKAGE_NAME)) %>
strategy: overwrite
---
```

- `carson-update-template-dependencies`: body is
  `D:/projects/tools/.claude/skills/update-carson-template-dependencies/SKILL.md` verbatim (it is
  untracked, so a worktree does not have it; read it from that absolute path) with
  `name: carson-update-template-dependencies`.
- `carson-resolve-skill-conflicts`: front matter `name: carson-resolve-skill-conflicts`,
  `description: Use when a skills-update pull request leaves conflict markers in the carson-templates skill templates or the skills test fails on them.`
  The body covers every point of the 5.6 list as steps, with these commands:
  `git grep -n "^<<<<<<< yours" -- packages/carson-templates/templates/workspace/skills`,
  `git log -p -- <template>`, `npm ci`, `npx carson update workspace`,
  `cd packages/carson-templates && npx vitest run tests/skills.test.ts`. No line of it may start
  with the conflict marker, and it must not contain `superpowers:` or `ponytail:` followed by a
  skill name, a `/` self-reference or a `../` path to an upstream skill name (the skills test reads
  this file too).

- [ ] **Step 1: Write the failing tests**

`tests/skills.test.ts`, over every `templates/workspace/skills/**/*.ejs` (fast-glob); "fetched"
templates are those whose folder is a mapped name in `SKILL_SOURCES`; "upstream names" are all
`skills` keys; "prefixes" are the repository parts of all keys; `body` is the text after the header:

1. `'has no conflict markers'`: no file matches `/^<{7} yours/m`.
2. `'has no upstream skill names left'`: in fetched bodies no
   `(?<![\w-])(<prefixes>):[a-z]` except `superpowers:skill-name` in
   `carson-use-skills/references/hermes-tools.md.ejs`, no `(?<![\w./-])/(<upstream names>)(?![\w-])`
   and no `\.\./(<upstream names>)(?![\w-])`.
3. `'keeps docs/replan in the replan skills'`: every mapped name of `kojott/claude-replan` has a
   `SKILL.md.ejs` containing `docs/replan/`.
4. `'renders for both agents and only with an agent'`: the template list is not empty; for each
   template, `claude-code` (with the templates project) gives one render whose `to` starts with
   `.claude/skills/<folder>/`, `opencode` one starting with `.opencode/skills/<folder>/`, no agent
   `[]`.
5. `'leaves nothing for the rename transform'`: every fetched body equals
   `renameSkillText(body, <its key>, SKILL_SOURCES)`.
6. `'keeps the session-start text under 9,000 characters'`: the bodies of
   `carson-use-skills/session-start.md.ejs` and `carson-smallest-change/SKILL.md.ejs` that exist,
   front matter stripped and trimmed, joined with `\n\n`, are at most 9,000 characters.

Until the import (Task 12), `SKILL_SOURCES` is empty: tests 1 and 4 check the two own skills, the
others have nothing to check.

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/skills.test.ts`
Expected: FAIL in test 4, the template list is empty.

- [ ] **Step 3: Write the two skill templates**

- [ ] **Step 4: Run them to verify they pass**

Run: `npx vitest run tests/skills.test.ts`, then
`npx turbo run test --no-daemon --filter=@jakubmazanec/carson` (its `readCarsonTemplate` test reads
every real workspace template, including these), then `npm run prepare` and `git status --short`.
Expected: PASS; no generated file in tools changes (`agent` is not set).

- [ ] **Step 5: Commit**

```bash
git add packages/carson-templates
git commit -m "Add the carson-update-template-dependencies and carson-resolve-skill-conflicts skills"
```

---

### Task 10: Smoke test, documentation and pull request 1

**Files:**

- Modify: `packages/carson-templates/tests/smoke-tests.test.ts`, `packages/carson-templates/README.md`
- Create: `.changeset/<random>.md`

- [ ] **Step 1: Smoke test renders the OpenCode files**

After the `runCreateWorkspace` block and before `Workspace.read(workspacePath)`, add `agent:
'opencode'` to `<workspacePath>/.carson/workspace.json` (read it with `fs.readJson`, write it back
with `fs.writeJson`). Do not run this test; CI does.

- [ ] **Step 2: Document `agent` in the README "Usage" section**

Replace the "under development" line with: how a workspace uses the templates (one sentence and the
`.carson/workspace.json` example from 5.1), then an "AI agents" part: the two values and what each
generates (5.2 table in short), that sessions start at the repository root, that personal settings
go to `.claude/settings.local.json` (`"disableAllHooks": true` turns the repository's hooks off, a
plugin set to `true` there turns it back on), that removing the key deletes the generated files
(empty folders and README markers stay), and that workspaces containing carson-templates also get
the merge script, its workflow step and the Renovate rule.

- [ ] **Step 3: Changeset**

`npx changeset add --empty`; front matter `'@jakubmazanec/carson-templates': minor`; text: "New
workspace setting `agent` (`"claude-code"` or `"opencode"`) generates instruction files, the
`carson-*` skills, session-start text and settings for AI coding agents. Workspaces containing this
package also get `tools/scripts/merge-upstream-skills.mts`, a workflow step and a Renovate rule
that keep skills derived from upstream projects updated."

- [ ] **Step 4: Run the allowed checks**

Run:
`npx turbo run test --no-daemon --filter=@jakubmazanec/carson`,
`npx turbo run typecheck lint --no-daemon --filter=@jakubmazanec/carson-templates`,
in `packages/carson-templates`: `npx vitest run --exclude "**/smoke-tests.test.ts"`,
then `npm run prepare` and `git status --porcelain`.
Expected: all PASS; after committing Steps 1 to 3, `git status --porcelain` is empty.

- [ ] **Step 5: Commit**

```bash
git add packages/carson-templates .changeset
git commit -m "Document the agent setting and render OpenCode files in the smoke test"
```

- [ ] **Step 6: Push and open pull request 1 (ask Jakub first)**

`git push -u origin agents-support`, then `gh pr create --base development --title "Add AI agent
support to Carson templates"` with a body that summarizes the change and lists the plan decisions
from Global Constraints. Watch `gh pr checks --watch`: CI (including the smoke test) must pass.
Do not merge before Task 11 is done.

---

### Task 11: Rehearsal and simulated Renovate update (branches never merged)

First move the untracked root `CLAUDE.md` and `.claude/` outside the repository, otherwise Step 2
overwrites the first and Step 3 commits both to a scratch branch. Step 4 moves them back.

- [ ] **Step 1: Dry run of the real import**

Run: `git switch -c agents-rehearsal agents-support`, `npx turbo run build --no-daemon`.
Check the pinned commits:
`git ls-remote https://github.com/obra/superpowers "refs/tags/v7.1.0*"` and
`git ls-remote https://github.com/DietrichGebert/ponytail "refs/tags/v5.4.0*"` (for an annotated
tag the `^{}` line is the commit); they must match 5.6. Add the three `SKILL_SOURCES` entries from
5.6, then run `npx tsx tools/scripts/merge-upstream-skills.mts` and
`npx vitest run tests/skills.test.ts` (in `packages/carson-templates`).
Expected: no conflicts, 17 fetched skill folders, skills test PASS. Commit the result, so that the
next `git switch` starts clean. A failure is fixed on `agents-support` (with a test), pushed, and
this step repeated from a fresh `git switch -C agents-rehearsal agents-support`.

- [ ] **Step 2: Rehearse a conflicting update**

Start again with `git switch -C agents-rehearsal agents-support`, then:

1. R1: `SKILL_SOURCES` with only `obra/superpowers` at `v7.0.2` (its commit from `git ls-remote`,
   the 12 skills, the comment with that commit). Run the script, commit both.
2. R2: `"agent": "claude-code"` in `.carson/workspace.json`, README markers, `npm run prepare`,
   commit (the generated skills, including `carson-update-upstream-skills`, now exist).
3. R3: find a template line that v7.1.0 changes
   (`git clone --filter=blob:none https://github.com/obra/superpowers <scratchpad>/superpowers`,
   then `git -C <scratchpad>/superpowers diff v7.0.2 v7.1.0 -- skills/`), change that line in its
   template plus one unrelated line in another template, `npm run prepare`, commit.
4. R4: change only `version` and `commit` to v7.1.0. Commit.
5. `npx vitest run tests/skills.test.ts`. Expected: FAIL in `has merged every skill source`, naming
   `obra/superpowers`.
6. Follow `.claude/skills/carson-update-upstream-skills/SKILL.md` as written, with one extra run of
   the skills test before its step 4. Expected: exactly one conflict, the unrelated tweak kept, the
   extra run FAILS on the conflict marker, the run in its step 6 passes; after its commit, `npm ci`
   leaves `git status --porcelain` empty.

- [ ] **Step 3: Simulate a Renovate update**

`git switch -c agents-simulation <R2 commit>`; commit the v7.1.0 bump alone; then run the
workflow's commands in order: `npm ci`,
`npx tsx tools/scripts/create-dependencies-changeset.mts`, `npm install`,
`git add . --all`, `git commit -m "Update"`. Expected: no step fails, `.changeset/` holds an empty
dependencies changeset, the skills test FAILS in `has merged every skill source`.
Then follow `.claude/skills/carson-update-upstream-skills/SKILL.md` as written, `npm ci` and
`git status --porcelain`. Expected: no conflicts, `.changeset/` also holds the skills-update
changeset, `git status --porcelain` is empty,
`npx turbo run test --no-daemon --filter="!@jakubmazanec/carson-templates"` and
`npx vitest run --exclude "**/smoke-tests.test.ts"` (in `packages/carson-templates`) pass.

- [ ] **Step 4: Wrap up**

Bugs found here are fixed on `agents-support` with a test and pushed; then the affected step runs
again. Afterwards switch back to `agents-support`, move `CLAUDE.md` and `.claude/` back, ask Jakub
before deleting `agents-rehearsal` and `agents-simulation`, and tell him pull request 1 is ready to
merge.

---

### Task 12: First import and switch-on in tools (pull request 2)

- [ ] **Step 1: Branch**

After pull request 1 is merged: `git fetch origin`,
`git switch -c agents-import origin/development`, `npm ci`, `npx turbo run build --no-daemon`.

- [ ] **Step 2: The skill sources**

Replace `export const SKILL_SOURCES: SkillSources = {};` with the 5.6 literal (comments included,
keeping `: SkillSources`). Run (in `packages/carson-templates`):
`npx vitest run tests/parseSkillSources.test.ts tests/skillUpdates.test.ts`. Expected: PASS.

- [ ] **Step 3: Commit A, the import**

Run: `npx tsx tools/scripts/merge-upstream-skills.mts`, then `npx vitest run tests/skills.test.ts`.
Expected: no conflicts, a `minor` `.changeset/skills-update-<hash>.md` naming the three upstreams,
skills test PASS.

```bash
git add packages/carson-templates .changeset
git commit -m "Import upstream skills"
```

- [ ] **Step 4: Move the hand-written files aside (ask Jakub first)**

Move `D:/projects/tools/CLAUDE.md` to `D:/projects/tools-CLAUDE.md` (outside the repository: the
update overwrites it, git cannot restore it, and 5.3 keeps some of its facts for iteration 2).
Delete the untracked `D:/projects/tools/.claude/skills/update-carson-template-dependencies/` (the
generated `carson-update-template-dependencies` replaces it).

- [ ] **Step 5: Commit B, the switch-on**

Add `"agent": "claude-code"` to `.carson/workspace.json`; add a
`<!-- development --><!-- development -->` paragraph to `README.md` between the projects block and
`## License`; run `npm run prepare`.
Expected `git status --short`: `CLAUDE.md`, one `CLAUDE.md` in each of the 12 packages,
`README.md`, `decisions/template.md`, `.claude/settings.json`,
`.claude/hooks/carson-session-start.mjs`, 19 folders under `.claude/skills/`, `.gitignore`,
`.gitattributes`, `.prettierignore` and the Carson snapshots.

Check that fetched skills are byte-identical to their templates apart from the header:

```bash
node --input-type=module -e "
import fs from 'node:fs'; import path from 'node:path';
let root = 'packages/carson-templates/templates/workspace/skills';
let folders = fs.readFileSync('.prettierignore', 'utf8').split('\n').filter((line) => line.startsWith('.claude/skills/'));
let different = [];
for (let folder of folders) {
  let name = folder.split('/')[2];
  for (let file of fs.readdirSync(path.join(root, name), {recursive: true})) {
    let template = path.join(root, name, file);
    if (!fs.statSync(template).isFile()) continue;
    let body = fs.readFileSync(template, 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '').replaceAll('<%%', '<%').replaceAll('%%>', '%>');
    let generated = path.join('.claude/skills', name, file.replace(/\.ejs$/, ''));
    if (fs.readFileSync(generated, 'utf8') !== body) different.push(generated);
  }
}
console.log(different.length ? different : 'all equal');"
```

Expected: `all equal`. Then `git add --renormalize .` and `git status --short`: nothing new.

```bash
git add -A
git commit -m "Enable Claude Code support in tools"
```

- [ ] **Step 6: Clean-tree and removal checks**

Run: `npm ci`, then `git status --porcelain`. Expected: empty.
Remove `agent` from `.carson/workspace.json`, run `npx carson update workspace`, check that
`git status` shows only deletions of the generated agent files, an emptied README section and the
agent lines gone from `.gitignore` and `.prettierignore`. Restore with `git checkout -- .`, run
`npx carson update workspace` again, expect `git status --porcelain` empty.

- [ ] **Step 7: Session checks with Claude Code (from the tools root)**

Run: `claude -p "Without using tools, quote the first sentence of each block of text a SessionStart hook added to your context, then list the names of all skills you can invoke."`
Expected: the `carson-use-skills` text and the `carson-smallest-change` rules; 18 `carson-*`
skills, no `carson-use-skills`, no `superpowers:*`, `ponytail:*` or `replan:*` skills.

Run: `claude -p "Use the Agent tool once: ask a general-purpose subagent to quote, without using tools, the first sentence of each block of text added to its context when it started. Report its answer verbatim."`
Expected: only the ponytail rules.

- [ ] **Step 8: Push and open pull request 2 (ask Jakub first)**

Push, `gh pr create --base development --title "Import upstream skills and enable Claude Code support"`.
The body lists the checks only Jakub can do (section 8): a fresh clone with an empty
`CLAUDE_CONFIG_DIR` (trust prompt, hooks run, no warnings for uninstalled `enabledPlugins` ids,
skills listed); a session started in a package folder; the visual companion shows its logo as text
and makes no request to primeradiant.com; whether `SubagentStart` fires for forks; OpenCode 2.6.x
in a scratch clone with `"agent": "opencode"` (same checks, `-superpowers` disables his global
plugin); the Sprite `forge` (Node 26.13 or later, `node` on PATH outside login shells, `npm ci` and
`npm test` within 8 GB, Claude login). CI must pass. After Jakub merges, check that the Dependency
Dashboard issue lists both skill sources and still lists npm updates.

---

### Task 13: Tweak pull requests (one each)

Each tweak: `git switch -c skills-tweak-<topic> origin/development`, `npm ci`,
`npx turbo run build --no-daemon`; edit only templates under
`packages/carson-templates/templates/workspace/skills/`; `npm run prepare`;
`npx vitest run tests/skills.test.ts` (PASS); a `patch` changeset for carson-templates naming the
skill and the change; one commit whose message states the reason (`carson-update-upstream-skills`
reads it from `git log -p`); push and pull request after asking Jakub; CI must pass.

- [ ] **Tweak 1, plain-word names:** find them with
  `git grep -nE "\b(brainstorming|writing-plans|subagent-driven-development|executing-plans|finishing-a-development-branch|using-git-worktrees|requesting-code-review|test-driven-development|systematic-debugging|verification-before-completion|writing-skills|using-superpowers|ponytail|ponytail-review|ponytail-audit|replan|recheck)\b|Superpowers" -- packages/carson-templates/templates/workspace/skills`.
  Replace mentions of skills by their `carson-*` names and the "Superpowers" brand by neutral
  wording; keep ordinary words, `docs/superpowers/`, `.superpowers/` and `docs/replan/`.
- [ ] **Tweak 2, ponytail levels:** in `carson-smallest-change`, remove the Levels section, the
  `/carson-smallest-change lite|full|ultra` text, "Levels: ..." in `description`, the
  `argument-hint` front matter and "stop ponytail"/"normal mode".
- [ ] **Tweak 3, reference paths:** in `carson-use-skills/session-start.md.ejs` "Platform
  Adaptation", write each reference as
  `<%- getSkillsDirectory(workspace) %>/carson-use-skills/references/<file>`. Check the generated
  `.claude/skills/carson-use-skills/session-start.md` shows `.claude/skills/carson-use-skills/references/`.
- [ ] **Tweak 4, plan review:** `carson-plan`'s handoff offers `/carson-plan-review` before
  implementation.
- [ ] **Tweak 5, worktree setup:** `carson-worktree` uses `npm ci` instead of `npm install` and
  `npx turbo run test --no-daemon --filter=<name>` instead of a full `npm test` baseline.
- [ ] **Tweak 6, two reviewers (5.7):** in `carson-review`, `carson-implement`'s
  `references/final-review.md` and `carson-implement-without-subagents`' final review, dispatch two
  reviewers at the same time: the `code-reviewer.md` reviewer as a `general-purpose` subagent and
  one following `carson-quality-review`, given the branch range explicitly; merge both lists,
  mapping Must/Should/Nice to Critical/Important/Minor. The no-subagent branch keeps one review;
  per-task reviews in `carson-implement` stay single.

Keeping `docs/superpowers/` and `.superpowers/` (5.6) needs no pull request.

---

### Task 14: Release and apps

- [ ] **Step 1: Release**

Jakub dispatches the merge of `development` into `main`. Afterwards check
`npm view @jakubmazanec/carson-templates version` and `npm view @jakubmazanec/carson version`
show the new minor versions.

- [ ] **Step 2: apps pull request (ask Jakub first)**

Use a separate worktree so his `groovebox-brainstorm` checkout stays untouched:
`git -C D:/projects/apps fetch origin`,
`git -C D:/projects/apps worktree add D:/projects/apps-agents -b agents-support origin/development`.
Wait until Jakub has merged Renovate's Carson update there, then pull it. In
`D:/projects/apps-agents`: `npm ci`; add `"agent": "claude-code"` to `.carson/workspace.json`; add
the `<!-- development -->` markers to `README.md` before its License section; `npm install`;
`git add --renormalize .`. If `packages/groovebox-core/crates/groovebox-core/font/monogram.fnt`
(the one CRLF file in apps) shows as changed, stop and ask Jakub. Add an empty changeset
(`npx changeset add --empty`; the change publishes nothing). Run `npm ci` and expect
`git status --porcelain` empty after committing. Push and open the pull request against
`development`.
