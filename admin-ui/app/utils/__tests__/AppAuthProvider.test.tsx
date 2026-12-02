import React from 'react'
import { render, act, waitFor, fireEvent } from '@testing-library/react'
import { Provider } from 'react-redux'
import { combineReducers, configureStore } from '@reduxjs/toolkit'
import { AuthorizationServiceConfiguration } from '@openid/appauth'
import i18n from '@/i18n'
import AppAuthProvider from '../AppAuthProvider'
import authReducer from '@/redux/features/authSlice'
import licenseReducer, {
  checkLicensePresentResponse,
  setLicenseError,
  setMauCheckFailed,
  setLicenseUnusable,
  resetLicenseForNewSsa,
} from '@/redux/features/licenseSlice'
import { reducer as initReducer } from '@/redux/features/initSlice'
import cedarPermissionsReducer from '@/redux/features/cedarPermissionsSlice'
import toastReducer from '@/redux/features/toastSlice'
import sessionReducer from '@/redux/features/sessionSlice'
import { NO_VALID_ROLE } from '@/audit/messages'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import { auditLogoutLogs } from '@/redux/features/sessionSlice'

const LOGOUT_DELAY_MS = 3 * 1000

jest.mock('@/redux/api/backend-api', () => ({
  fetchActivePolicyStoreBytes: jest.fn().mockResolvedValue(undefined),
  fetchUserInformation: jest.fn().mockResolvedValue(-1),
}))

const rootReducer = combineReducers({
  authReducer,
  licenseReducer,
  initReducer,
  cedarPermissions: cedarPermissionsReducer,
  toastReducer,
  sessionReducer,
})

const buildStore = (licenseState: object = {}, authState: object = {}) =>
  configureStore({
    reducer: rootReducer,
    preloadedState: {
      licenseReducer: { ...licenseReducer(undefined, { type: '@@i' }), ...licenseState },
      authReducer: { ...authReducer(undefined, { type: '@@i' }), ...authState },
    } as never,
  })

const withRoles = (jansAdminUIRole: string | string[] | undefined) => ({
  userinfo: { inum: 'test-inum', jansAdminUIRole },
})

const renderProvider = (store = buildStore()) =>
  render(
    <Provider store={store}>
      <AppTestWrapper>
        <AppAuthProvider>
          <div data-testid="admin-content">Admin UI</div>
        </AppAuthProvider>
      </AppTestWrapper>
    </Provider>,
  )

