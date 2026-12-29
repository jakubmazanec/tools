# Carson templates: AI agent support (running notes)

Brainstorm notes. Nothing here is a design yet; it records what Jakub has decided, what is still
open and the facts found along the way.

## Goal

Clone a repo on any machine (new computer, VM, cloud service), install the agent tool and run the
usual workflows with no additional setup. The repo carries what is needed, Carson keeps it in sync
across workspaces. "The Carson Way."

## Decisions

1. Agent tools to support: Claude Code and OpenCode.
2. Parts can be turned on and off in `.carson/workspace.json`.
3. Work is done in phases; the first version has a small scope.
4. Support for a specific agent tool is an option in `.carson/workspace.json`. A Claude Code option
   is wanted: simplest way for users to get only the files they need, with no symlinks. Can be
   revisited later.
5. Generated files are stable (not edited by hand or by agents). Lessons go into separate Markdown
   files.
6. Repo-specific content (e.g. Carson gotchas) is chosen by detecting packages in the workspace,
   the pattern the templates already use.
7. Skills in a repo have their own names, so users can tell them apart from their own plugins and
   skills.
8. YAGNI. Don't decide things before they need deciding.
9. First version must have instruction files: AGENTS.md, or CLAUDE.md when the Claude Code option in
   `.carson/workspace.json` is on (decision 4). Never both. Claude Code needs things done its own
   way; it is a special setup.
10. First version: support for the workflow design, then plan, then implementation. A suggestion,
    not strict enforcement. Optional while it is being tested; Jakub will make himself use it and
    tweak the skills.
11. Custom skills are built deterministically from a source (e.g. copy a superpowers skill and
    rename it), with attribution in the source code the way the codebase already does it. Reason:
    updating them by hand would be hard.
12. Attribution never goes into the generated skill files.
13. Instruction files are as minimal as possible, not long documents. They can hold information
    directly; pointing to code or to places that explain things themselves is allowed, not
    required. The current hand-written CLAUDE.md in tools is not a model.
14. The agent setting in `.carson/workspace.json` is a simple string.
15. Instruction files carry no "generated, do not edit" header (README.md has none; it would waste
    tokens in context).
16. First version includes the `update-carson-template-dependencies` skill (needed to handle
    Renovate pull requests), generated where carson-templates is in the workspace.
17. First version includes instruction files inside packages.
18. First version includes skills: a subset of superpowers, and ponytail.
19. First version includes text added at every session start, like the superpowers plugin does.
20. First version includes the personal setup (plugins, settings) and further automation.
21. Worktrees must be supported (e.g. `.gitignore` entries).
22. Use ponytail: no options, config or structure nobody asked for.
23. Information humans also need goes into README.md, not into instruction files.
24. Fly.io Sprites v2 is to be researched for integration.
25. Derived skills must stay updatable from upstream (superpowers, ponytail) without redoing
    tweaks by hand. Rejected ways to build them: patch-package or anything in `node_modules`;
    patch files of any kind; hand-copied templates updated manually; a runtime npm dependency.
26. Direction for derived skills: option C (git does the merging, edits are commits), not A.
    Merge conflicts will be resolved by an AI agent through a skill. Needs a deeper design.
27. One agent skills repo (not one fork per upstream). No git subtree.
28. Everything is handled by the carson-templates package: anyone using Carson and these
    templates should be able to use the same setup with little effort (secrets etc.).
29. Upstream versions and the skill list live in carson-templates source, like
    `DEPENDENCY_VERSIONS` in `source/constants.ts` (e.g. `SKILL_SOURCES`). No `upstreams.json`.
30. The vendor-branch design (2026-12-18) is in the right direction but too complex; simplify.
31. No agent skills run in CI (with superpowers 7 it proved good to wait for reviews). Renovate
    stays the starting point of an upstream update.
32. CI runs the plain git merge (no AI) on Renovate's pull request; conflicts are resolved locally
    with an AI skill (option A of 2026-12-19).
33. No upstream LICENSE files in carson-templates; attribution only as the source-code comment.
34. Skill upstream updates wait 2 months (Renovate `minimumReleaseAge` for them only), but Jakub
    must be able to create the pull request immediately when he wants.
35. `npm run merge-upstream` is too specific; other flows (e.g. Carson-managed dependency updates)
    have no such script. Analyse how the merge is started.
36. Focused skills, less room for mistakes: resolving skill merge conflicts is a separate skill,
    not part of `update-carson-template-dependencies`.
38. Superpowers skills for a start: the 12 reached from brainstorming (brainstorming,
    writing-plans, executing-plans, subagent-driven-development, using-git-worktrees,
    finishing-a-development-branch, requesting-code-review, systematic-debugging,
    test-driven-development, verification-before-completion, writing-skills, using-superpowers).
    Ponytail: recommendations from actual usage requested.
39. Ponytail skills: `ponytail` (rules added at every session start and to subagents, like
    `using-superpowers` for the brainstorm workflow), `ponytail-review` (a second reviewer next to
    superpowers' reviewer at the end-of-branch review only, through a tweak in
    `requesting-code-review`), `ponytail-audit` (on demand, whole repo). Left out: level switching,
    task board, ponytail-debt, -gain, -help, -task-to-pr.
40. Every repo skill gets the `carson-` prefix.
41. Names: brainstorming -> carson-design; writing-plans -> carson-plan;
    subagent-driven-development -> carson-implement (preferred flow); executing-plans ->
    carson-implement-without-subagents; finishing-a-development-branch -> carson-finish-branch;
    using-git-worktrees -> carson-worktree; requesting-code-review -> carson-review;
    test-driven-development -> carson-develop; systematic-debugging -> carson-debug;
    verification-before-completion -> carson-verify; writing-skills -> carson-write-skill;
    using-superpowers -> carson-use-skills; ponytail -> carson-smallest-change; ponytail-review ->
    carson-quality-review; ponytail-audit -> carson-audit; update-carson-template-dependencies ->
    carson-update-template-dependencies; new conflict skill -> carson-resolve-skill-conflicts.
42. carson-use-skills (from using-superpowers) is session-start text only, not a listed skill.
43. OpenCode 2 only (Jakub will switch); no OpenCode 1 support. The generated plugin uses the
    version 2 API (`{id, setup}`, `ctx.session.hook("context")`), `opencode.json` uses version 2
    keys, the tool-name table is the version 2 one.
