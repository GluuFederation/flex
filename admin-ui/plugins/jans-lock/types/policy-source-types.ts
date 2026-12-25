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

export type PolicySourceDialogState = {
  step: 'form' | 'confirm' | 'delete'
  source: LockPolicySource
  original: LockPolicySource | null
}

export type PolicySourceDialogProps = {
  source: LockPolicySource
  original: LockPolicySource | null
  registeredUris: string[]
  onSubmit: (source: LockPolicySource) => void
  onClose: () => void
}
