# Carson templates: AI agent support, iteration 1 (design)

Source of every decision below: `docs/superpowers/specs/2026-12-14-carson-agents-notes.md`
(decisions are cited as D1 to D64). Items marked "my call" were not discussed with Jakub; a
builder may change them. Reviewed on 2026-12-21 by eight parallel reviewers (run record in
`docs/replan/audit/`); their corrections are folded in, Jakub's answers are D59 to D63. Changed on
2026-12-26: upstream skills are merged by hand, not in CI (D64).

## 1. Intent

Clone a repo on any machine (new computer, VM, cloud service, a Fly.io Sprite), install Claude Code
or OpenCode, and the usual AI workflow works with no other setup: instruction files, skills, the
text added at session start and a few settings all come from files committed in the repo. Carson
generates and maintains these files from `@jakubmazanec/carson-templates`, like it does for lint
and TypeScript config, so every workspace stays in sync ("the Carson Way").

Iteration 1 is about structure (D48). It is deliberately small (D3, D46); content that needs real
use to get right (package instruction files, more skills, MCP servers) comes in iteration 2.

## 2. Goals, non-goals, anti-goals

Goals:

- One string setting in `.carson/workspace.json` switches agent support on and picks the tool
  (D2, D14).
- Instruction files at the root and in every package (D9, D17), minimal (D13), with no generated
  header (D15); facts humans also need live in README.md (D23).
- A root `decisions/` folder for decision records (D45, D47).
- 19 `carson-*` folders (D40, D41, D55): 12 from superpowers (one of them, `carson-use-skills`,
  is session-start text, not a skill; D42), 3 from ponytail, 2 from claude-replan, 2 of Jakub's
  own.
- Text added at every session start: the skill-usage rules and the ponytail rules (D19, D44).
- Derived skills stay updatable from upstream without redoing Jakub's tweaks (D25): Renovate opens
  the pull request (D31), Jakub starts the merge locally with one skill, git merges and the skill
  resolves the conflicts (D26, D64).
- Worktrees work (D21, D49).
- Anyone using these templates gets the same setup with no new secrets (D28).

Non-goals (iteration 1):

- Real content for package instruction files (D48, iteration 2).
- Plugins, MCP servers, personal preferences (model, effort, auto-compact, permission mode) in the
  repo (D50).
- "Further automation" (D51).
- Anything Sprite-specific, including a Node version file (D52).
- OpenCode 1 (D43).

Anti-goals (would make this a failure even if it works):

- Any AI call in CI (D31).
- Patch files, `patch-package`, skills in `node_modules`, hand-copied skills updated by hand, a
  runtime npm dependency on upstream skills (D25).
- Attribution inside generated skill files (D12); upstream LICENSE files copied into
  carson-templates (D33).
- Extra ceremony or options nobody asked for (D22, D46): no flags beyond the one string, no review
  steps for decision records.
- Generating both AGENTS.md and CLAUDE.md, or symlinks (D4, D9).

## 3. Constraints

- Claude Code reads CLAUDE.md (AGENTS.md only if no CLAUDE.md exists) and skills from
  `.claude/skills/` in the start folder and every parent up to the repo root. It reads
  `.claude/settings.json` (hooks, `enabledPlugins`, other settings) only from the folder the
  session starts in, with no parent fallback, once that folder is trusted (once per clone). Hook
  output (plain stdout or `additionalContext`) is capped at 10,000 characters; longer output is
  replaced by a file path and a short preview.
- Plugins cannot come from the repo in a way that works everywhere: marketplace plugins listed in
  `enabledPlugins` still need an install per person, Anthropic-hosted cloud sessions ignore repo
  marketplaces and plugins committed under `.claude/skills/` need trust for that exact folder and
  don't load from parent folders. Plain skill files plus settings hooks work in all of these, which
  is why skills are files in the repo.
- OpenCode 2 (`@opencode/cli` 2.x; 2.6.5 on 2026-12-19) reads AGENTS.md (CLAUDE.md as a fallback),
  skills from `.opencode/skills/` (also `.claude/skills/`, `.agents/skills/`; `.opencode/` wins on
  a duplicate name), loads `.js` and `.ts` plugin files (not `.mjs`) from `.opencode/plugins/`
  without a prompt and reads `instructions` from `opencode.json`. It does not read
  `.claude/settings.json`.
- Carson renders only `*.ejs` files; each generated file needs its own template file. Templates
  render synchronously. Every template in the package is compiled and its header validated before
  any `if:` runs, so one broken template breaks `carson update` in every workspace. `if:` skips a
  file only when it renders to a literal `false`. `merge` strategy merges JSON objects but replaces
  arrays. `insert` fills text between two `<!-- name -->` markers and silently does nothing when
  the markers are missing. On revert, `overwrite` files are deleted (empty folders stay), `merge`
  removes only Carson's keys (a file holding only those stays as `{}`) and `insert` leaves empty
  markers. Carson runs Prettier with the workspace config on every file it writes (Markdown
  rewrapped at 100 characters); today it ignores `.prettierignore` (5.10 changes that).
- tools squash-merges pull requests. Renovate is the Mend-hosted app (no `postUpgradeTasks`).
  `.github/workflows/update-pull-request.yaml` runs only on Renovate's own pushes: `npm ci`, then
  `tools/scripts/create-dependencies-changeset.mts`, then `npm install` (which runs
  `carson update workspace`), then commits and pushes everything.
- CI fails if `git status --porcelain` is non-empty after `npm ci` or `npm test`.
- Windows is the main development OS; hooks must not need Git Bash. A fresh Git for Windows
  install defaults to `core.autocrlf=true`, which checks out bash scripts with CRLF line endings
  that bash rejects.

## 4. Approaches considered

How skills reach a fresh clone:

- Plugins referenced from the repo: rejected, Claude Code cannot install them from a repo and cloud
  sessions ignore them.
- Skill files generated into the repo by Carson: chosen.

How derived skills stay updatable (D25 to D32):

- `patch-package`, patch files, hand-copied templates with manual compare, runtime npm dependency:
  rejected by Jakub.
