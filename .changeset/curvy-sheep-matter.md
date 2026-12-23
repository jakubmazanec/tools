---
'@jakubmazanec/carson-templates': minor
---

New workspace setting `agent` (`"claude-code"` or `"opencode"`) generates instruction files, the
`carson-*` skills, session-start text and settings for AI coding agents. Workspaces containing this
package also get `tools/scripts/merge-upstream-skills.mts`, a workflow step and a Renovate rule that
keep skills derived from upstream projects updated.
