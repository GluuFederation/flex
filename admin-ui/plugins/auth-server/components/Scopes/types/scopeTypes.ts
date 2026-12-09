import type { Scope, ScopeAttributes } from 'JansConfigApi'
import type { JsonValue } from '@/routes/Apps/Gluu/types/common'

export type { Scope }

export type ExtendedScopeAttributes = ScopeAttributes & {
  spontaneousClientId?: string | null | undefined
}

export type ScopeClient = {
  inum: string
  displayName?: string
  dn?: string
  [key: string]: JsonValue | undefined
}

export type ExtendedScope = Scope & {
  clients?: ScopeClient[]
  attributes?: ExtendedScopeAttributes
  spontaneousClientScopes?: string[]
}

export type ScopeWithClients = ExtendedScope

export type ScopeScript = {
  dn: string
  name: string
  inum?: string
  scriptType?: string
  enabled?: boolean
}

export type ScopeClaim = {
  dn: string
  name: string
  key?: string
  claimName?: string
  displayName?: string
}

export const EMPTY_SCOPE: Partial<ExtendedScope> = {
  claims: [],
  dynamicScopeScripts: [],
  defaultScope: false,
  attributes: {
    spontaneousClientId: undefined,
    spontaneousClientScopes: [],
    showInConfigurationEndpoint: false,
  },
}
