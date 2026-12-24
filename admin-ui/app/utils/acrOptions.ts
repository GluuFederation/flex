import { SIMPLE_PASSWORD_AUTH } from '@/constants'
import type { Deployment } from 'JansConfigApi'
import type { DropdownOption, ScriptOption } from './types'

export const AGAMA_ACR_PREFIX = 'agama_'

export const getLaunchableFlows = (deployment: Deployment): string[] => {
  const details = deployment?.details
  const flows = details?.flowsError
  if (!flows) return []
  const noDirectLaunch = new Set(details.projectMetadata?.noDirectLaunch ?? [])
  return Object.entries(flows)
    .filter(([flow, error]) => !error && !noDirectLaunch.has(flow))
    .map(([flow]) => flow)
}

export const buildAgamaFlowsArray = (agamaList: Deployment[]): string[] => {
  if (!Array.isArray(agamaList)) return []
  return agamaList.flatMap((deployment) =>
    getLaunchableFlows(deployment).map((flow) => `${AGAMA_ACR_PREFIX}${flow}`),
  )
}

export const buildDropdownOptions = (
  filteredScripts: ScriptOption[],
  agamaFlows: string[],
): DropdownOption[] => {
  return [
    { label: `${SIMPLE_PASSWORD_AUTH} (builtin)`, value: SIMPLE_PASSWORD_AUTH },
    ...filteredScripts
      .map((s) => ({ label: `${s.key} (script)`, value: s.key }))
      .sort((a, b) => a.value.localeCompare(b.value)),
    ...agamaFlows
      .map((flow) => ({ label: `${flow} (agama)`, value: flow }))
      .sort((a, b) => a.value.localeCompare(b.value)),
  ]
}
