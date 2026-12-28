import type { TFunction } from 'i18next'
import {
  filterPolicySources,
  getPolicySourceValidationSchema,
  isHttpsUri,
  redactUri,
  toLockPolicySources,
} from 'Plugins/jans-lock/helper'

const t = ((key: string) => key) as TFunction

const PAYMENTS = { policyStoreUri: 'https://example.org/stores/payments.cjar', enabled: true }
const HR = { policyStoreUri: 'https://example.org/stores/hr.json', enabled: false }

describe('toLockPolicySources', () => {
  it('reads the registered sources from the response', () => {
    expect(toLockPolicySources({ sources: [PAYMENTS, HR], loaded: null })).toEqual([PAYMENTS, HR])
  })

  it.each([
    [{ enabled: false }],
    [{ policyStoreUri: '', enabled: false }],
    [{ policyStoreUri: '  ', enabled: true }],
    [null],
  ])('leaves out the empty source %j', (source) => {
    expect(toLockPolicySources({ sources: [source, HR] })).toEqual([HR])
  })

  it.each([[undefined], [{}], [{ sources: null }]])('returns no sources for %j', (response) => {
    expect(toLockPolicySources(response)).toEqual([])
  })
})

describe('filterPolicySources', () => {
  it.each([
    ['', 'all', [PAYMENTS, HR]],
    [' PAYMENTS ', 'all', [PAYMENTS]],
    ['', 'enabled', [PAYMENTS]],
    ['', 'disabled', [HR]],
    ['payments', 'disabled', []],
  ])('filters by "%s" and status %s', (pattern, status, expected) => {
    expect(filterPolicySources([PAYMENTS, HR], pattern, status)).toEqual(expected)
  })
})

describe('isHttpsUri', () => {
  it.each([
    ['https://example.org/a.cjar', true],
    ['HTTPS://example.org/a.cjar', true],
    ['http://example.org/a.cjar', false],
    ['file:///opt/a.cjar', false],
    ['example.org/a.cjar', false],
    ['https://', false],
    ['', false],
    ['https://localhost:8443/a.cjar?token=a%20b#top', true],
    ['https://user:pass@example.org/a.cjar', true],
    ['https://10.0.0.5/a.json', true],
    ['https://[2001:db8::1]:8443/a.json', true],
    ['https://example.org/bücher.json', true],
    ['https:example.org/a.cjar', false],
    ['https:/example.org/a.cjar', false],
    ['https://example.org/my store.cjar', false],
    ['https://my_host/a.cjar', false],
    ['https://example.org/a|b', false],
    ['https://example.org/{id}.cjar', false],
    ['https://bücher.example/a', false],
    ['https://example.org/%zz', false],
  ])('%s -> %s', (uri, expected) => {
    expect(isHttpsUri(uri)).toBe(expected)
  })
})

describe('redactUri', () => {
  it('drops credentials, query and fragment', () => {
    expect(redactUri('https://user:pass@example.org:8443/a.cjar?token=abc#top')).toBe(
      'https://example.org:8443/a.cjar',
    )
  })

  it('returns nothing readable for an invalid URI', () => {
    expect(redactUri('token=abc')).toBe('')
  })
})

describe('getPolicySourceValidationSchema', () => {
  const schema = getPolicySourceValidationSchema(t, [HR.policyStoreUri])

  const errorFor = async (policyStoreUri: string) => {
    try {
      await schema.validate({ policyStoreUri, enabled: true })
      return null
    } catch (error) {
      return (error as Error).message
    }
  }

  it.each([
    ['', 'messages.lock_field_required'],
    ['   ', 'messages.lock_field_required'],
    ['http://example.org/a.cjar', 'messages.lock_https_uri_invalid'],
    [HR.policyStoreUri, 'messages.lock_policy_source_exists'],
    [` ${HR.policyStoreUri} `, 'messages.lock_policy_source_exists'],
    [PAYMENTS.policyStoreUri, null],
  ])('"%s" -> %s', async (uri, expected) => {
    expect(await errorFor(uri)).toBe(expected)
  })
})
