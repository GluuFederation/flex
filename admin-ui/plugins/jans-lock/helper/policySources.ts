import * as Yup from 'yup'
import type { TFunction } from 'i18next'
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

const parseUri = (value: string): URL | null => {
  try {
    return new URL(value)
  } catch {
    return null
  }
}

export const isHttpsUri = (value: string): boolean => REGEX_HTTPS_URI.test(value)

export const redactUri = (value: string): string => {
  const uri = parseUri(value)
  return uri ? `${uri.protocol}//${uri.host}${uri.pathname}` : ''
}

export const getPolicySourceValidationSchema = (t: TFunction, registeredUris: string[]) =>
  Yup.object({
    policyStoreUri: Yup.string()
      .trim()
      .required(t('messages.lock_field_required'))
      .test('https-uri', t('messages.lock_https_uri_invalid'), isHttpsUri)
      .notOneOf(registeredUris, t('messages.lock_policy_source_exists')),
    enabled: Yup.boolean(),
  })
