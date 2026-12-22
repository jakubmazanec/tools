import {type Workspace} from '@jakubmazanec/carson';

import {AGENT_FILES} from './constants.js';

export function getInstructionsFile(workspace: Workspace | Workspace<false>) {
  let {agent} = workspace.config;

  if (typeof agent !== 'string' || !Object.hasOwn(AGENT_FILES, agent)) {
    throw new Error(
      `Unknown agent "${String(agent)}" in .carson/workspace.json; use "claude-code" or "opencode".`,
    );
  }

  return AGENT_FILES[agent]!.instructionsFile;
}
