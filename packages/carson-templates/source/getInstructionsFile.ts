import {type Workspace} from '@jakubmazanec/carson';

import {getAgentFiles} from './getAgentFiles.js';

export function getInstructionsFile(workspace: Workspace | Workspace<false>) {
  return getAgentFiles(workspace).instructionsFile;
}