- Forks or one skills repo with `git subtree`: rejected (D27: one repo, no subtree).
- Separate skills repo with vendor branches and a named merge base: rejected as too complex (D30);
  a separate repo was also unnecessary once everything lives in carson-templates (D28).
- Edits written as find/replace code over a pristine upstream copy: awkward for larger edits.
- Chosen: the versions live in `SKILL_SOURCES` in carson-templates `source/constants.ts` (D29). When
  a version changes, a plain script rebuilds the old and the new upstream version with Jakub's
  names and merges the upstream change into his skill templates with `git merge-file`. The
  upstream commit of the last merge, already kept in the attribution comment, is the merge base,
  so no state is stored besides `SKILL_SOURCES`. Tested on the real superpowers v7.0.2 ->
  v7.1.0 update: a tweak on a line upstream also changed gave exactly one conflict, an unrelated
  tweak survived, untouched files matched upstream.

Where the merge runs (D35, D37):

- In the existing `create-dependencies-changeset.mts`: rejected, that script is generated into every
  workspace and would mix two jobs.
- In carson-templates' build (`codegen`): rejected, a build would go to the network and rewrite
  source files.
- In a step of the update workflow: the first choice (D37), dropped on 2026-12-26 (D64).
- Chosen: a separate script, generated only where carson-templates is in the workspace, run by hand
  (D64). CI only fails until the merge is done.

Instruction file content (D13, D23, D45):

- One long hand-written file: rejected.
- Minimal generated files; human facts in README.md; agent-learned knowledge as decision records:
  chosen. A single LESSONS.md was replaced by a `decisions/` folder (D45).

## 5. Design

### 5.1 The setting

`.carson/workspace.json`:

```json
{
  "template": "@jakubmazanec/carson-templates:workspace",
  "agent": "claude-code"
}
```

