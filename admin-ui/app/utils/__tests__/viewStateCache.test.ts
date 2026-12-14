import { forgetViewState, getViewState, setViewState } from '@/utils/viewStateCache'

describe('forgetViewState', () => {
  it('drops the tabs, search and filters of that page and the pages under it', () => {
    const forgotten = [
      'tabs:/saml:one|two',
      'toolbar:/admin/saml:search',
      'toolbar:/admin/saml/identity-providers:filter:status',
    ]
    const kept = ['tabs:/scim:one|two', 'toolbar:/admin/saml-extra:search']
    ;[...forgotten, ...kept].forEach((key) => setViewState(key, 'x'))

    forgetViewState('/saml')

    expect(forgotten.map(getViewState)).toEqual([undefined, undefined, undefined])
    expect(kept.map(getViewState)).toEqual(['x', 'x'])
  })

  it('keeps the state of the page that is already open', () => {
    window.history.pushState({}, '', '/admin/auth-server/scopes')
    setViewState('toolbar:/admin/auth-server/scopes:search', 'openid')

    forgetViewState('/auth-server/scopes')

    expect(getViewState('toolbar:/admin/auth-server/scopes:search')).toBe('openid')
    window.history.pushState({}, '', '/')
  })
})