45. Instead of a single LESSONS.md: a `decisions/` folder like React Router's
    (https://github.com/remix-run/react-router/tree/main/decisions: `NNNN-slug.md` records plus
    `template.md` with Title, Date, Status (proposed | rejected | accepted | deprecated |
    superseded by NNNN), Context, Decision, Consequences; root folder only there).
46. No extra ceremony around decision records (no proposed -> accepted step by Jakub); the first AI
    support stays small in scope.
47. One root `decisions/` folder per workspace (like React Router), no per-package folders.
49. Worktrees: the generated `.gitignore` gets an agents section when `agent` is set (`.worktrees/`,
    `.superpowers/`; for claude-code also `.claude/worktrees/` and `.claude/settings.local.json`);
    `.claude/settings.json` gets `"worktree": {"baseRef": "head"}`; README Development section says
    to run `npm ci` in a new worktree.
50. Personal setup in iteration 1: only `attribution` (empty commit and PR text) in the repo
    settings. No plugins, no personal preferences (model, effort, auto-compact, permission mode)
    in the repo; MCP servers (playwright, context7) possibly in iteration 2. Global personal rules
    stay personal.
51. "Further automation" moves to iteration 2.
53. The generated settings switch off personal superpowers and ponytail plugins in the repo, so
    their text and skills don't load next to the carson-* ones (with both, Claude Code loads both
    hook texts in parallel and lists both skill sets; nothing decides between them). Claude Code:
    `.claude/settings.json` `enabledPlugins` with `superpowers@superpowers-marketplace`,
    `superpowers@claude-plugins-official` and `ponytail@ponytail` set to `false` (project beats
    user per plugin id; `.claude/settings.local.json` can turn one back on). OpenCode 2:
    `opencode.json` `"plugins": ["-superpowers", "-ponytail"]` (whether the ID is the plugin `id`
    or the package name is not documented; test). Widens D50; replaces the personal step.
54. claude-replan skills included: `replan` (plan review before implementation) and `recheck` as
    an on-demand skill (like carson-audit), not wired into carson-implement's review. Open from
    2026-12-20: Commons Clause, commit-pinned updates, `docs/replan/` in `.gitignore`.
55. Names: replan -> carson-plan-review; recheck -> carson-implementation-review. The rename step
    also rewrites their self-references `/replan` and `/recheck`.
56. claude-replan's MIT plus Commons Clause license is acceptable; the attribution comment names
    the Commons Clause. Jakub: "I want my code be AGPL, LGPL anyway."
57. claude-replan is pinned to a commit (`4b25be2591730a3347a22ef1f3910c1561be4c72`, 2026-05-29)
    and not tracked by Renovate: no updates for it is fine. Its skills live in `plugin/skills/`,
    so its `SKILL_SOURCES` entry names that path.
58. `docs/replan/` goes into the generated `.gitignore` when `agent` is set; replan's own behaviour
    stays unchanged in iteration 1; moving its lessons into `decisions/` is iteration 2.
52. Sprites: nothing generated in iteration 1. No Node version file (`.tool-versions`, `.nvmrc`,
    `devEngines` all rejected); Node on the Sprite is personal setup. Test the generated hooks,
    `npm ci`/`npm test` and Claude login on `forge` during implementation.
48. Iteration 1 is about structure. Package instruction files get very small content with TODO
    comments; their real content comes in iteration 2. TODOs go in the Carson template source as EJS
    comments (`<%# TODO ... %>`), so they never reach the generated files.
44. Session-start text (proposed 2026-12-19; Jakub answered only the OpenCode version question,
    no objection to the rest): carson-use-skills in main sessions only,
    carson-smallest-change in main sessions and subagents. Claude Code: session-start and
    subagent-start hooks in `.claude/settings.json` running `node` with
    `.claude/hooks/carson-session-start.mjs`. OpenCode: `.opencode/plugins/carson.js`, plus our own
    short OpenCode tool-name table in the template.
37. The merge runs in a separate script, `tools/scripts/merge-upstream-skills.mts`, generated only
    where carson-templates is present (like `create-templates-changeset.mts`), called by one new
    step in `update-pull-request.yaml`. No npm script. On conflicts it leaves the markers and
    finishes normally, so they get committed and `npm test` fails on them.
59. (Plan review, 2026-12-21.) Claude Code sessions start at the repo root: Claude Code reads
    `.claude/settings.json` (hooks, `enabledPlugins`) only from the start folder. The README
    Development section says so; no per-package settings files.
60. `.claude/settings.json` and `opencode.json` use the `overwrite` strategy: Carson owns them;
    personal settings go to `.claude/settings.local.json`.
61. Carson skips files listed in the workspace `.prettierignore`; the generated one lists only the
    fetched upstream skill folders (files Jakub does not author). Reason: Prettier's Markdown
    parser breaks upstream code examples (`<Good>` followed by a code fence).
62. The link comments in `constants.ts` stay the only attribution, as for code already copied into
    `packages/cli`; no license texts or copyright lines are added.
63. The visual companion of upstream brainstorming (`carson-design`) stays, with its logo request
    to primeradiant.com turned off: generated `.claude/settings.json` sets
    `"env": {"SUPERPOWERS_DISABLE_TELEMETRY": "1"}`, the OpenCode plugin sets the same variable.
    Upstream text stays untouched. Widens D50.
64. (2026-12-26.) Skill updates are merged by hand, like `carson-update-template-dependencies`: CI
    only fails (on the skills test) until the merge is done. Jakub checks out Renovate's branch and
    runs one skill, `carson-update-upstream-skills` (was `carson-resolve-skill-conflicts`), which
    runs the merge script, resolves conflicts, regenerates and commits. The script looks at the
    skill folders and the commit in the attribution comment, not at git history, and it never
    removes or renames a skill folder. Replaces the CI merge in decision 32, the workflow step in
    decision 37 and steps 4 and 5 of the flow below.
65. (2026-12-29.) Sessions send no telemetry from Claude Code or OpenCode. Generated
    `.claude/settings.json` sets `DISABLE_TELEMETRY`, `DISABLE_ERROR_REPORTING`,
    `DISABLE_FEEDBACK_COMMAND` and `CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY` to `"1"` in `env`; generated
    `opencode.json` sets `"share": "disabled"`. Widens D63.

### Existing Renovate follow-up flow (read 2026-12-19)