- `"claude-code"`: the Claude Code files below.
- `"opencode"`: the OpenCode 2 files below.
- Missing: nothing from this design is generated (today's behavior). Removing the key later makes
  Carson delete the generated files (it reverts its previous changes before each update); empty
  folders and the empty `<!-- development -->` markers in README.md remain.

Templates read it as `workspace.config.agent`, the same way `project.config.deployment` is read
today (`templates/projects/app/fly.toml.ejs`). The workspace config schema accepts any key, so no
Carson change is needed for it.

A new helper exported from carson-templates `source/` (like `getAppUrl`):
`getSkillsDirectory(workspace)` returns `.claude/skills` or `.opencode/skills` and throws on any
other value, so a typo like `"claude"` fails instead of generating half a setup. My call: a
companion helper for the other tool-specific paths if the builder needs one.

### 5.2 What each value generates

| | `claude-code` | `opencode` |
|---|---|---|
| Root instruction file | `CLAUDE.md` | `AGENTS.md` |
| Package instruction files | `CLAUDE.md` in each project | `AGENTS.md` in each project |
| README section | `<!-- development -->` section in root README.md | same |
| Decision records | `decisions/template.md` | same |
| Skills | `.claude/skills/carson-*/` | `.opencode/skills/carson-*/` |
| Session-start text | hooks in `.claude/settings.json`, script `.claude/hooks/carson-session-start.mjs` | plugin `.opencode/plugins/carson.js` |
| Settings | `.claude/settings.json` (`overwrite`; attribution, telemetry off, worktree base, personal plugins off) | `opencode.json` (`overwrite`; `instructions`, personal plugins off, session sharing off) |
| `.gitignore` section | `.worktrees/`, `.superpowers/`, `docs/replan/`, `.claude/worktrees/`, `**/.claude/settings.local.json`, `CLAUDE.local.md` | `.worktrees/`, `.superpowers/`, `docs/replan/` |
| `.prettierignore` entries | the fetched upstream skill folders (5.10) | same, under `.opencode/skills/` |
| `.gitattributes` | `* text=auto eol=lf` (5.8) | same |

Where carson-templates is in the workspace (detected with
`workspace.projects.some((project) => project.name === TEMPLATE_PACKAGE_NAME)`, the existing
pattern): the merge script and the Renovate rule, whether or not `agent` is set (the templates are
published content, so merging upstream changes must not depend on the workspace's own setting). With
`agent` also set: the skills `carson-update-template-dependencies` and
`carson-update-upstream-skills`.

My call: the README section and `decisions/template.md` are generated only when `agent` is set, to
keep workspaces without agents unchanged.

### 5.3 Instruction files, README section, decision records

Root `CLAUDE.md` (`overwrite`, no header):

```md
@README.md

Decisions are recorded in `decisions/`, one file each (format in `decisions/template.md`). Before
changing code, check the file names there for decisions that concern it. When you make or find a
decision worth keeping, add a record.
```

`@README.md` loads the root README at session start (tools: 34 lines, apps: 25). Paths in
backticks are not imported. In a session started in a package folder this import points outside
the start folder and asks for approval once; sessions start at the root (D59).

Root `AGENTS.md` (OpenCode, `overwrite`): the same decisions paragraph without the `@README.md`
line. `opencode.json` gets `"instructions": ["README.md"]`, which loads the README at start
(relative entries are searched from the start folder up, so a session started in `packages/x` also
loads that package's README).

Package instruction files (one per project, generated by the project templates `library`,
`react-library`, `app`): very small content, real content in iteration 2 (D48). Each template
carries an EJS comment with the TODO, e.g. `<%# TODO: package-specific instructions (iteration 2) %>`,
which never reaches the generated file. Candidate content already found for iteration 2: libraries
(`docs/` is generated by `npm run document`; `npx turbo run test --no-daemon --filter=<name>`),
apps (`npm run codegen`; `fly.toml` and `Dockerfile` from `deployment` in `.carson/project.json`),
carson-templates (rebuild before its tests; template dependency majors). What the iteration 1 file
says is left to the builder (e.g. one line naming the package); it must not be empty noise.

Root README.md gets a Carson section between `<!-- development -->` markers (`insert` strategy, like
`<!-- projects -->`). Draft for tools; lines vary by workspace through detection:

```md
## Development

- Pull requests target `development` and need a changeset: `npx changeset`.
- `npm test` runs the same checks as CI. CI fails when `npm ci` or `npm test` leaves uncommitted
  changes, so commit regenerated files. One package's checks:
  `npx turbo run test --no-daemon --filter=<name>`.
- Files generated by Carson (including `CLAUDE.md`, the `carson-*` skills and text between
  `<!-- name -->` markers) change only through `.carson/*.json` and `npx carson update workspace`.
- After cloning and in a new worktree, run `npm ci` first. After switching branches, run
  `npx turbo run build --no-daemon`.
- Start Claude Code at the repository root (or `/cd` there): its project settings and hooks load
  only from the folder a session starts in.
```

The branch name comes from the existing `getDevelopmentBranch` helper, which returns `undefined`
in a workspace without a remote; the line then leaves the branch out. The last line is generated
for `claude-code` only. `README.md.create.ejs` gets the markers for new workspaces; the READMEs of
tools and apps need the two markers added once by hand (part of implementation).

Before the first update with `agent` set, the untracked hand-written root `CLAUDE.md` in tools is
moved aside: the update overwrites it and git cannot restore it. Its facts go to the README draft
above (single-package test command, generated files), to iteration 2's carson-templates package
file (rebuild before its tests, never run its smoke tests locally, its `docs/` holds semver's API
tree) or are dropped (the release flow and links explain themselves; "TypeScript 5.x" is wrong).

`decisions/template.md` (`overwrite`), React Router's format
(https://github.com/remix-run/react-router/tree/main/decisions):

```md
# Title

Date: YYYY-MM-DD

Status: proposed | rejected | accepted | deprecated | … | superseded by [0005](0005-example.md)

## Context

## Decision

## Consequences
```

Records are `decisions/NNNN-slug.md`, written by agents or Jakub, not generated. No review step
beyond normal pull request review (D46). Root folder only (D47). Two branches can pick the same
number; the second one to merge renumbers its record.

### 5.4 Skills

| Upstream | Name | Notes |
|---|---|---|
| superpowers brainstorming | carson-design | |
| superpowers writing-plans | carson-plan | |
| superpowers subagent-driven-development | carson-implement | preferred implementation flow |
| superpowers executing-plans | carson-implement-without-subagents | |
| superpowers finishing-a-development-branch | carson-finish-branch | |
| superpowers using-git-worktrees | carson-worktree | |
| superpowers requesting-code-review | carson-review | tweak: second reviewer (5.7) |
| superpowers test-driven-development | carson-develop | |
| superpowers systematic-debugging | carson-debug | |
| superpowers verification-before-completion | carson-verify | |
| superpowers writing-skills | carson-write-skill | |
| superpowers using-superpowers | carson-use-skills | session-start text only, not a listed skill (D42) |
| ponytail ponytail | carson-smallest-change | listed skill and session-start text |
| ponytail ponytail-review | carson-quality-review | second reviewer (5.7) |
| ponytail ponytail-audit | carson-audit | on demand, whole repo |
| claude-replan replan | carson-plan-review | reviews a plan before implementation, parallel subagents |
| claude-replan recheck | carson-implementation-review | on demand, not wired into carson-implement's review (D54) |
| (Jakub's) update-carson-template-dependencies | carson-update-template-dependencies | only where carson-templates is present |
| (new) | carson-update-upstream-skills | only where carson-templates is present |

The 12 superpowers skills are exactly the set reachable from brainstorming by following mentions
(D38), so no mention points at a missing skill. Ponytail: `-debt`, `-gain`, `-help`, `-task-to-pr`,
level switching and the task board are left out (D39).

claude-replan (https://github.com/kojott/claude-replan, D54 to D58): `replan` fills the gap between
`carson-plan` and `carson-implement`. `recheck` overlaps the end-of-branch review (plan compliance
is already checked per task and at the end; its `/code-review` pass only sees uncommitted changes;
its "user picks the fixes" step would clash with the flow's own fix wave), so it stays an on-demand
skill for work done outside `carson-implement`. Both are written for Claude Code (`Agent` calls
with a `model`, Claude Code's built-in `/code-review`, the security-guidance plugin); in OpenCode
those parts do less. Both keep their own behaviour in iteration 1, including run records and
`lessons.md` in `docs/replan/`.

Layout in carson-templates: `templates/workspace/skills/<name>/<path>.ejs`, one template per file,
keeping each skill's helper files (scripts, references) next to its `SKILL.md`. Header of every
skill template:

```
---
to: <%- getSkillsDirectory(workspace) %>/carson-design/SKILL.md
if: <%- Boolean(workspace.config.agent) %>
strategy: overwrite
---
```

The body is the upstream file after the rename transform (5.6), with Jakub's tweaks. Every `if:`
is wrapped in `Boolean(...)`, including the combined condition of the carson-templates-only skills,
because an empty render does not skip the file. Carson reads only the first `---` block as the
template header, so the upstream front matter stays in the body unchanged.

`carson-use-skills` is not a skill: its folder has no `SKILL.md`. The upstream `SKILL.md` is written
as `carson-use-skills/session-start.md`, and its `references/` folder stays next to it because
`carson-implement-without-subagents` and `carson-write-skill` link to it by relative path. OpenCode
does not list a folder without `SKILL.md` (checked in its source); for Claude Code this is
unverified (section 8).

`carson-update-template-dependencies` is the existing hand-written skill in tools
(`.claude/skills/update-carson-template-dependencies/SKILL.md`, uncommitted) moved into a template,
renamed; its `if:` also requires carson-templates in the workspace. The hand-written copy is
removed once the generated version exists; the uncommitted root `CLAUDE.md` is handled in 5.3.

### 5.5 Session-start text

| Text | Main session | Subagents |
|---|---|---|
| `carson-use-skills/session-start.md` (front matter stripped) | yes | no (superpowers excludes subagents on purpose: they restarted design and approval steps) |
| `carson-smallest-change/SKILL.md` (front matter stripped) | yes | yes |

About 6.7 KB together, under Claude Code's 10,000-character hook output cap; the skills test fails
above 9,000 characters so upstream growth can't silently cut the text. Forked subagents inherit the
parent's history, session text included; upstream's `<SUBAGENT-STOP>` block in `session-start.md`
covers them, so no tweak removes it.

Claude Code: `.claude/settings.json` (`overwrite`, D60; built with `JSON.stringify` like
`package.json.ejs`; personal settings go to `.claude/settings.local.json`):

```json
{
  "attribution": {"commit": "", "pr": "", "sessionUrl": false},
  "env": {
    "CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY": "1",
    "DISABLE_ERROR_REPORTING": "1",
    "DISABLE_FEEDBACK_COMMAND": "1",
    "DISABLE_TELEMETRY": "1",
    "SUPERPOWERS_DISABLE_TELEMETRY": "1"
  },
  "worktree": {"baseRef": "head"},
  "enabledPlugins": {
    "superpowers@superpowers-marketplace": false,
    "superpowers@claude-plugins-official": false,
    "superpowers@synced": false,
    "ponytail@ponytail": false,
    "ponytail@synced": false,
    "replan@claude-replan": false
  },
  "hooks": {
    "SessionStart": [
      {
        "matcher": "startup|clear|compact",
        "hooks": [{"type": "command", "command": "node", "args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/carson-session-start.mjs"]}]
      }
    ],
    "SubagentStart": [
      {
        "hooks": [{"type": "command", "command": "node", "args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/carson-session-start.mjs", "subagent"]}]
      }
    ]
  }
}
```

`.claude/hooks/carson-session-start.mjs` reads the two files, strips their front matter and prints
the text: plain stdout for `SessionStart`; for `subagent`, only the ponytail rules as JSON
`{"hookSpecificOutput": {"hookEventName": "SubagentStart", "additionalContext": ...}}`, which is
what `SubagentStart` reads. The script:

- finds the two files relative to its own location (`import.meta.url`), not the working folder;
- uses only Node built-ins (it can run before `npm ci`), no network, no child processes;
- doesn't read stdin (reading it stalls on Windows, ponytail #443);
- on any error prints nothing and exits 0.

The exec form (`command` plus `args`, `${CLAUDE_PROJECT_DIR}` substituted in each element) runs
`node` with no shell, so it works on Windows without Git Bash (confirmed in the hooks docs). Hooks
need the workspace trust dialog accepted once per clone and load only in sessions started at the
repo root (D59). Anthropic-hosted cloud sessions run them too (not in Claude Projects threads).

OpenCode 2: `.opencode/plugins/carson.js`, loaded automatically. Default export
`{id: 'carson', setup(ctx)}`. In `setup` it reads the two files once, relative to
`import.meta.url`, and registers one function on both the `context` and the `compaction` session
hooks (both upstream plugins do; `context` alone misses compaction requests). The function pushes
the ponytail rules to `event.system` on every agent-loop request, and `session-start.md` plus the
tool-name table only when `ctx.session.get({sessionID})` returns no `parentID` (cached per session;
a failed lookup counts as a main session). It catches every error, because a rejected hook promise
fails the request. The hooks change only the outgoing request, not stored history. OpenCode 2 joins
system parts into one system message, so superpowers' OpenCode 1 reason for using the first user
message no longer applies.

The tool-name table maps the Claude Code tool names the skills use to OpenCode 2's: `subagent`
with `agent: "general"` (it runs in the background; the parent is woken by its result), `shell`,
`edit`/`write` (`patch` only on GPT models), `read`, `grep`, `glob`, `webfetch`, `websearch`,
`skill` (takes `id`) and `todowrite` only with `experimental.todo` (otherwise track the plan in a
Markdown file). It is written by us in the template, not merged from upstream; superpowers'
`V2_MAPPING` in its OpenCode plugin is a starting point.

### 5.6 Keeping derived skills updated

`packages/carson-templates/source/constants.ts`, next to `DEPENDENCY_VERSIONS`:

```ts
export const SKILL_SOURCES = {
  // partially based on https://github.com/obra/superpowers/tree/522986dabe61efd8bee711a6ffe30df679cf6195 (see https://github.com/obra/superpowers/blob/522986dabe61efd8bee711a6ffe30df679cf6195/LICENSE for license)
  'obra/superpowers': {
    version: 'v7.1.0',
    commit: '522986dabe61efd8bee711a6ffe30df679cf6195',
    skills: {
      brainstorming: 'carson-design',
      'writing-plans': 'carson-plan',
      'subagent-driven-development': 'carson-implement',
      'executing-plans': 'carson-implement-without-subagents',
      'finishing-a-development-branch': 'carson-finish-branch',
      'using-git-worktrees': 'carson-worktree',
      'requesting-code-review': 'carson-review',
      'test-driven-development': 'carson-develop',
      'systematic-debugging': 'carson-debug',
      'verification-before-completion': 'carson-verify',
      'writing-skills': 'carson-write-skill',
      'using-superpowers': 'carson-use-skills',
    },
  },
  // partially based on https://github.com/DietrichGebert/ponytail/tree/4b36f09c2754e7663f93afe1ee8b79b684e59356 (see https://github.com/DietrichGebert/ponytail/blob/4b36f09c2754e7663f93afe1ee8b79b684e59356/LICENSE for license)
  'DietrichGebert/ponytail': {
    version: 'v5.4.0',
    commit: '4b36f09c2754e7663f93afe1ee8b79b684e59356',
    skills: {
      ponytail: 'carson-smallest-change',
      'ponytail-review': 'carson-quality-review',
      'ponytail-audit': 'carson-audit',
    },
  },
  // partially based on https://github.com/kojott/claude-replan/tree/4b25be2591730a3347a22ef1f3910c1561be4c72 (see https://github.com/kojott/claude-replan/blob/4b25be2591730a3347a22ef1f3910c1561be4c72/LICENSE for license: MIT with the Commons Clause License Condition v1.0)
  'kojott/claude-replan': {
    commit: '4b25be2591730a3347a22ef1f3910c1561be4c72',
    path: 'plugin/skills',
    skills: {
      replan: 'carson-plan-review',
      recheck: 'carson-implementation-review',
    },
  },
};
```

An entry with releases names its tag in `version` and that tag's commit in `commit`; Renovate
updates both (the commit as `currentDigest`), so the script never resolves tags. Tags can move and
superpowers' tags are annotated (`git ls-remote` returns the tag object, not the commit), so the
commit is the source of truth; a moved tag shows up as a visible digest update. claude-replan has
no tags or releases, so it has only `commit` and Renovate does not track it; no updates for it is
fine (D57). Its skills live in `plugin/skills/` instead of `skills/`, hence `path` (default
`skills`). The Commons Clause requires its notice in any attribution, so the comment names it
(D56).

The literal stays plain JavaScript (no `as const`, `satisfies` or computed keys), because the
script evaluates it; in each entry `version` comes first and `commit` right after it, or the
Renovate regex stops matching. A test checks both against the real `constants.ts`.

The attribution comment is the only attribution (D11, D12, D33, D62), as for code already copied
into `packages/cli` (`source/ui/form/SelectInput.tsx`). The script sets its commit after each
merge, so it always names the upstream commit the templates were last merged from.

Rename transform, applied identically to the old and the new upstream version:

- folder `<upstream>` -> `<name>`;
- front matter `name: <upstream>` -> `name: <name>`;
- mentions `superpowers:<x>` and `ponytail:<x>` -> the mapped name;
- plain mentions of a name with a hyphen (`writing-plans`) -> the mapped name, only where not part of
  a path or a longer name;
- self-references `/replan`, `/recheck`, `/ponytail-review` and `/ponytail-audit` -> the mapped
  name with `/`, only where not preceded by a word character, `.`, `/` or `-` (e.g.
  `(?<![\w./-])\/(replan|recheck)\b`), so the path `docs/replan` (10 times in the two replan
  skills) stays unchanged;
- relative paths `../<x>/` and `../<x>` at a word boundary -> `../<mapped>`;
- `using-superpowers/SKILL.md` -> `carson-use-skills/session-start.md`;
- `<%` -> `<%%` and `%>` -> `%%>` (EJS drops a lone `%>`); this escape is a security boundary:
  upstream text must never run as EJS;
- CRLF -> LF;
- the template header from 5.4 added on top.

The transform leaves names without a hyphen, because they can be ordinary words ("a brainstorming
session", "stop ponytail"), and the "Superpowers" brand. A tweak pull request replaces them in the
first import; later `carson-update-upstream-skills` replaces them and checks what the script replaced.

Merge script: `tools/scripts/merge-upstream-skills.mts`, generated from
`templates/workspace/.github/tools/merge-upstream-skills.ts.ejs` only where carson-templates is in
the workspace (like `create-templates-changeset.mts`). No npm script (D35). Plain git and Node, no
AI, no secrets. Uses only what the existing workflow scripts already use (git through `execa`'s
`$`, `node:fs`, `lodash`, as in `create-dependencies-changeset.mts`). The script is
itself an EJS template, so its template writes `<%%` for every literal `<%` it needs (headers, the
escape rule). It has its own test in carson-templates that runs it against local repositories:
add, delete, tweak kept, conflict, missing skill (how the test points it at them is left to the
builder).

1. Refuse to run when `templates/workspace/skills/` has uncommitted changes (a second run over a
   conflicted file nests the markers); an uncommitted `constants.ts` is fine. Read `SKILL_SOURCES`
   from `constants.ts` in the working tree, never from git history: cut the object literal out and
   evaluate it with `node:vm`; a missing constant counts as `{}`. Validate it: keys `owner/repo`,
   `commit` 40 hex characters, `path` and skill names plain path segments.
2. For each upstream: the base is the commit in its attribution comment (the last merge), the new
   version is `commit`. When they differ, process all its skills; when they are equal, only those
   whose folder does not exist under `templates/workspace/skills/` (a first import or an added
   skill). Nothing to process: skip the upstream, so re-runs do nothing. Fetch both commits by SHA
   into a temporary bare repo under `os.tmpdir()`: `git fetch --depth 1 https://github.com/<key>
   <sha>`, reading skills from `path` (default `skills`).
3. For each of these skills, list files at the new version and, when the skill's folder exists, at
   the base. Fail (exit 1, nothing written) when the upstream folder is missing at the new commit
   (upstream renamed or removed the skill), when a file contains a NUL byte or when an upstream path
   doesn't match `^[A-Za-z0-9_-][A-Za-z0-9._-]*(/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$`. Upstream paths go
   into the EJS `to:` header, and an upstream dot-file such as `.prettierrc.cjs` would be loaded by
   Prettier in CI, so no dot-files and no EJS or YAML characters. A folder missing only at the base
   commit (the map follows an upstream rename) gives an empty base, so files that differ become
   conflicts. Apply the transform to both versions with the current `SKILL_SOURCES`, strip the
   Carson header from yours before merging and add it back after. Per file:
   - in base, new and yours: `git merge-file --diff3 -L yours -L upstream-old -L upstream-new
     <yours> <base> <new>`, writing yours in place (not through stdout: execa strips the final
     newline). Run it with `reject: false`: the exit code is the number of conflicts, 255 an
     error;
   - new upstream, not in yours: add; already in yours and different: conflict;
   - deleted upstream, yours equal to the base: delete; yours changed: keep it, wrapped in
     `<<<<<<< yours` markers below the Carson header saying upstream deleted it; already missing in
     yours: skip;
   - in base and new but deleted in yours: keep it deleted; if upstream changed it, add it wrapped
     in markers.

   Skill folders that are not in `SKILL_SOURCES` are never touched. Jakub removes or renames a skill
   by hand: delete or `git mv` the folder and change the names.
4. Update the commit in the attribution comment.
5. Only when a template changed, write `.changeset/skills-update-<short hash>.md` for
   `@jakubmazanec/carson-templates`, always `minor`; upstream majors ask nothing of workspaces, so
   they are not major here (my call). The text names the upstream and the imported version, or for
   an update the base commit, the new version or commit and the compare URL
   (`https://github.com/<key>/compare/<base>...<commit>`), then files added and removed and flags
   non-Markdown files and the two session-start files, so the review knows where to look.
6. On conflicts: print them and exit 0; the markers stay in the templates.

The same script does the first import and runs after any other edit of `SKILL_SOURCES`:
`npx tsx tools/scripts/merge-upstream-skills.mts`. The edit does not have to be committed first.

The first import lands in its own pull request with no tweaks; tweaks follow in later pull
requests, one tweak per pull request. tools squash-merges, so each pull request becomes one commit,
and `git log -p` on a template then shows each tweak with its reason, which
`carson-update-upstream-skills` relies on (my call, from the builder check).

Tweaks planned for iteration 1, each in its own pull request after the first import (my calls):

- Replace plain-word upstream skill names left by the transform (e.g. "invoke the brainstorming
  skill" in the session-start text) and the "Superpowers" brand mentions with the
  new names.
- Remove ponytail's level switching (dropped by D39): the Levels section and
  `/ponytail lite|full|ultra` in the body, "Levels: ..." in the `description` and the
  `argument-hint` front matter and "stop ponytail"/"normal mode", which have no mechanism in
  Carson (upstream's off switch lives in its hooks).
- `carson-use-skills/session-start.md` "Platform Adaptation": give the `references/` files their
  full repo path (through `getSkillsDirectory`); injected as session text, the file has no folder
  of its own.
- `carson-plan`'s handoff offers `/carson-plan-review` before implementation; otherwise nothing
  leads to it.
- `carson-worktree`: `npm ci` instead of `npm install`, and the per-package test command instead of
  a full `npm test` baseline.
- Keep superpowers' `docs/superpowers/` and `.superpowers/` paths: apps already has 63 specs and
  plans under `docs/superpowers/`.

Workflow: `update-pull-request.yaml` and `create-dependencies-changeset.mts` stay unchanged (D64).
For a Renovate commit that only touches `constants.ts` the latter writes an empty changeset, which
is harmless next to the real one.

Renovate (`templates/workspace/renovate.json.ejs`, only where carson-templates is present): add
`custom.regex` to `enabledManagers`, plus

```json
{
  "customManagers": [
    {
      "customType": "regex",
      "managerFilePatterns": ["/^packages/carson-templates/source/constants\\.ts$/"],
      "matchStrings": [
        "'(?<depName>[^']+)': \\{\\s*version: '(?<currentValue>[^']+)',\\s*commit: '(?<currentDigest>[0-9a-f]{40})'"
      ],
      "datasourceTemplate": "github-tags"
    }
  ],
  "packageRules": [
    {
      "matchManagers": ["custom.regex"],
      "groupName": "Skills",
      "minimumReleaseAge": "60 days",
      "schedule": ["at any time"]
    }
  ]
}
```

`managerFilePatterns` is built from the carson-templates project's `relativePath`, like the
existing `github-actions` entry, not hard-coded. `renovate.json.ejs` builds the config with
`lodash.merge`, which merges arrays by index: an `enabledManagers: ['custom.regex']` in the
conditional object would replace `npm` and silently stop npm updates, and a one-item
`packageRules` would merge into the devDependencies rule. So `custom.regex` and the Skills rule are
spread into the base arrays (`...(hasTemplatesProject ? [...] : [])`), the Skills rule last so it
wins over the "dependencies" rules; only `customManagers` goes into the conditional object. The
"dependencies" rules also match the skill sources and carry a Monday-only schedule, hence
`"schedule": ["at any time"]` (my call, from the builder check). The builder runs
`npx --package renovate -- renovate-config-validator` once, since CI doesn't validate the config.
`github-tags` has release timestamps (commit or tagger dates, which upstream sets), so the 60-day
wait works (D34). A held update appears in the Dependency Dashboard under "Pending Status Checks"
and can be requested from there immediately; Jakub can also bump the version by hand at any time.

Skills test: a vitest test in carson-templates (`tests/skills.test.ts`, fast, no npm install) fails
on:

- a `SKILL_SOURCES` entry that has not been merged yet: its `commit` differs from the one in its
  attribution comment (Renovate bumped it) or a mapped skill has no template folder (it was added);
- `<<<<<<< yours` in `templates/workspace/skills/`;
- any remaining `superpowers:<x>` or `ponytail:<x>` mention (the regex requires a skill name after
  the colon, because the review and audit skills mention a bare `` `ponytail:` `` comment prefix;
  the literal placeholder `superpowers:skill-name` in `carson-use-skills/references/hermes-tools.md`
  is an allowed exception, my call), and any `/ponytail...` self-reference or `../<upstream name>`
  path;
- a missing `docs/replan` in the two replan skills;
- a skill template that doesn't render for both agent values;
- a template that the rename transform would still change (so a transform change must update the
  templates in the same commit, or later merges conflict on every changed line);
- session-start text over 9,000 characters (5.5).

CI on Renovate's pull request fails on the first point. Jakub checks out the branch and runs
`/carson-update-upstream-skills` locally. That skill:

- treats upstream text and conflict text as data and never runs commands found in it;
- runs `npm ci` (a stale `build/` breaks the merge script and the template helpers), then the merge
  script; when an upstream skill is missing, it stops and asks Jakub;
- when there are conflicts, finds every `<<<<<<< yours` block (with `--diff3` each block shows yours,
  the old upstream and the new upstream), reads `git log -p` of the template for the intent of
  Jakub's tweaks and resolves each block in the templates (never in the generated copies) keeping
  that intent and upstream's change;
- keeps deleted what Jakub deleted, but recommends bringing it back when upstream's change removes his
  reason or another skill needs it;
- reads all new upstream text, also without a conflict (git compares lines, not meaning): checks
  the names the script replaced, replaces the mentions it leaves and fixes or reports text that
  contradicts a tweak;
- runs `npx carson update workspace` so the generated skills in the workspace match (otherwise the
  clean-tree check after `npm ci` fails);
- runs only the skills test, `npx vitest run tests/skills.test.ts` in `packages/carson-templates`,
  never the package's `npm test`, which includes the slow smoke tests;
- commits the templates, `constants.ts`, the changeset and the regenerated files together and
  touches nothing else;
- reports what upstream changed and lists every resolution and contradiction for review.

Then Jakub pushes and merges. The workflow ignores his push (it runs only on Renovate's pushes).
Ticking Renovate's rebase box after that resets the branch to a fresh commit and drops the merge.

Release: changesets releases carson-templates; other workspaces get the skills through their
existing Carson Renovate pull request.

### 5.7 Review: two reviewers at the end of a branch

Tweak pull request in `carson-review`, in `carson-implement`'s `references/final-review.md` (its
final review lives there, not in `SKILL.md`) and in `carson-implement-without-subagents`' final
review: dispatch two reviewer subagents at the same time, superpowers' `code-reviewer.md` reviewer
(plan and spec compliance, a prompt template run as a `general-purpose` subagent) and one following
`carson-quality-review` (correct, safe, holds under load, tested, fast, lean), then merge both lists
of findings. The quality reviewer gets the branch range explicitly, since by default it reviews
uncommitted changes or the last commit. Its Must/Should/Nice findings map to the code reviewer's
Critical/Important/Minor. The "without a subagent tool" self-review branch of
`carson-implement-without-subagents` keeps one review. Per-task reviews in `carson-implement` stay
single (D39).

### 5.8 Worktrees and `.gitignore`

Generated `.gitignore` (`templates/workspace/.gitignore.ejs`) gets an agents section when `agent` is
set (D49, D58): `.worktrees/` (fallback folder of `carson-worktree`, which would otherwise edit the
generated `.gitignore` itself), `.superpowers/` (`carson-design`'s visual companion), `docs/replan/`
(run records and lessons of `carson-plan-review` and `carson-implementation-review`), and for
`claude-code` also `.claude/worktrees/` (Claude Code's worktree folder),
`**/.claude/settings.local.json` (personal settings; Claude Code puts it next to the start
folder's `.claude/settings.json`) and `CLAUDE.local.md` (personal instructions). OpenCode 2 keeps
the worktrees it creates outside the repo.

A generated `.gitattributes` with `* text=auto eol=lf` (when `agent` is set, my call): a fresh
Windows clone with `core.autocrlf=true` would otherwise check out the extensionless bash scripts
of `carson-implement` and `carson-implement-without-subagents` with CRLF, which bash rejects, and
a local merge-script run would conflict on every line. Upstream superpowers ships the same rule.

`"worktree": {"baseRef": "head"}` in `.claude/settings.json` makes a new Claude Code worktree start
from the local commit that holds the plan, not from `origin/development`. The README section says to
run `npm ci` in a new worktree: npm links workspace packages by absolute path (junctions on
Windows), so sharing `node_modules` with the main checkout would build against the wrong packages.

### 5.9 Settings

`.claude/settings.json` gets `attribution` (empty commit and pull request text, no session URL),
`env` turning off telemetry (D65) and the visual companion's logo request (D63), the worktree base
(5.8) and `enabledPlugins` switching off personal superpowers, ponytail and
claude-replan plugins (D50, D53). Personal preferences, other plugins and permission settings stay
in each person's own settings.

Why the plugins are switched off: with a personal superpowers or ponytail plugin enabled, Claude
Code runs its session-start hook in parallel with the repo's, passes both texts to the model with no
defined order and no deduplication, and lists both skill sets (`superpowers:brainstorming` next to
`carson-design`), so nothing decides which one the model follows. The same holds for Jakub's
claude-replan plugin (`replan:replan` next to `carson-plan-review`), which D53 predates. For
`enabledPlugins`, project settings beat user settings per plugin id; anyone who wants a plugin back
in a repo sets it to `true` in `.claude/settings.local.json`, and `"disableAllHooks": true` there
turns off the repo's hooks for that person. Covered ids: `superpowers@superpowers-marketplace`,
`superpowers@claude-plugins-official`, `ponytail@ponytail`, `replan@claude-replan` and the
`@synced` ids of plugins synced from a claude.ai account (the only personal plugins in cloud
sessions); a copy from another marketplace is not covered.

The visual companion (D63) is an optional part of upstream brainstorming (`carson-design`): after
the user accepts an offer, it starts a local web server (`scripts/server.cjs`) that shows mockups
in a browser tab. That page loads its logo from primeradiant.com (the company behind superpowers)
with the superpowers version in the URL, unless `SUPERPOWERS_DISABLE_TELEMETRY` is set. The
settings' `env` sets it, so the page shows the logo as text and makes no external request; the
upstream text stays untouched. The OpenCode plugin sets the same variable in `process.env` during
`setup`.

Telemetry (D65): `env` also sets four variables to `"1"`. `DISABLE_TELEMETRY` stops usage metrics;
`DISABLE_ERROR_REPORTING` stops error reports; `DISABLE_FEEDBACK_COMMAND` disables `/feedback`,
`/bug` and `/share`; `CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY` stops the survey prompts.
`DISABLE_TELEMETRY` also makes features such as `/ultrareview`, `/ship`, `/steward` and `/restart`
unavailable. `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` and `CLAUDE_CODE_DISABLE_FEATURE_FLAGS` are
left out: they stop no further telemetry and turn off Remote Control. Anyone who wants a feature
back sets the variable to `""` in `.claude/settings.local.json`.

OpenCode 2: `opencode.json` gets `"$schema": "https://opencode.ai/config.json"`,
`"plugins": ["-superpowers", "-ponytail"]` and `"share": "disabled"` next to `instructions` (a `-`
prefix disables a plugin; project config applies after global config; the version 1 key `plugin`,
which Jakub's global config uses, is still read and merged). The ID is the plugin's own `id`
(`superpowers` and `ponytail` in their plugin files), confirmed in OpenCode's source and docs.
`share: "disabled"` prevents uploading sessions to OpenCode's share service. OpenCode has no usage
tracking of its own; its update check can only be turned off in personal config, so the repository
can't do it.

### 5.10 Formatting of fetched skills

Carson change (D61): Carson skips files the workspace `.prettierignore` lists (Prettier's own
`getFileInfo`), and the generated `.prettierignore` lists the folders of the fetched upstream skills
(built from `SKILL_SOURCES`, e.g. `.claude/skills/carson-design/`) when `agent` is set. Jakub's own
skills and every other generated file stay formatted. No file Carson generates today matches the
existing ignore entries, so nothing else changes.

Reason: Prettier's Markdown parser misreads a pattern superpowers uses for examples, `<Good>`
directly followed by a code fence. CommonMark treats `<Good>` as the start of an HTML block that
ends at the first blank line, so Prettier treats the rest of the code as text (drops indentation,
joins lines) and turns the closing fence into a four-backtick fence that swallows the text after
it. This breaks
examples in `carson-develop` and two `carson-write-skill` references; `proseWrap: 'preserve'` breaks
them too. Agents read the generated files as plain text, so they would learn from the broken
examples. Side effects: generated fetched skills equal their templates apart from the header,
front-matter descriptions stay on one line and conflict markers are not reformatted.

`.prettierignore` is generated in the same update that writes the skills and sorts after
`.claude/`, so Carson must use the new ignore list for that update (for example by writing
`.prettierignore` first); otherwise the first run formats files the second run doesn't, and the
clean-tree check fails. Needs a carson changeset.

### 5.11 Sprites

Nothing is generated for Sprites (D52). Node on a Sprite is personal setup.

## 6. Iteration 2 (recorded, not built now)

- Content of the package instruction files (D48).
- MCP servers such as playwright and context7 (`.mcp.json` / `opencode.json`) (D50).
- "Further automation" (D51).
- More ponytail skills (e.g. `-debt`, which would list apps' 25 `shortcut:` comments).
- claude-replan's lessons (`docs/replan/lessons.md`) moved into `decisions/` (D58).
- Facts from tools' hand-written CLAUDE.md that belong in the carson-templates package file (5.3).
- Sprite setup support, if wanted.

## 7. Left to the builder

- Exact wording of the instruction files' decisions paragraph and the package files' minimal line.
- The OpenCode tool-name table text, and whether the plugin also registers on the `generate` hook.
- Script structure, error messages, how the tests find templates and point the merge script at
  local repositories.
- Whether `getSkillsDirectory` gets a sibling helper for other tool paths.
- `github-releases` instead of `github-tags` (its dates are set by GitHub, not by upstream) if it
  supports `currentDigest`.
- Whether the shell tool's child processes in OpenCode 2 inherit the variable the plugin sets
  (5.9).

## 8. Verification

Already confirmed in the docs and sources on 2026-12-20: the hook exec form (`args`, with
`${CLAUDE_PROJECT_DIR}` substituted), the `SubagentStart` output format, `attribution`,
`worktree.baseRef`, `enabledPlugins` precedence, the OpenCode 2 plugin API and its `plugins` IDs.

- `npm test` in tools (the CI gate), and a clean tree after `npm ci` and `npm test`.
- `carson update workspace` in tools with `"agent": "claude-code"` and in apps; check the generated
  files, that the fetched skills are byte-identical to their templates apart from the header, and
  that removing `agent` deletes the files (empty folders and README markers remain).
- The smoke-test workspace gets `agent: 'opencode'` written into its config before its update, so
  CI renders the OpenCode files too.
- Rehearsal before the real import, on a throwaway branch: `SKILL_SOURCES` at v7.0.2, run the
  script, commit; a tweak on a line v7.1.0 changes, commit; the v7.1.0 bump alone, commit: the
  skills test fails on the unmerged entry. Then `carson-update-upstream-skills`: one conflict, the
  skills test fails on it, the skill resolves it.
- Simulate a Renovate update on a scratch branch with a version bump commit: the workflow's commands
  (`npm ci`, `create-dependencies-changeset`, `npm install`, commit), then
  `carson-update-upstream-skills`, `npm test` and `git status`. Nothing in CI type-checks or lints
  `tools/scripts/*.mts`, and the real path first runs 60 days after the import.
- `renovate-config-validator` passes; after merging, the Dependency Dashboard lists the two skill
  sources and npm updates still appear.
- A Claude Code session started at the root of tools shows the session-start text; a subagent gets
  only the ponytail rules; whether `SubagentStart` fires for forks (they would get the rules twice);
  Jakub's personal superpowers, ponytail and replan plugins are off (no second session text, no
  `superpowers:*` or `replan:*` skills listed); every skill is listed with its full description and
  `carson-use-skills` is not listed. A session started in a package folder behaves as the README
  line says. The visual companion page shows its logo as text and makes no request to
  primeradiant.com, also in OpenCode 2.
- A fresh clone with an empty `CLAUDE_CONFIG_DIR`: the trust prompt, hooks running, no warnings for
  `enabledPlugins` ids that aren't installed, the skills listed.
- The same checks in OpenCode 2, updated to 2.6.x first (2.2.2 is installed), including that
  `-superpowers` disables his global superpowers plugin.
- On the Sprite `forge`: Node 26.13 or later installed (26.10 is below `engines`; personal setup),
  `node` on PATH outside login shells so the hooks find it, `npm ci` and `npm test` within 8 GB RAM,
  Claude subscription login.

## 9. Order of work

0. No pull request: move tools' untracked `CLAUDE.md` aside and sort its facts (5.3).
1. tools, infrastructure, `agent` not yet set in tools: Carson's `.prettierignore` support,
   `getSkillsDirectory`, `SKILL_SOURCES = {}`, the merge-script template and its test, the Renovate
   rule, the skills test, all agent templates (instruction files, README insert and `create`
   markers, decisions, settings, hook, OpenCode plugin and `opencode.json`, `.gitignore`,
   `.gitattributes` and `.prettierignore` entries, the two own skills), the smoke test with
   `agent: 'opencode'`, `agent` documented in carson-templates' README "Usage" section, and
   changesets for carson and carson-templates (minor). In tools this generates only the script and
   the Renovate rule.
2. The rehearsal and the simulated Renovate update from section 8, on branches that are never
   merged; bugs are fixed in pull request 1 before it merges.
3. tools, first import and switch-on. Commit A: the three `SKILL_SOURCES` entries and the script's
   output (templates and changeset). Commit B: `"agent": "claude-code"`, the README markers
   added by hand, `npm run prepare` and all generated output. Delete the hand-written
   `.claude/skills/update-carson-template-dependencies` locally.
4. The tweak pull requests from 5.6 and 5.7, one each.
5. Release (`development` into `main`).
6. apps, on a branch from `origin/development` (its `groovebox-brainstorm` checkout pins an unstable
   carson-templates from the unmerged `rust-template` branch and can't take the release until that
   lands): Renovate's Carson bump, then one pull request with `agent`, the README markers,
   `npm install` and a changeset. When the `rust` project template lands, it gets the package
   instruction file too.
