import * as Yup from 'yup'
import type { JsonNode } from 'JansConfigApi'
import { REGEX_HTTPS_URI } from '@/utils/regex'
import type { LockPolicySource } from '../types'

export const toLockPolicySources = (response: JsonNode | undefined): LockPolicySource[] => {
  const sources = response?.sources
  if (!Array.isArray(sources)) return []
  return sources
    .map((source: Partial<LockPolicySource> | null) => ({
      policyStoreUri: source?.policyStoreUri ?? '',
      enabled: source?.enabled === true,
    }))
    .filter(({ policyStoreUri }) => policyStoreUri.trim() !== '')
}

export const filterPolicySources = (
  sources: LockPolicySource[],
  pattern: string,
  status: string,
): LockPolicySource[] => {
  const needle = pattern.trim().toLowerCase()
  return sources.filter(
    ({ policyStoreUri, enabled }) =>
      policyStoreUri.toLowerCase().includes(needle) &&
      (status === 'all' || enabled === (status === 'enabled')),
  )
}

export const isHttpsUri = (value: string): boolean => REGEX_HTTPS_URI.test(value)

export const getPolicySourceValidationSchema = (registeredUris: string[]) =>
  Yup.object({
    policyStoreUri: Yup.string()
      .trim()
      .required('messages.lock_field_required')
      .test('https-uri', 'messages.lock_https_uri_invalid', isHttpsUri)
      .notOneOf(registeredUris, 'messages.lock_policy_source_exists'),
    enabled: Yup.boolean(),
  })