describe('AppAuthProvider', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    window.history.replaceState({}, '', '/')
  })

  it('renders the redirect fallback and hides protected children while unauthenticated', () => {
    const { container, queryByTestId } = renderProvider()

    expect(container.querySelector('[aria-live="polite"]')).toBeInTheDocument()
    expect(queryByTestId('admin-content')).not.toBeInTheDocument()
  })

  it('shows the MAU-exceeded modal when the monthly active users pass the threshold', () => {
    const { getByText } = renderProvider(buildStore({ isUnderThresholdLimit: false }))

    expect(getByText(/monthly active users exceed/i)).toBeInTheDocument()
  })

  it('blocks sign-in with the MAU check error when the stat call fails', () => {
    const store = buildStore({ isConfigValid: true, isNoValidLicenseKeyFound: true })
    const { container, getByText, queryByTestId, queryByText } = renderProvider(store)

    act(() => {
      store.dispatch(setLicenseError('HTTP 401 Unauthorized'))
      store.dispatch(setMauCheckFailed(true))
      store.dispatch(checkLicensePresentResponse({ isLicenseValid: false }))
    })

    expect(getByText('Unable to Verify Monthly Active Users')).toBeInTheDocument()
    expect(getByText(/\(HTTP 401 Unauthorized\)/)).toBeInTheDocument()
    expect(queryByText(/free trial/i)).not.toBeInTheDocument()
    expect(container.querySelector('[aria-busy="true"]')).not.toBeInTheDocument()
    expect(queryByTestId('admin-content')).not.toBeInTheDocument()
  })

  it('blocks sign-in with the license-not-usable screen when the license cannot be used', () => {
    const store = buildStore({ isConfigValid: true })
    const { container, getByText, queryByTestId, queryByText } = renderProvider(store)

    act(() => {
      store.dispatch(setLicenseUnusable(true))
      store.dispatch(checkLicensePresentResponse({ isLicenseValid: false }))
    })

    expect(getByText(i18n.t('licenseNotUsableTitle'))).toBeInTheDocument()
    expect(getByText(i18n.t('licenseNotUsableDescription'))).toBeInTheDocument()
    expect(queryByText(/free trial/i)).not.toBeInTheDocument()
    expect(container.querySelector('[aria-busy="true"]')).not.toBeInTheDocument()
    expect(queryByTestId('admin-content')).not.toBeInTheDocument()
  })

  it('offers to reset the license and upload a new SSA from the license-not-usable screen', () => {
    const store = buildStore({ isConfigValid: true })
    const { getByRole } = renderProvider(store)
    const dispatchSpy = jest.spyOn(store, 'dispatch')

    act(() => {
      store.dispatch(setLicenseUnusable(true))
      store.dispatch(checkLicensePresentResponse({ isLicenseValid: false }))
    })
    fireEvent.click(getByRole('button', { name: i18n.t('licenseNotUsableAction') }))

    expect(dispatchSpy).toHaveBeenCalledWith(resetLicenseForNewSsa())
  })

  describe('a user without a valid Admin UI role', () => {
    beforeEach(() => jest.useFakeTimers())
    afterEach(() => jest.useRealTimers())

    it('logs out automatically once the grace period elapses', () => {
      const store = buildStore({}, withRoles([]))
      const dispatchSpy = jest.spyOn(store, 'dispatch')
      renderProvider(store)

      expect(dispatchSpy).not.toHaveBeenCalledWith(auditLogoutLogs({ message: NO_VALID_ROLE }))

      act(() => {
        jest.advanceTimersByTime(LOGOUT_DELAY_MS)
      })

      expect(dispatchSpy).toHaveBeenCalledWith(auditLogoutLogs({ message: NO_VALID_ROLE }))
    })

    it('logs out even when no toast is ever closed or displayed', () => {
      const store = buildStore({}, withRoles(undefined))
      const dispatchSpy = jest.spyOn(store, 'dispatch')
      renderProvider(store)

      act(() => {
        jest.advanceTimersByTime(LOGOUT_DELAY_MS)
      })

      expect(dispatchSpy).toHaveBeenCalledWith(auditLogoutLogs({ message: NO_VALID_ROLE }))
    })

    it('hides the protected children', () => {
      const { queryByTestId } = renderProvider(buildStore({}, withRoles([])))

      expect(queryByTestId('admin-content')).not.toBeInTheDocument()
    })

    it.each([
      ['an empty string', ''],
      ['a whitespace-only string', '   '],
      ['an array holding only an empty string', ['']],
      ['an array holding only whitespace', ['  ']],
    ])('treats %s as no role at all', (_label, jansAdminUIRole) => {
      const store = buildStore({}, withRoles(jansAdminUIRole))
      const dispatchSpy = jest.spyOn(store, 'dispatch')
      renderProvider(store)

      act(() => {
        jest.advanceTimersByTime(LOGOUT_DELAY_MS)
      })

      expect(dispatchSpy).toHaveBeenCalledWith(auditLogoutLogs({ message: NO_VALID_ROLE }))
    })

    it('keeps a user whose role list also contains an empty entry', () => {
      const store = buildStore({}, withRoles(['', 'api-admin']))
      const dispatchSpy = jest.spyOn(store, 'dispatch')
      renderProvider(store)

      act(() => {
        jest.advanceTimersByTime(LOGOUT_DELAY_MS * 3)
      })

      expect(dispatchSpy).not.toHaveBeenCalledWith(auditLogoutLogs({ message: NO_VALID_ROLE }))
    })

    it('never logs out a user that does have a role', () => {
      const store = buildStore({}, withRoles(['api-admin']))
      const dispatchSpy = jest.spyOn(store, 'dispatch')
      renderProvider(store)

      act(() => {
        jest.advanceTimersByTime(LOGOUT_DELAY_MS * 3)
      })

      expect(dispatchSpy).not.toHaveBeenCalledWith(auditLogoutLogs({ message: NO_VALID_ROLE }))
    })
  })

  describe('starting sign-in', () => {
    const signedInLicense = { isLicenseValid: true }
    let fetchFromIssuer: jest.SpyInstance

    beforeEach(() => {
      fetchFromIssuer = jest
        .spyOn(AuthorizationServiceConfiguration, 'fetchFromIssuer')
        .mockReturnValue(new Promise(() => undefined))
    })

    afterEach(() => fetchFromIssuer.mockRestore())

    it('starts sign-in in a new tab that has a session but no tokens', () => {
      renderProvider(
        buildStore(signedInLicense, {
          issuer: 'https://issuer.example.com',
          hasSession: true,
          userinfo_jwt: null,
        }),
      )

      expect(fetchFromIssuer).toHaveBeenCalledWith('https://issuer.example.com', expect.anything())
    })

    it('does not start sign-in when the tab already has its tokens', () => {
      renderProvider(
        buildStore(signedInLicense, {
          issuer: 'https://issuer.example.com',
          hasSession: true,
          userinfo_jwt: 'userinfo-jwt',
        }),
      )

      expect(fetchFromIssuer).not.toHaveBeenCalled()
    })

    it('waits on the Signed out screen instead of opening the login page after the session ended', () => {
      window.sessionStorage.setItem('sessionEnded', 'true')

      const { getByText, getByRole, queryByTestId } = renderProvider(
        buildStore(signedInLicense, { issuer: 'https://issuer.example.com' }),
      )

      expect(fetchFromIssuer).not.toHaveBeenCalled()
      expect(getByRole('heading', { name: i18n.t('sessionEndedMessage') })).toBeInTheDocument()
      expect(getByText(i18n.t('sessionEndedDescription'))).toBeInTheDocument()
      expect(getByRole('button', { name: i18n.t('signInAgain') })).toBeInTheDocument()
      expect(queryByTestId('admin-content')).not.toBeInTheDocument()
      expect(window.sessionStorage.getItem('sessionEnded')).toBeNull()
    })

    it('asks for the password again when the user clicks Sign in again', () => {
      window.sessionStorage.setItem('sessionEnded', 'true')
      const { getByRole } = renderProvider(
        buildStore(signedInLicense, { issuer: 'https://issuer.example.com' }),
      )

      act(() => {
        getByRole('button', { name: i18n.t('signInAgain') }).click()
      })

      expect(window.sessionStorage.getItem('forceLogin')).toBe('true')
    })

    it('keeps the sign-in in progress in this tab only', async () => {
      fetchFromIssuer.mockResolvedValue(
        new AuthorizationServiceConfiguration({
          authorization_endpoint: 'https://issuer.example.com/authorize',
          token_endpoint: 'https://issuer.example.com/token',
          revocation_endpoint: 'https://issuer.example.com/revoke',
        }),
      )

      renderProvider(buildStore(signedInLicense, { issuer: 'https://issuer.example.com' }))

      await waitFor(() =>
        expect(
          window.sessionStorage.getItem('appauth_current_authorization_request'),
        ).not.toBeNull(),
      )
      expect(Object.keys(window.localStorage).filter((key) => key.includes('appauth'))).toEqual([])
    })
  })

  describe('finishing sign-in', () => {
    beforeEach(() => {
      window.localStorage.setItem('issuer', 'https://issuer.example.com')
      window.history.replaceState({}, '', '/?code=auth-code&state=auth-state')
    })

    it('restarts sign-in once when this tab cannot finish the sign-in it returned from', async () => {
      renderProvider()

      await waitFor(() =>
        expect(window.sessionStorage.getItem('gluu.signInRestarted')).toBe('true'),
      )
    })

    it('shows an error instead of restarting a second time', async () => {
      window.sessionStorage.setItem('gluu.signInRestarted', 'true')
      const store = buildStore()

      renderProvider(store)

      await waitFor(() =>
        expect(store.getState().toastReducer).toMatchObject({
          showToast: true,
          type: 'error',
          message: i18n.t('messages.sign_in_incomplete'),
        }),
      )
    })
  })

  describe('a sign-out in another tab', () => {
    const signOutElsewhere = () => {
      window.localStorage.setItem('gluu.signedOutAt', String(Date.now() + 1000))
      act(() => {
        window.dispatchEvent(new StorageEvent('storage', { key: 'gluu.signedOutAt' }))
      })
    }

    it('sends a signed-in tab to the login page', () => {
      renderProvider(buildStore({}, { userinfo_jwt: 'userinfo-jwt' }))

      signOutElsewhere()

      expect(window.sessionStorage.getItem('forceLogin')).toBe('true')
    })

    it('leaves a tab that is not signed in alone', () => {
      renderProvider()

      signOutElsewhere()

      expect(window.sessionStorage.getItem('forceLogin')).toBeNull()
    })
  })
})