- `tools/scripts/create-dependencies-changeset.mts` (generated in every workspace; parts only where
  carson-templates is present) runs in `update-pull-request.yaml` after `npm ci`. It reads
  `git diff HEAD~1`, writes changesets, and throws ("update of the Carson template package is
  needed!") when a Carson-managed dependency in `DEPENDENCY_VERSIONS` gets a major bump or when
  Renovate changed carson-templates template files. CI then fails and the
  `update-carson-template-dependencies` skill is used locally. It is called directly
  (`npx tsx ...`), not through an npm script.
- Renovate (docs): `minimumReleaseAge` can be set per `packageRules` entry; held updates appear in
  the Dependency Dashboard (on in tools via `:dependencyDashboard`) under "Pending Status Checks",
  and "You can force the dependency update by requesting it via the Dependency Dashboard". Docs show
  values like "30 days"; "2 months" is not shown as an example.

## Upstream skills flow (2026-12-19, being reviewed)

1. Initial import: add an entry to `SKILL_SOURCES` in carson-templates `source/constants.ts`
   (upstream repo, version tag, upstream skill name -> your name, attribution comment), commit,
   run `npx tsx tools/scripts/merge-upstream-skills.mts` locally. Skills are written as `.ejs`
   templates in `packages/carson-templates/templates/workspace/skills/<name>/`.
2. Tweaks: edit those templates directly, commit with a message that says why.
3. Renovate (rule generated into `renovate.json` where carson-templates is present, own "Skills"
   group, 60-day minimum release age, can be forced from the Dependency Dashboard) opens a pull
   request changing a version in `SKILL_SOURCES`.
4. `update-pull-request.yaml` gets one generated step running
   `tools/scripts/merge-upstream-skills.mts` (decision 37): a plain script (`git fetch`,
   `git merge-file`, no AI, no secrets) that rebuilds the old and new upstream versions with your
   names and merges the upstream change into your templates, adds new files, removes files deleted
   upstream you never changed, updates the attribution comment and writes a changeset. Existing
   steps then run `carson update` and commit.
5. No conflicts: review, squash-merge. Conflicts: markers in the pull request, `npm test` fails;
   check out the branch, run the separate conflict-resolving skill locally (decision 36), push,
   merge.
6. carson-templates is released; workspaces get the skills through their usual Carson update.

## Superseded

- "Claude may require symlinks" (message 2): replaced by decision 4, no symlinks.
- "AGENTS.md plus CLAUDE.md" (my wording): wrong, see decision 9.
- "Force the workflow" (message 7): only a suggestion, see decision 10.
- "Instruction file is mostly links" (my reading of decision 13): wrong, links are optional.
- My proposal of 2026-12-14 (an `agents` object with `claudeCode` and `workflow` flags, a DO NOT
  EDIT header, leaving out the Renovate skill, per-package files, ponytail, session-start text and
  the personal setup): rejected, see decisions 14 to 22.

## Current proposal (2026-12-15, not approved)

- `"agent": "claude-code"` or `"agent": "opencode"`; missing means nothing is generated.
- claude-code: CLAUDE.md (root and packages), `.claude/skills/`, `.claude/settings.json` with
  SessionStart and SubagentStart hooks running a Node script, `.gitignore` additions.
- opencode: AGENTS.md (root and packages), `.opencode/skills/`, one plugin file in
  `.opencode/plugins/` working in OpenCode 1 and 2, `opencode.json` with version 1 keys,
  `.gitignore` additions.
- Skills: superpowers subset and ponytail, renamed; how they are built is being redesigned
  (decision 26; patch files rejected). `update-carson-template-dependencies` moved into
  carson-templates and generated where carson-templates is present.
- Session-start text: renamed `using-superpowers` (main session only) plus ponytail rules (also
  subagents).
- Open: skill list, which plugins and settings, global rules, lessons location, "further
  automation", per-package content for apps.

## Ideas and open questions

- Later: automate the AI workflow further. Not in scope now, keep it in mind.
- First message: "maybe even more" than instruction files and skills. Nothing named yet.
- Instruction files (plural): root only, or per project too? Not discussed.
- Where the skill source lives and how a new upstream version gets pulled in: not discussed.
- What the minimal instruction files point to or say: not discussed.
- Generated skills: some custom, some from other sources. Beyond decision 11, undecided.
- Superpowers-like skills: unsure whether to include them now; if ever, only a subset.
- Copying skill folders with their helper files may be enough instead of a plugin (Jakub's idea,
  based on how v6 worked for him). See the superpowers facts below for what a plugin adds.
- Which parts of the current personal setup (see below) the repo should carry: open.

## Facts found

### Carson templates

- A template file can have an `if:` line in its front matter that reads workspace config, e.g.
  `project.config.deployment` in `templates/projects/app/fly.toml.ejs`.
- Package detection pattern:
  `workspace.projects.some((project) => project.name === TEMPLATE_PACKAGE_NAME)` in
  `templates/workspace/.github/tools/create-templates-changeset.ts.ejs`.
- Carson undoes its previous changes before each update, so turning a part off removes its
  generated files.
- `create` strategy files appear only in new workspaces, never on update; `ensure` writes a file
  only if missing; `insert` fills a section between Markdown comment markers.
- One template file can write several files only from a fixed list: front matter `variables` is
  static YAML (only its string values are rendered, `packages/template/source/Template.ts`
  lines 238-253). Carson loads only `**/*.ejs` files, so each generated file needs its own `.ejs`
  file (`readCarsonTemplate.ts` lines 25-28).
- Workspaces using the template: tools and apps.
- Attribution pattern in the codebase: a comment pinned to a commit, e.g.
  `// partially based on https://github.com/vadimdemedes/ink-select-input/tree/<sha> (see https://github.com/vadimdemedes/ink-select-input/blob/<sha>/license for license)`
  (`packages/cli/source/ui/form/SelectInput.tsx:161`, `TextInput.tsx:229`).
- The generated `turbo.json` has a `codegen` task that build, lint, typecheck and test depend on.
  In apps it runs `react-router typegen`; no tools package defines it.
- Superpowers is MIT licensed (Copyright (c) 2025 Jesse Vincent). MIT asks that the copyright and
  permission notice be "included in all copies or substantial portions of the Software". Where the
  notice goes, given decision 12: open.
- Licenses in tools (`package.json`): most packages LGPL-3.0-only, carson AGPL-3.0-only;
  carson-templates, eslint-config and changesets-changelog MIT. New libraries from the template
  default to LGPL-3.0-only. Jakub's policy: GPL family; AGPL for runnable things (CLIs, binaries).

### Places in the workspaces that already explain themselves

- `.github/workflows/check-pull-request.yaml`: PRs target `development` (lines 13-14), `npm ci` then
  clean tree (45-50), `npm test` then clean tree (65-74), changeset required (83).
- Root `package.json` scripts: build, test, lint, typecheck, format, document, prepare.
- READMEs: root (project list between `<!-- projects -->` markers), one per package; Carson in
  `packages/carson/README.md`, template mechanics in `packages/template/README.md`. Apps: root
  README, one per app, `packages/groovebox-core/README.md`.
- Generated files carry a "DO NOT EDIT" header, except `turbo.json` and `renovate.json` (JSON has
  no comments), README sections between markers and `packages/*/docs/`.
- CONTRIBUTING.md (root and per package) is generated for outside contributors ("not accepting pull
  requests"); it says nothing about how to work in the repo.

### Claude Code (docs, 2026-12-14)

- Reads CLAUDE.md. Reads AGENTS.md only when no CLAUDE.md exists in the working directory or
  above. On Windows the docs recommend a CLAUDE.md containing `@AGENTS.md` over a symlink.
- Project skills only from `.claude/skills/`. Name comes from the folder name, or the `name` front
  matter field when set.
- On a name clash a personal skill (`~/.claude/skills`) wins over a project skill.
- Subagents get the CLAUDE.md files (including AGENTS.md loaded as project instructions), except
  the built-in Explore and Plan agents.
- Session-start hook text goes into context before the first prompt. Docs don't say whether
  session-start hooks run for subagents.
- Root CLAUDE.md is re-read after `/compact`; not stated for an imported AGENTS.md.
- `@path` imports are loaded into context together with the CLAUDE.md ("don't reduce its context
  cost"). A path in backticks is not imported. Plain Markdown links: not stated, so read only if
  the agent decides to.
- Docs: "target under 200 lines per CLAUDE.md file. Longer files consume more context and reduce
  adherence."
- `.claude/rules/*.md`: without `paths` front matter they load at start; with `paths` they load
  only when Claude reads or edits a matching file. Claude Code only.
- CLAUDE.md files in subfolders load on demand, when Claude works with files there.

### Claude Code: what a committed repo can set up by itself (docs, 2026-12-15)

- Plugins cannot come from the repo with zero steps. Project `enabledPlugins` "doesn't install
  them"; each person runs `claude plugin install <name>@<marketplace> --scope project` once per
  clone. Exception: a plugin listed by relative path in its own git marketplace (ponytail is;
  superpowers is not) loads after `/reload-plugins`. Repo marketplaces are not added at all in
  Claude Code on the web. Source: code.claude.com/docs/en/plugins/install, plugins/loading,
  cloud-environments.
- `.claude/settings.json` (hooks, `statusLine`, most settings) applies after the person accepts the
  workspace trust dialog once per clone. Cloud sessions honor its hooks and its deny/ask rules,
  but not allow rules.
- Hooks: SessionStart plain stdout or `additionalContext` goes into context; SubagentStart can add
  context to subagents (built-in Explore, Plan and web-fetch skip CLAUDE.md). On Windows, hooks run
  in Git Bash or PowerShell; `"command": "node", "args": [...]` works everywhere without Git Bash.
  `${CLAUDE_PROJECT_DIR}` points at the session's start folder.
- Cloud sessions read CLAUDE.md, `.claude/rules/`, `.claude/skills/`, `.claude/agents/`,
  `.claude/commands/`, `.claude/settings.json` hooks and `.mcp.json`; not `~/.claude`.
  `CLAUDE_CODE_REMOTE=true` marks a cloud session. Docs: "Use a SessionStart hook for project setup
  that should run everywhere."
- Worktrees: created in `.claude/worktrees/<name>/`; docs say to git-ignore that folder.
  `.worktreeinclude` (gitignore syntax) copies ignored files into new worktrees.
  `worktree.symlinkDirectories` (e.g. `["node_modules"]`) and `worktree.baseRef` (`"fresh"` =
  remote default branch, which is `development` in tools and apps; `"head"` = local HEAD) can be
  set in project settings. No setup step for new worktrees beyond hooks.
- Keep out of git: `.claude/settings.local.json`, `CLAUDE.local.md`, `.claude/worktrees/`.

### OpenCode (docs, 2026-12-14; docs describe version 2)

- Reads AGENTS.md; CLAUDE.md only in a directory without AGENTS.md. Without a global AGENTS.md it
  reads `~/.claude/CLAUDE.md`.
- Project skills from `.opencode/skills`, `.claude/skills` and `.agents/skills`. Skill ID is the
  folder name; `name` is only a label. On duplicates the later source wins; `.claude/skills` loads
  before the user's own folders.
- Plugins in a repo's `.opencode/plugins/` load automatically; npm and git plugins listed in a
  project config install in the background at startup.
- Not stated: whether subagents get AGENTS.md, whether root AGENTS.md comes back after compaction,
  which wins between a plugin skill and a repo skill with the same name. The plugin-writing page
  returns 404.
- Links or file references inside AGENTS.md: docs say nothing about loading them. The documented
  way to add files is the `instructions` array in `opencode.json`, which loads them up front.
- AGENTS.md files in subfolders are "discovered as the agent explores the project".
- Consequence of decision 9: with the Claude Code option on there is no AGENTS.md, so OpenCode
  reads CLAUDE.md, and it reads `.claude/skills` as well.

### OpenCode: what a committed repo can set up by itself (docs and source, 2026-12-15)

- Current release 2.5.1 (`@opencode/cli`); version 1 ended at 1.19.6 (`opencode-ai`). Jakub's
  OpenCode config pins `@opencode-ai/plugin` 1.15.10, so an older 1.x.
- Plugins listed in the project `opencode.json` install automatically at startup, no prompt, in
  both versions (npm and git). Version 2 accepts the version 1 key `plugin`; version 1 ignores
  `plugins` and refuses the version 2 `permissions` key. A shared config must use `plugin` and
  `permission`.
- Plugin files in `.opencode/plugins/` load automatically, no prompt. Version 1 plugin code does not
  run in version 2; one file can serve both (`{...Plugin.define({id, setup}), server() {...}}`),
  supported from OpenCode 1.18.29.
- Adding text to context: version 1 `experimental.chat.system.transform` or
  `experimental.chat.messages.transform`; version 2 `ctx.session.hook("context", ...)` (applies per
  request, not stored). Subagent sessions have a `parentID`.
- Project commands: `.opencode/commands/*.md`.
- Does not read `.claude/settings.json` hooks, Claude Code plugins, `.claude/commands`,
  `.claude/agents` or `.mcp.json` (feature request closed as not planned).
- Worktrees: version 2 has them built in; by default they live in OpenCode's data folder outside the
  repo (`worktree.directory` can change that). Version 1 also outside the repo. No `.gitignore`
  needed.
- Version 1 writes into the repo: creates `.opencode/.gitignore` (ignores itself, `node_modules`,
  `package.json`, lock files) and installs `@opencode-ai/plugin` there; both stay ignored, so the
  tree stays clean (`config/config.ts` lines 309-326, 449-471 at v1.19.6). Plan files go to
  `.opencode/plans/` only with experimental plan mode on (`OPENCODE_EXPERIMENTAL_PLAN_MODE` or
  `OPENCODE_EXPERIMENTAL`; `session/reminders.ts` line 26); by default no plan file is written.
  Verified 2026-12-16; the earlier "writes plans to `.opencode/plans/`" was wrong as a default.
  Version 2 writes nothing.
- Ponytail is on npm as `@dietrichgebert/ponytail` and supports both versions.

### Superpowers working folder

- `.superpowers/brainstorm` (brainstorming's visual companion), `.superpowers/sdd`
  (subagent-driven-development scripts, which executing-plans uses) and
  `.superpowers/diagnosing-superpowers`.
- `.superpowers/sdd/` ignores itself: `sdd-workspace` writes a `.gitignore` containing `*` there.
  `.superpowers/brainstorm/` is not ignored by anything; `visual-companion.md` tells the agent to
  remind the user to add `.superpowers/` to `.gitignore`. So the entry is needed only if the
  visual companion is kept.
- Superpowers is not on npm (the npm package `superpowers` is an unrelated 0.0.2); only GitHub.
  Ponytail is on npm as `@dietrichgebert/ponytail` 5.4.0 (MIT); whether its tarball contains the
  skill files was not checked (download failed).
- Session-start text sizes: `using-superpowers/SKILL.md` 3.2 KB, ponytail `SKILL.md` 3.5 KB.

### npm workspaces and worktrees

- Root `node_modules` links workspace packages to their folders (on Windows as junctions with
  absolute paths, e.g. `node_modules/@jakubmazanec/carson` -> `D:\projects\tools\packages\carson`).
  Sharing `node_modules` into a worktree (Claude Code `worktree.symlinkDirectories`) would make the
  worktree build against the main checkout's packages, so each worktree needs its own `npm ci`.

### Research on context files (2026)

- Gloaguen et al., "Evaluating AGENTS.md" (ETH Zurich, ICLR 2026,
  https://arxiv.org/abs/2602.11988): Claude Code, Codex, Qwen Code; SWE-bench Lite plus 138 tasks
  from 12 repos with developer-written files. Context files did not raise task success and raised
  cost by over 20%. LLM-generated files hurt in 5 of 8 settings; developer-written files did 7%
  better than LLM-generated ones. Repository overviews did not help. Instructions were followed
  (tools named in the file got used far more). Recommendation: include "only instructions ... not
  already present in the README (e.g., specific conventions or non-functional requirements)".
- Lulla et al. (https://arxiv.org/abs/2601.20404): Codex only, 124 small PRs from 10 repos. With
  AGENTS.md, median runtime 29% lower and output tokens 17% lower. Correctness not measured.
- Neither paper tested links to other docs.

### Superpowers plugin (read from installed 6.4.2 and 7.1.0)

- 15 skills, 81 files, about 680 KB. All helper files sit inside skill folders and reference each
  other by relative paths.
- Skills reference each other as `superpowers:<name>` 56 times across 24 files; renamed copies
  need those rewritten.
- Claude Code: a session-start hook (on start, after `/clear`, after compaction) reads
  `using-superpowers/SKILL.md` and adds it to context. On Windows it needs Git Bash; without bash
  it adds nothing.
- OpenCode: the plugin registers the skills and, on every request, adds `using-superpowers` plus a
  table mapping Claude Code tool names to OpenCode's (different for OpenCode 1 and 2) to the first
  user message. It skips subagent sessions on purpose, because the "subagents ignore this" note in
  the skill proved unreliable (issue #2160).
- Same text in AGENTS.md instead: reaches subagents too, no tool-name table per OpenCode version,
  applies to everyone who opens the repo.
- The skills for design, plan and implementation are brainstorming (8 files), writing-plans (1) and
  executing-plans (3). brainstorming names writing-plans; writing-plans names executing-plans,
  subagent-driven-development and using-git-worktrees; executing-plans names 8 other skills and
  runs scripts from `subagent-driven-development/scripts`. Copying only these three leaves those
  mentions pointing at skills that are not there.
- None of the 12 files contains `<%`, so they don't clash with EJS.

- Links between superpowers 7.1.0 skills (by name or relative path): brainstorming -> writing-plans;
  writing-plans -> executing-plans, subagent-driven-development, using-git-worktrees;
  executing-plans -> 9 others; subagent-driven-development -> finishing-a-development-branch,
  requesting-code-review, using-git-worktrees; requesting-code-review -> executing-plans,
  subagent-driven-development; systematic-debugging -> test-driven-development,
  verification-before-completion; test-driven-development -> writing-skills; writing-skills ->
  systematic-debugging, test-driven-development, using-superpowers; using-superpowers ->
  brainstorming, requesting-code-review, subagent-driven-development, systematic-debugging,
  test-driven-development. Starting from brainstorming, following every link reaches 12 of the 15
  skills; only diagnosing-superpowers, dispatching-parallel-agents and receiving-code-review stay
  out.

### Ponytail plugin (read from installed 5.4.0)

- MIT licensed (Copyright (c) 2026 DietrichGebert); marketplace `DietrichGebert/ponytail` on GitHub.
- 7 skills (`ponytail`, `-audit`, `-debt`, `-gain`, `-help`, `-review`, `-task-to-pr`); the main
  `SKILL.md` is 3.5 KB.
- Claude Code hooks, all Node scripts (no bash needed): SessionStart (`startup|resume|clear|compact`)
  adds the ruleset to context and writes a mode flag; SubagentStart adds it to subagents too;
  UserPromptSubmit tracks level switches (`/ponytail lite|full|ultra`). Optional status line.
- Ships OpenCode support: `.opencode/plugins/ponytail.mjs` and `.opencode/command/*.md`.

### Ponytail actual usage (Claude Code transcripts on this machine, 2026-12-19)

- 1,635 sessions from 2026-11-12 to 2026-12-19; ponytail installed 2026-11-15.
- Rules added at session start in 1,565 sessions, always level "full" (every mode file says
  `full`; no `/ponytail lite` or `ultra` ever typed).
- Skill tool loaded `ponytail:ponytail` 13 times, mostly after "use ponytail skill" prompts.
- `/ponytail:ponytail-audit` typed 6 times in 4 sessions (3 in elasticle `auto-nord-faktury`,
  1 in tools).
- Never used: ponytail-review, -debt, -gain, -help, -task-to-pr. Task board ledger: 1 row ever.
- `shortcut:`/`ponytail:` comments: 0 in tools, 25 in apps (what ponytail-debt would list).
- ponytail and ponytail-audit mention no other ponytail skill.

- Review structure (read 2026-12-19): superpowers `requesting-code-review` dispatches one reviewer
  subagent with `code-reviewer.md` (plan/spec compliance and quality); `executing-plans` and
  `subagent-driven-development` end with one whole-branch review using it, and the template forbids
  the reviewer from spawning more reviewers. `ponytail-review` reviews a change (correct, safe,
  load, tested, fast, lean; reads callers, not only the diff); `ponytail-audit` reviews the whole
  repo. Both are 103 lines and list findings without changing code.
- Jakub (2026-12-19): the basic ponytail rules should load every session, like the brainstorm
  workflow (`using-superpowers`). Asked whether ponytail-audit could be part of review, e.g. as
  additional subagents.

### claude-replan (read 2026-12-20; Jakub wants it included)

- https://github.com/kojott/claude-replan, installed 1.3.1 (plugin `replan@claude-replan`). Two
  skills in `plugin/skills/`: `replan` (315 lines: validates a plan before implementation with
  parallel subagents: codebase alignment, best practices, code standards, feasibility, fresh
  perspectives) and `recheck` (875 lines: after implementation, checks the code matches the plan,
  parallel subagents for quality, security, tests, plus Claude Code's built-in `/code-review` on
  uncommitted source changes).
- Usage on this machine (transcripts from 2026-11-12): `/replan:replan` typed 34 times in 19
  sessions (elasticle repos and tools), `/replan:recheck` 4 times.
- License: MIT plus Commons Clause (no right to "Sell": offer for a fee a product or service whose
  value derives substantially from it). The clause says any required license notice or attribution
  "must also include this Commons Clause License Condition notice".
- No tags and no GitHub releases; only commits on `main` (last 2026-05-29). Renovate's
  `github-tags` rule cannot track it; `git-refs` can follow `main` but has no release dates, so the
  60-day wait cannot apply (with Renovate's default `timestamp-required`, such updates likely wait
  until requested from the Dependency Dashboard; untested).
- Claude Code specific: `Agent` calls with `model` (default `opus`, `REPLAN_MODEL`), detects the
  security-guidance plugin, `recheck` runs the built-in `/code-review` (none in OpenCode).
- Writes audit records to `docs/replan/` (`REPLAN_AUDIT_DIR`) and reads curated
  `docs/replan/lessons.md`. On this machine the elasticle repos have empty `docs/replan/`
  folders; tools and apps have none.
- Mentions no superpowers skill; refers to itself as `/replan` and `/recheck`; points to
  `plugin/AUDIT_SCHEMA.md` but carries an inline copy of the schema.
- recheck vs superpowers' review (read 2026-12-20): not equivalent.
  - Superpowers (inside subagent-driven-development): a task review after every task (spec
    compliance plus quality), then one whole-branch reviewer (`code-reviewer.md`: plan alignment,
    quality, architecture, testing, production readiness) on the most capable model, fed a review
    package file (plan plus branch diff plus deferred findings); then one fix subagent for all
    findings, one scoped re-review, rulings reported, `finishing-a-development-branch`. Automatic,
    part of the flow. Before task 1 a pre-flight scan checks the plan for contradictions;
    writing-plans has a self-review and asks the human to review the plan.
  - recheck: standalone and interactive. Asks for the plan if none is given; diff against the
    upstream branch; 4 to 7 parallel narrow reviewers (always plan compliance, code quality, fresh
    perspective, plus test coverage for code; security, performance, project standards when
    relevant); Claude Code's `/code-review high` only on uncommitted source changes (skipped for
    committed work); security-guidance plugin awareness; lessons injection; audit records; fixes
    only after the user picks them from a numbered list; proposes lessons.
  - Overlap: plan compliance (superpowers checks it per task and at the end), quality, security,
    tests, performance (also in carson-quality-review). Not covered by the chosen review: the
    "fresh perspective" and "project standards" reviewers, the `/code-review` pass.
  - Inside carson-implement everything is committed, so recheck's `/code-review` pass would be
    skipped there; its fix step (user picks fixes) clashes with the flow's own fix wave and
    re-review.

### Worktrees and ignored files (tools repo, this machine)

- `.claude/worktrees/` exists (Claude Code's worktree folder) and is not git-ignored.
- `.worktrees/` (superpowers' default for manual worktrees) is not git-ignored. The
  `using-git-worktrees` skill prefers the agent tool's own worktree feature, else `.worktrees/`, and
  adds it to `.gitignore` and commits if it is missing.
- `.superpowers/` (superpowers working files) is ignored only through this clone's
  `.git/info/exclude`; a fresh clone does not ignore it.
- `.claude/settings.local.json` is ignored only through Jakub's global git ignore file.

### Jakub's personal Claude Code settings (names only)

- `permissions.defaultMode: "auto"`; 4 allow rules in `settings.local.json`.
- `attribution` with empty commit and PR text and no session URL (matches the global rule "never
  add Claude to commits").
- `model: opus`, `effortLevel: high`, `autoCompactEnabled: false`, env
  `CLAUDE_CODE_USE_POWERSHELL_TOOL`.
- Marketplaces: `obra/superpowers-marketplace`, `DietrichGebert/ponytail`, `kojott/claude-replan`,
  `kojott/claude-docu-optimizer`.
- No project `.claude/settings.json` in tools.

### Building generated skills with Carson

- No carson-templates template uses the multi-file `variables` feature yet.
- Carson runs Prettier on every generated file; Markdown is rewrapped at 100 characters
  (`proseWrap: 'always'`).
- Precedent for patching upstream code: root `prepare` script runs `patch-package` (installed, no
  `patches/` folder at the moment).
- Carson accepts several renders from one template file (`renderCarsonTemplate.ts` spreads them).
- `insert` strategy: Carson replaces the text between two `<!-- name -->` markers; if the file has
  no markers it silently does nothing (`insertUsingTemplateRender.ts`). Existing READMEs need new
  markers added once by hand; `README.md.create.ejs` covers new workspaces.
- Root READMEs are short: tools 34 lines, apps 25. Package READMEs are long (carson 424 lines).
- Renovate pull requests: `update-pull-request.yaml` runs `npm ci` (whose `prepare` builds
  carson-templates, which runs its `codegen` first, then `carson update workspace`), `npm install`,
  then commits everything. Anything regenerated during install lands in the Renovate PR.

### Fly.io Sprites 2 (docs 2026-12-16, tests on Jakub's Sprite `forge` 2026-12-16 to 2026-12-18)

One Sprite, `forge`, hosts both workspaces.

Facts:

- Persistent Linux VMs (Ubuntu, systemd, runtimes via mise) for agents and dev environments,
  billed per second, free when idle. Sprites 2 became generally available on 2026-12-15; rebuilt,
  different API, old `sprite` CLI does not work, use `fly sprites` (flyctl 0.5.34+; Windows, and
  Android through Termux's `flyctl` package) or SSH.
  https://docs.fly.io/sprites/sprites-2/overview.md
- Region `iad` (Virginia) only. Not covered by SOC 2 or the EU data processing terms yet.
- Default 8 CPU, 8 GB RAM, 100 GB disk. A Sprite suspends 30 s after the last thing keeping it awake
  ends: memory is saved, processes freeze and continue at the next wake. A network policy, more than
  16 GB RAM or an ephemeral disk make it warm-stop instead, which kills processes.
- Tested: a `fly sprites console` session keeps running after Ctrl+\ or a dropped connection and
  keeps the Sprite awake (2 hours tested); `fly sprites attach` reattaches, two clients at once
  work. A `fly sprites exec --tty -- <command>` is ended 30 s after its client disconnects. Fly's
  API reference says that for every session; console sessions are an undocumented exception.
- Tested: tmux alone does not keep a Sprite awake; its processes freeze while suspended and continue
  after waking, with the clock correct. An idle console session costs about $0.02 an hour.
- Preinstalled on `forge`: Claude Code 2.1.286, gh, git, tmux, Node 26.10.0 and npm 11.19.1 through
  mise 2026.10.3. `node` is on PATH in login shells (`bash -l`), not in a plain `sh -c`.
- mise ignores `.nvmrc` and `.node-version` by default (`idiomatic_version_file_enable_tools` is
  `[]` on `forge`); it reads `.tool-versions` and `mise.toml`. Workspaces require Node `^26.13.0`
  (`engines`) and CI uses 26.13.0, so `forge` is below the required version.
- Nothing in a repo is read automatically; no devcontainer-like file. Only `.sprite` (written by
  `fly sprites use`, user-specific; docs say git-ignore it).
- `git clone` of tools and apps works without login (both public). Push and PRs need `gh auth
  login` on the Sprite. Fly's GitHub connector covers the GitHub API through Fly's gateway, not
  `git push`.
- Claude: subscription login on Sprites 2 not tested yet. Remote Control needs it (no API keys);
  `remoteControlAtStartup: true` in project settings is ignored. "Claude Linked Billing" works only
  for organizations paying Anthropic directly.
- The dashboard's Sprites "Integrations" tab connects other platforms' agents (Claude Managed
  Agents, Cursor Cloud Agents and others, listed at https://fly.io/sprites/ecosystem); not needed
  for Claude Code running inside a Sprite.
- Preview URLs per service (private to the Fly organization by default); `fly sprites proxy` for
  local forwarding; one-way private access to existing Fly apps (`my-app.internal`).
- Prices: CPU $0.0385 per CPU-hour of CPU time used, memory $0.021875 per GB-hour of memory used
  (up to 16 GB), cold storage $0.02 per GiB-month.

mise and Node version files (docs, 2026-12-19):

- `.tool-versions` loads without trust unless mise's paranoid mode is on
  (https://mise.jdx.dev/paranoid.html lists it among files that "normally load without it").
- mise does not install on `cd`; `mise install` installs, and with `auto_install` (default true) a
  shim or activated shell installs a missing version when a command needs it.
- `.nvmrc` and `.node-version` are read only after `idiomatic_version_file_enable_tools` includes
  node (empty by default).
- `actions/setup-node` `node-version-file` accepts `.tool-versions` and `mise.toml`, but the
  generated workflows already take `node-version` from the same value
  (`workspace.dependencyVersions.node?.[0] ?? semver.minVersion(DEPENDENCY_VERSIONS.node)`).

- Jakub (2026-12-19) rejects `.tool-versions`: no non-standard tooling files; Carson already brings
  too many CLIs.
- npm's own `devEngines` field in package.json (npm docs, v11; partly from a summary of the page):
  keys `cpu`, `os`, `libc`, `runtime`, `packageManager`; each `{name, version, onFail}`, `onFail`
  `warn`, `error` or `ignore`, default `error`; checked before `install`, `ci` and `run`.
  `engines` only warns. mise reads `devEngines.runtime` (not `engines.node`) from package.json once
  `idiomatic_version_file_enable_tools` includes node (off by default; a one-time setting).
- Generated root package.json already has `engines` (`node: ^26.13.0`, `npm: ^12.2.1`) and
  `packageManager`; no `devEngines`, no `.npmrc`.

Recommendations for Carson templates:

- Generate a Node version file mise reads, e.g. `.tool-versions` with `nodejs 26.13.0`, from the
  same value as CI's `node-version`; `actions/setup-node` can read it through `node-version-file`.
  Check whether mise asks to trust the file.
- The planned worktree `.gitignore` entries matter more on a Sprite, where parallel tasks run in
  worktrees.
- Don't generate: a Sprites runbook in READMEs (personal setup, one Sprite for both workspaces),
  keep-awake hooks or scripts, Remote Control settings, settings that skip permission prompts,
  plugin installs, credentials, git identity, a Fly network policy, or a `.sprite` ignore entry
  unless someone runs `fly sprites use` inside a repo.
- Test generated hooks that call `node` on a Sprite.
- Not tested yet: `npm ci` and `npm test` on `forge` with 8 GB RAM, Claude subscription login,
  plugin installs on Linux.

### Keeping derived skills updatable from upstream (research, 2026-12-16)

- Three options found that meet decision 25 (details in the session transcript; prototype in the
  scratchpad `skills-research/proto/merge-proto.mjs`):
  - A (recommended): skill files are your editable `.ejs` templates in carson-templates. A script
    (~100 lines, git and Node only, run by `codegen`) holds the pinned upstream commits; when
    Renovate moves a pin it fetches the old and new upstream commits, applies the rename to both
    and merges upstream's change into your files with `git merge-file`, file by file. Same
    technique as Copybara's `merge_import` and skillshare's `update --merge`.
  - B: committed untouched upstream copy plus edits written as find/replace code that fails when
    upstream wording changes; output rebuilt on every build.
  - C: your own forks of superpowers and ponytail carrying the edits as commits; Renovate tracks
    the fork head.
- Verified 2026-12-16 by re-running the prototype on superpowers v7.0.2 -> v7.1.0 (4 skills): an
  edit on a line upstream also changed gave 1 conflict, an appended note survived, 17 mentions of
  6 skills outside the subset remain (`superpowers:using-git-worktrees` etc.).
- Renovate here is the Mend-hosted app (no `postUpgradeTasks`), but `update-pull-request.yaml`
  already runs `npm ci` and commits the result. A regex custom manager with the `github-tags`
  datasource can bump a tag and its commit together; `renovate.json.ejs` needs it plus
  `custom.regex` in `enabledManagers`. `create-dependencies-changeset.mts` only reads
  `package.json` diffs, so it needs a change to release carson-templates after a pin bump.
- Skill tools checked (skillshare, Vercel `skills`, Microsoft APM, `gh skill`, dotagents,
  OpenSkills, Claude Code plugins): none renames mentions inside skills and keeps edits through
  updates inside Carson's flow; skillshare comes closest (rename plus three-way merge) but keeps
  files outside the repo's generated output and needs network per clone.
- Upstream tags: superpowers `v7.1.0` = `522986dabe61efd8bee711a6ffe30df679cf6195`, ponytail
  `v5.4.0` = `4b36f09c2754e7663f93afe1ee8b79b684e59356`; both license files are named `LICENSE`.
- The MIT notice must ship with carson-templates (e.g. `LICENSE-superpowers` next to the
  templates); where it goes in generated workspaces is open (decision 12 rules out skill files).

### Unattended AI merges in GitHub Actions (docs, 2026-12-18)

- claude-code-action runs unattended from `schedule` or `workflow_dispatch` when given a `prompt`,
  which can be a skill invocation (`/skill-name`); repo skills load after `actions/checkout`.
  https://code.claude.com/docs/en/github-actions
- It can use a Claude subscription: `claude_code_oauth_token` from `claude setup-token` (one-year
  token, Pro/Max/Ultra/Team/Enterprise); runs then count against the subscription.
- It pushes commits to a branch but does not open pull requests by itself, and cannot edit
  `.github/workflows/`. Commits pushed with the default `GITHUB_TOKEN` do not trigger other
  workflows.
- Scheduled workflows run only from the default branch; in public repos they are disabled after 60
  days without repository activity. In a fork, scheduled workflows are disabled by default.
- GitHub's fork sync (`merge-upstream` API, "Sync fork" button, `gh repo sync`) cannot resolve
  conflicts: it returns 409 or asks for a pull request.
- `git subtree` ships with Git for Windows 2.48.1 (checked).
- Tested 2026-12-18 (Git 2.48.1): `git merge-tree --write-tree --merge-base=<commit> main upstream`
  merges with a base you name, even when `main` shares no history with `upstream` (as after a
  squash merge). It merged a non-overlapping upstream change, added a new upstream file, removed a
  file upstream deleted and marked the overlapping edit as a conflict (exit code 1);
  `git restore --source=<tree> --staged --worktree -- .` puts the result, conflict markers
  included, into the working tree. Edits on adjacent lines also count as a conflict.

### Renovate options for tracking upstream repos (docs, Mend Renovate 45.43.2, 2026-12-18)

- tools' `renovate.json` enables only the `npm`, `nodenv`, `nvm` and `github-actions` managers; the
  `github-actions` manager also reads carson-templates' `*.yml.ejs` templates. No custom managers yet.
- No built-in manager tracks "a GitHub repo at a release tag" in an arbitrary file. Built-in
  options: `github-actions` (`uses:` tag plus commit), `git-submodules` (beta, off by default,
  follows a branch or a tag written as `branch` in `.gitmodules`, uses `git-refs`, which has no
  release timestamps, so `minimumReleaseAge` likely cannot apply).
- Custom rules: `regex` (any text file, e.g. a TypeScript constant; can update a tag and a commit
  together) or `jsonata` (JSON, YAML, TOML fields). `github-tags` and `github-releases` provide
  release timestamps, so the 14-day `minimumReleaseAge` works with them.

### Clarification 2026-12-18

- "skills repo" in the previous proposal meant a new separate repo (`jakubmazanec/agent-skills`)
  between the upstreams and carson-templates. Jakub asked whether it means the Carson repo
  (`jakubmazanec/tools`). Proposed now: do the upstream merging directly in tools, in
  carson-templates (decision 28), with the skill list and versions as a constant in carson-templates
  source (like `DEPENDENCY_VERSIONS`) instead of an `upstreams.json`.

### Notes from Jakub, 2026-12-16

- Instruction files repeat things that belong in README.md, where humans read them too. Redesign.
- Research Fly.io Sprites v2 (https://docs.fly.io/sprites); Fly.io already hosts the apps.

### Jakub's current personal setup (this machine)

- Claude Code plugins: superpowers, ponytail, replan, feature-dev, frontend-design,
  security-guidance, typescript-lsp, context7, playwright.
- Global `~/.claude/CLAUDE.md` with personal rules; settings (permissions, model, effort,
  environment variables); per-project memory files.
- OpenCode 1 with the superpowers plugin from its git URL; no OpenCode AGENTS.md.
- tools repo: uncommitted hand-written CLAUDE.md and one skill
  (`update-carson-template-dependencies`, only relevant to tools).
