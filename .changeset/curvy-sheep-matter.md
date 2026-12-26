---
'@jakubmazanec/carson-templates': minor
---

New workspace setting `agent` (`"claude-code"` or `"opencode"`) generates instruction files, the
`carson-*` skills, session-start text and settings for AI coding agents. Workspaces containing this
package also get a Renovate rule that tracks the upstream projects of the derived skills and
`tools/scripts/merge-upstream-skills.mts`, which merges their changes into the skill templates.
