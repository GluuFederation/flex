const SESSION_STATES = ['authenticated', 'unauthenticated'] as const
export const [AUTHENTICATED_SESSION_STATE] = SESSION_STATES

type SessionAttributes = {
  auth_user: string
  remote_ip: string
  client_id: string
  acr_values: string
  sid?: string
  [key: string]: string | undefined
}

export type Session = {
  id?: string
  userDn?: string
  authenticationTime: string
  state: SessionState
  sessionState?: string
  sessionAttributes: SessionAttributes
  expirationDate?: Date | string
  permissionGrantedMap?: Record<string, boolean>
}

export type SessionDetailPageProps = {
  row: Session
}

export type SessionState = (typeof SESSION_STATES)[number]

export type MutationCallbacks = {
  onSuccess?: () => void
  onError?: (error: Error) => void
}

export type AuditContext = {
  userinfo: { inum?: string; name?: string } | null | undefined
  client_id: string | undefined
}

// Constants
export const DOC_CATEGORY = 'sessions' as const
