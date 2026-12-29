<!-- header -->
<div align="center">

# @jakubmazanec/carson-templates

Collection of Carson templates.
</div>
<!-- header -->

## Installation

```sh
npm install @jakubmazanec/carson-templates
```

<!-- prerequisites -->

#### Prerequisites

- Node.js 26 or later
- TypeScript 6 or later

<!-- prerequisites -->

## Usage

A workspace uses these templates when its `.carson/workspace.json` names one of them in `template`;
`npx carson update workspace` then generates the workspace files.

```json
{
  "template": "@jakubmazanec/carson-templates:workspace",
  "agent": "claude-code"
}
```

### AI agents

The optional `agent` setting generates files for an AI coding agent. Without it, no agent files are
generated. Any other name makes `npx carson update workspace` fail.

| Generated          | `"claude-code"`                                                               | `"opencode"`                                |
| ------------------ | ----------------------------------------------------------------------------- | ------------------------------------------- |
| Instruction files  | `CLAUDE.md` at the root and in each project                                   | `AGENTS.md` at the root and in each project |
| Skills             | `.claude/skills/carson-*`                                                     | `.opencode/skills/carson-*`                 |
| Session-start text | hooks in `.claude/settings.json` and `.claude/hooks/carson-session-start.mjs` | plugin `.opencode/plugins/carson.js`        |
| Settings           | `.claude/settings.json`                                                       | `opencode.json`                             |

Both values also generate a "Development" section in the root `README.md` (between
`<!-- development -->` markers), `decisions/template.md` and entries in `.gitignore`,
`.prettierignore` and `.gitattributes`. New workspaces get the
`<!-- development --><!-- development -->` markers; an existing README needs the marker pair added
once by hand, because without the markers Carson silently writes nothing there.

Start Claude Code at the repository root. It loads project settings and hooks only from the folder
where the session starts.

The generated `.claude/settings.json` turns off the personal superpowers, ponytail and replan
plugins, because they would add their own session-start text next to the repository's. Put personal
settings in `.claude/settings.local.json`: setting one of those plugins to `true` there turns it
back on, and `"disableAllHooks": true` turns off the repository's hooks.

The generated settings also turn off telemetry, error reports and feedback surveys, which makes some
Claude Code features unavailable. To undo one of these, set its variable from `env` in
`.claude/settings.json` to `""` in `.claude/settings.local.json`.

Removing `agent` deletes the generated files at the next update. Empty folders and the README
markers stay.

A workspace that contains `@jakubmazanec/carson-templates` also gets the command
`npx tsx tools/scripts/merge-upstream-skills.mts` and a Renovate rule, whether or not `agent` is
set. Renovate opens a pull request when an upstream project of the derived skills has a new version.
The upstream changes are then merged by hand, with the `carson-update-upstream-skills` skill or the
command.

## Documentation

See [API reference](./docs) for auto-generated documentation.

## Contributing

If you want to contribute, see [CONTRIBUTING](./CONTRIBUTING.md) for details.

## License

This package is licensed under the MIT license. See [LICENSE](./LICENSE.md) for details.
