export type LockPolicySource = {
  policyStoreUri: string
  enabled: boolean
}

export type PolicySourceChange = {
  request: () => Promise<LockPolicySource | object | void>
  action: string
  source: LockPolicySource
  message: string
  successKey: string
  errorKey: string
}

export type PolicySourceState = {
  source?: LockPolicySource
}
