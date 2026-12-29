import {type Workspace} from '@jakubmazanec/carson';

import {getAgentFiles} from './getAgentFiles.js';

export function getSkillsDirectory(workspace: Workspace | Workspace<false>) {
  return getAgentFiles(workspace).skillsDirectory;
}
