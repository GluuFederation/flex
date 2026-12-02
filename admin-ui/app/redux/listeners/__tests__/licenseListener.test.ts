import { configureStore } from '@reduxjs/toolkit'
import { waitFor } from '@testing-library/react'
import { listenerMiddleware } from '../index'
import licenseReducer, {
  checkLicensePresent,
  checkLicenseConfigValid,
  uploadNewSsaToken,
  generateTrialLicense,
  resetLicenseForNewSsa,
  setLicenseUnusable,
} from '../../features/licenseSlice'
import authReducer from '../../features/authSlice'
import { reducer as initReducer } from '../../features/initSlice'
import {
  isLicenseActive,
  retrieveLicense,
  getTrialLicense,
  checkAdminuiLicenseConfig,
  adminuiPostSsa,
  getStat,
  licenseConfigDelete,
} from 'JansConfigApi'
import { setApiToken } from 'Orval'
import { fetchApiTokenWithDefaultScopes } from '../../api/backend-api'

jest.mock('JansConfigApi')
jest.mock('Orval', () => ({ setApiToken: jest.fn(), getApiToken: jest.fn(() => null) }))
jest.mock('../../api/backend-api')

import '../licenseListener'

const mockedFetchToken = fetchApiTokenWithDefaultScopes as jest.MockedFunction<
  typeof fetchApiTokenWithDefaultScopes
>
const mockedSetApiToken = setApiToken as jest.MockedFunction<typeof setApiToken>
const mockedIsLicenseActive = isLicenseActive as jest.MockedFunction<typeof isLicenseActive>
const mockedRetrieveLicense = retrieveLicense as jest.MockedFunction<typeof retrieveLicense>
const mockedGetTrialLicense = getTrialLicense as jest.MockedFunction<typeof getTrialLicense>
const mockedCheckConfig = checkAdminuiLicenseConfig as jest.MockedFunction<
  typeof checkAdminuiLicenseConfig
>
const mockedPostSsa = adminuiPostSsa as jest.MockedFunction<typeof adminuiPostSsa>
const mockedGetStat = getStat as jest.MockedFunction<typeof getStat>
const mockedLicenseConfigDelete = licenseConfigDelete as jest.MockedFunction<
  typeof licenseConfigDelete
>

const buildStore = () =>
  configureStore({
    reducer: { authReducer, licenseReducer, initReducer },
    middleware: (getDefault) => getDefault().prepend(listenerMiddleware.middleware),
  })

const license = () => store.getState().licenseReducer
const init = () => store.getState().initReducer
let store: ReturnType<typeof buildStore>

const ACTIVE_WITH_THRESHOLD = {
  success: true,
  responseObject: [{ name: 'mau_threshold', value: '100' }],
}

const NEW_API_ACTIVE_WITH_THRESHOLD = {
  success: true,
  responseObject: { mauThreshold: 100, isLicenseUsable: true },
}

describe('licenseListener', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockedFetchToken.mockResolvedValue({ access_token: 'tok' } as never)
    store = buildStore()
  })

  describe('Step 1: checkLicenseConfigValid (GET /isConfigValid)', () => {
    it('marks the config valid when the endpoint succeeds', async () => {
      mockedCheckConfig.mockResolvedValue({ success: true } as never)

      store.dispatch(checkLicenseConfigValid(undefined))

      await waitFor(() => expect(license().isConfigValid).toBe(true))
    })

    it('marks the config invalid when the endpoint reports failure', async () => {
      mockedCheckConfig.mockResolvedValue({ success: false } as never)

      store.dispatch(checkLicenseConfigValid(undefined))

      await waitFor(() => expect(license().isConfigValid).toBe(false))
    })

    it('marks the config invalid when the endpoint throws', async () => {
      mockedCheckConfig.mockRejectedValue(new Error('network'))

      store.dispatch(checkLicenseConfigValid(undefined))

      await waitFor(() => expect(license().isConfigValid).toBe(false))
      expect(init().isSessionExpired).toBe(false)
    })

    // A timed-out session must surface the timeout modal. Marking the config invalid here would
    // send the user to the SSA upload screen when all they need is to sign in again.
    it.each([401, 403])('reports a timeout rather than an invalid config on %i', async (status) => {
      mockedCheckConfig.mockRejectedValue({ response: { status } })

      store.dispatch(checkLicenseConfigValid(undefined))

      await waitFor(() => expect(init().isSessionExpired).toBe(true))
      expect(license().isConfigValid).toBeNull()
    })
  })

  describe('Step 2: uploadNewSsaToken (POST /ssa)', () => {
    it('fetches a token, forwards the access token and SSA JWT, and marks the config valid', async () => {
      mockedPostSsa.mockResolvedValue({ success: true } as never)

      store.dispatch(uploadNewSsaToken({ payload: { ssa: 'jwt-xyz' } } as never))

      await waitFor(() => expect(license().isConfigValid).toBe(true))
      expect(license().errorSSA).toBe('')
      // bootstrap + request-shape contract
      expect(mockedFetchToken).toHaveBeenCalled()
      expect(mockedSetApiToken).toHaveBeenCalledWith('tok')
      expect(mockedPostSsa).toHaveBeenCalledWith({ ssa: 'jwt-xyz' })
    })

    it('reports an invalid SSA and marks the config invalid when the upload fails', async () => {
      mockedPostSsa.mockResolvedValue({ success: false } as never)

      store.dispatch(uploadNewSsaToken({ payload: {} } as never))

      await waitFor(() => expect(license().errorSSA).toContain('Invalid SSA'))
      expect(license().isConfigValid).toBe(false)
    })

    it('marks the config invalid and stores the error when the upload throws', async () => {
      mockedPostSsa.mockRejectedValue(new Error('upload boom'))

      store.dispatch(uploadNewSsaToken({ payload: {} } as never))

      await waitFor(() => expect(license().errorSSA).toBe('upload boom'))
      expect(license().isConfigValid).toBe(false)
    })
  })

  describe('Step 3 + 3a: checkLicensePresent (GET /check then GET /api/v1/stat)', () => {
    it('marks the license valid and under threshold when active and MAU is below the limit', async () => {
      mockedIsLicenseActive.mockResolvedValue(ACTIVE_WITH_THRESHOLD as never)
      mockedGetStat.mockResolvedValue([{ monthly_active_users: 50 }] as never)

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isLicenseValid).toBe(true))
      expect(license().isUnderThresholdLimit).toBe(true)
      // the active-license path bootstraps a token before calling the stat endpoint
      expect(mockedFetchToken).toHaveBeenCalled()
      expect(mockedSetApiToken).toHaveBeenCalledWith('tok')
    })

    it('treats an empty stat response as under threshold', async () => {
      mockedIsLicenseActive.mockResolvedValue(ACTIVE_WITH_THRESHOLD as never)
      mockedGetStat.mockResolvedValue([] as never)

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isLicenseValid).toBe(true))
      expect(license().isUnderThresholdLimit).toBe(true)
    })

    it('flags over-threshold when MAU exceeds mau_threshold * 1.15', async () => {
      mockedIsLicenseActive.mockResolvedValue(ACTIVE_WITH_THRESHOLD as never)
      mockedGetStat.mockResolvedValue([{ monthly_active_users: 200 }] as never)

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isUnderThresholdLimit).toBe(false))
      expect(license().isLicenseValid).toBe(false)
    })

    it('blocks sign-in with the server error and no trial offer when the stat call fails', async () => {
      mockedIsLicenseActive.mockResolvedValue(ACTIVE_WITH_THRESHOLD as never)
      mockedGetStat.mockRejectedValue({
        response: { status: 400, data: { code: '400', message: 'HTTP 401 Unauthorized' } },
        message: 'Request failed with status code 400',
      })

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isMauCheckFailed).toBe(true))
      expect(license().error).toBe('HTTP 401 Unauthorized')
      expect(license().isNoValidLicenseKeyFound).toBe(false)
      expect(license().isLicenseValid).toBe(false)
      expect(license().islicenseCheckResultLoaded).toBe(true)
      expect(license().isValidatingFlow).toBe(false)
    })

    it('clears a previous stat failure when the license check runs again', async () => {
      mockedIsLicenseActive.mockResolvedValue(ACTIVE_WITH_THRESHOLD as never)
      mockedGetStat.mockRejectedValueOnce(new Error('stat boom'))
      store.dispatch(checkLicensePresent(undefined))
      await waitFor(() => expect(license().isMauCheckFailed).toBe(true))

      mockedGetStat.mockResolvedValueOnce([{ monthly_active_users: 10 }] as never)
      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isLicenseValid).toBe(true))
      expect(license().isMauCheckFailed).toBe(false)
    })

    it.each([
      ['missing', []],
      ['not a number', [{ name: 'mau_threshold', value: 'unlimited' }]],
    ])(
      'shows the no-valid-key state when the active license mau_threshold is %s',
      async (_label, responseObject) => {
        mockedIsLicenseActive.mockResolvedValue({ success: true, responseObject } as never)

        store.dispatch(checkLicensePresent(undefined))

        await waitFor(() => expect(license().isNoValidLicenseKeyFound).toBe(true))
        expect(license().islicenseCheckResultLoaded).toBe(true)
        expect(license().isValidatingFlow).toBe(false)
        expect(license().isLicenseValid).toBe(false)
        expect(license().isUnderThresholdLimit).toBe(true)
        expect(mockedGetStat).not.toHaveBeenCalled()
        expect(mockedRetrieveLicense).not.toHaveBeenCalled()
      },
    )
  })

  describe('Step 4: fetch, which activates on the server (GET /fetch)', () => {
    beforeEach(() => {
      mockedIsLicenseActive.mockResolvedValue({ success: false } as never)
    })

    it('treats a successful fetch as an activated license and validates MAU', async () => {
      mockedRetrieveLicense.mockResolvedValue(ACTIVE_WITH_THRESHOLD as never)
      mockedGetStat.mockResolvedValue([] as never)

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isLicenseValid).toBe(true))
      expect(license().isUnderThresholdLimit).toBe(true)
      expect(license().isNoValidLicenseKeyFound).toBe(false)
      expect(mockedGetStat).toHaveBeenCalled()
      expect(mockedIsLicenseActive).toHaveBeenCalledTimes(1)
    })

    it('uses the mau_threshold returned by fetch', async () => {
      mockedRetrieveLicense.mockResolvedValue({
        success: true,
        responseObject: [
          { name: 'other_field', value: '5' },
          { name: 'mau_threshold', value: '100' },
        ],
      } as never)
      mockedGetStat.mockResolvedValue([{ monthly_active_users: 110 }] as never)

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isLicenseValid).toBe(true))
      expect(license().isUnderThresholdLimit).toBe(true)
    })

    it('confirms an already-active license with /check and uses its threshold', async () => {
      mockedIsLicenseActive
        .mockResolvedValueOnce({ success: false } as never)
        .mockResolvedValueOnce(ACTIVE_WITH_THRESHOLD as never)
      mockedRetrieveLicense.mockResolvedValue({
        success: true,
        responseMessage: 'The license has been already activated.',
      } as never)
      mockedGetStat.mockResolvedValue([{ monthly_active_users: 50 }] as never)

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isLicenseValid).toBe(true))
      expect(license().isUnderThresholdLimit).toBe(true)
      expect(mockedIsLicenseActive).toHaveBeenCalledTimes(2)
    })

    it('shows the no-valid-key state when /check confirms the license without a mau_threshold', async () => {
      mockedIsLicenseActive
        .mockResolvedValueOnce({ success: false } as never)
        .mockResolvedValueOnce({ success: true, responseObject: [] } as never)
      mockedRetrieveLicense.mockResolvedValue({
        success: true,
        responseMessage: 'The license has been already activated.',
      } as never)

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isNoValidLicenseKeyFound).toBe(true))
      expect(license().isValidatingFlow).toBe(false)
      expect(license().isLicenseValid).toBe(false)
      expect(mockedGetStat).not.toHaveBeenCalled()
    })

    it('shows the no-valid-key state when a successful fetch cannot be confirmed as active', async () => {
      mockedRetrieveLicense.mockResolvedValue({
        success: true,
        responseObject: { licenseKey: 'key-123' },
      } as never)

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isNoValidLicenseKeyFound).toBe(true))
      expect(license().islicenseCheckResultLoaded).toBe(true)
      expect(license().isValidatingFlow).toBe(false)
      expect(license().isLicenseValid).toBe(false)
      expect(mockedGetStat).not.toHaveBeenCalled()
    })

    it('flags over-threshold using the mau_threshold returned by fetch', async () => {
      mockedRetrieveLicense.mockResolvedValue(ACTIVE_WITH_THRESHOLD as never)
      mockedGetStat.mockResolvedValue([{ monthly_active_users: 200 }] as never)

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isUnderThresholdLimit).toBe(false))
      expect(license().isLicenseValid).toBe(false)
    })

    it('shows the no-valid-key state when fetch reports failure', async () => {
      mockedRetrieveLicense.mockResolvedValue({ success: false } as never)

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isNoValidLicenseKeyFound).toBe(true))
      expect(license().islicenseCheckResultLoaded).toBe(true)
      expect(license().isValidatingFlow).toBe(false)
      expect(license().isLicenseValid).toBe(false)
      expect(mockedGetStat).not.toHaveBeenCalled()
    })

    it('shows the no-valid-key state and stores the error when fetch throws', async () => {
      mockedRetrieveLicense.mockRejectedValue({
        response: { status: 404, data: { responseMessage: 'No license found' } },
      })

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isNoValidLicenseKeyFound).toBe(true))
      expect(license().islicenseCheckResultLoaded).toBe(true)
      expect(license().isLicenseValid).toBe(false)
      expect(license().error).toBe('No license found')
    })

    it('routes to fetch when the license check itself throws', async () => {
      mockedIsLicenseActive.mockRejectedValue(new Error('isActive boom'))
      mockedRetrieveLicense.mockResolvedValue({ success: false } as never)

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isNoValidLicenseKeyFound).toBe(true))
      expect(mockedRetrieveLicense).toHaveBeenCalled()
    })
  })

  describe('new Agama Lab license API response ({ mauThreshold, isLicenseUsable })', () => {
    it('reads the MAU threshold from the license check', async () => {
      mockedIsLicenseActive.mockResolvedValue(NEW_API_ACTIVE_WITH_THRESHOLD as never)
      mockedGetStat.mockResolvedValue([{ monthly_active_users: 110 }] as never)

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isLicenseValid).toBe(true))
      expect(license().isUnderThresholdLimit).toBe(true)
      expect(mockedRetrieveLicense).not.toHaveBeenCalled()
    })

    it('flags over-threshold using the MAU threshold from the license check', async () => {
      mockedIsLicenseActive.mockResolvedValue(NEW_API_ACTIVE_WITH_THRESHOLD as never)
      mockedGetStat.mockResolvedValue([{ monthly_active_users: 116 }] as never)

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isUnderThresholdLimit).toBe(false))
      expect(license().isLicenseValid).toBe(false)
    })

    it('reads the MAU threshold from fetch without checking the license again', async () => {
      mockedIsLicenseActive.mockResolvedValue({ success: false } as never)
      mockedRetrieveLicense.mockResolvedValue(NEW_API_ACTIVE_WITH_THRESHOLD as never)
      mockedGetStat.mockResolvedValue([{ monthly_active_users: 50 }] as never)

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isLicenseValid).toBe(true))
      expect(license().isNoValidLicenseKeyFound).toBe(false)
      expect(mockedIsLicenseActive).toHaveBeenCalledTimes(1)
    })

    it('reads the MAU threshold from the trial without checking the license again', async () => {
      mockedGetTrialLicense.mockResolvedValue(NEW_API_ACTIVE_WITH_THRESHOLD as never)
      mockedGetStat.mockResolvedValue([{ monthly_active_users: 50 }] as never)

      store.dispatch(generateTrialLicense())

      await waitFor(() => expect(license().isLicenseValid).toBe(true))
      expect(mockedIsLicenseActive).not.toHaveBeenCalled()
    })

    it('blocks sign-in when the license check says the license is not usable', async () => {
      mockedIsLicenseActive.mockResolvedValue({
        success: true,
        responseObject: { mauThreshold: 100, isLicenseUsable: false },
      } as never)

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isLicenseUnusable).toBe(true))
      expect(license().isLicenseValid).toBe(false)
      expect(license().islicenseCheckResultLoaded).toBe(true)
      expect(license().isNoValidLicenseKeyFound).toBe(false)
      expect(mockedGetStat).not.toHaveBeenCalled()
      expect(mockedRetrieveLicense).not.toHaveBeenCalled()
    })

    it('blocks sign-in when fetch says the license is not usable', async () => {
      mockedIsLicenseActive.mockResolvedValue({ success: false } as never)
      mockedRetrieveLicense.mockResolvedValue({
        success: true,
        responseObject: { mauThreshold: 100, isLicenseUsable: false },
      } as never)

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isLicenseUnusable).toBe(true))
      expect(license().isLicenseValid).toBe(false)
      expect(mockedGetStat).not.toHaveBeenCalled()
    })

    it('blocks sign-in when the trial says the license is not usable', async () => {
      mockedGetTrialLicense.mockResolvedValue({
        success: true,
        responseObject: { mauThreshold: 100, isLicenseUsable: false },
      } as never)

      store.dispatch(generateTrialLicense())

      await waitFor(() => expect(license().isLicenseUnusable).toBe(true))
      expect(license().isLicenseValid).toBe(false)
      expect(license().generatingTrialKey).toBe(false)
      expect(mockedGetStat).not.toHaveBeenCalled()
    })

    it('blocks sign-in when fetch finds the license already active and /check says it is not usable', async () => {
      mockedIsLicenseActive
        .mockResolvedValueOnce({ success: false } as never)
        .mockResolvedValueOnce({
          success: true,
          responseObject: { mauThreshold: 100, isLicenseUsable: false },
        } as never)
      mockedRetrieveLicense.mockResolvedValue({
        success: true,
        responseMessage: 'The license has been already activated.',
      } as never)

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isLicenseUnusable).toBe(true))
      expect(license().isLicenseValid).toBe(false)
      expect(mockedIsLicenseActive).toHaveBeenCalledTimes(2)
      expect(mockedGetStat).not.toHaveBeenCalled()
    })

    it('blocks sign-in when the trial finds the license already active and /check says it is not usable', async () => {
      mockedGetTrialLicense.mockResolvedValue({ success: true } as never)
      mockedIsLicenseActive.mockResolvedValue({
        success: true,
        responseObject: { mauThreshold: 100, isLicenseUsable: false },
      } as never)

      store.dispatch(generateTrialLicense())

      await waitFor(() => expect(license().isLicenseUnusable).toBe(true))
      expect(license().isLicenseValid).toBe(false)
      expect(license().generatingTrialKey).toBe(false)
      expect(mockedGetStat).not.toHaveBeenCalled()
    })

    it('does not block sign-in when the response has no isLicenseUsable flag', async () => {
      mockedIsLicenseActive.mockResolvedValue({
        success: true,
        responseObject: { mauThreshold: 100 },
      } as never)
      mockedGetStat.mockResolvedValue([{ monthly_active_users: 50 }] as never)

      store.dispatch(checkLicensePresent(undefined))

      await waitFor(() => expect(license().isLicenseValid).toBe(true))
      expect(license().isLicenseUnusable).toBe(false)
    })

    it.each([
      ['missing', { isLicenseUsable: true }],
      ['not a number', { mauThreshold: 'unlimited', isLicenseUsable: true }],
    ])(
      'shows the no-valid-key state when the license check mauThreshold is %s',
      async (_label, responseObject) => {
        mockedIsLicenseActive.mockResolvedValue({ success: true, responseObject } as never)

        store.dispatch(checkLicensePresent(undefined))

        await waitFor(() => expect(license().isNoValidLicenseKeyFound).toBe(true))
        expect(license().isLicenseValid).toBe(false)
        expect(mockedGetStat).not.toHaveBeenCalled()
      },
    )
  })

  describe('Step 5: generateTrialLicense, which activates on the server (GET /trial)', () => {
    it('marks the license valid when the trial is activated under its MAU threshold', async () => {
      mockedGetTrialLicense.mockResolvedValue(ACTIVE_WITH_THRESHOLD as never)
      mockedGetStat.mockResolvedValue([{ monthly_active_users: 50 }] as never)

      store.dispatch(generateTrialLicense())

      await waitFor(() => expect(license().isLicenseValid).toBe(true))
      expect(license().isUnderThresholdLimit).toBe(true)
      expect(license().generatingTrialKey).toBe(false)
      expect(license().error).toBe('')
      expect(mockedIsLicenseActive).not.toHaveBeenCalled()
    })

    it('keeps the trial license invalid when MAU exceeds its threshold', async () => {
      mockedGetTrialLicense.mockResolvedValue(ACTIVE_WITH_THRESHOLD as never)
      mockedGetStat.mockResolvedValue([{ monthly_active_users: 200 }] as never)

      store.dispatch(generateTrialLicense())

      await waitFor(() => expect(license().isUnderThresholdLimit).toBe(false))
      expect(license().isLicenseValid).toBe(false)
      expect(license().generatingTrialKey).toBe(false)
    })

    it('keeps the trial license invalid and blocks sign-in when the stat call fails', async () => {
      mockedGetTrialLicense.mockResolvedValue(ACTIVE_WITH_THRESHOLD as never)
      mockedGetStat.mockRejectedValue({
        response: { status: 400, data: { code: '400', message: 'HTTP 401 Unauthorized' } },
      })

      store.dispatch(generateTrialLicense())

      await waitFor(() => expect(license().isMauCheckFailed).toBe(true))
      expect(license().isLicenseValid).toBe(false)
      expect(license().error).toBe('HTTP 401 Unauthorized')
      expect(license().generatingTrialKey).toBe(false)
    })

    it('reads the trial MAU threshold from /check when the trial response has none', async () => {
      mockedGetTrialLicense.mockResolvedValue({ success: true } as never)
      mockedIsLicenseActive.mockResolvedValue(ACTIVE_WITH_THRESHOLD as never)
      mockedGetStat.mockResolvedValue([{ monthly_active_users: 50 }] as never)

      store.dispatch(generateTrialLicense())

      await waitFor(() => expect(license().isLicenseValid).toBe(true))
      expect(mockedIsLicenseActive).toHaveBeenCalledTimes(1)
      expect(mockedGetStat).toHaveBeenCalled()
    })

    it('keeps the trial license invalid when no MAU threshold can be resolved', async () => {
      mockedGetTrialLicense.mockResolvedValue({ success: true } as never)
      mockedIsLicenseActive.mockResolvedValue({ success: false } as never)

      store.dispatch(generateTrialLicense())

      await waitFor(() => expect(license().isNoValidLicenseKeyFound).toBe(true))
      expect(license().isLicenseValid).toBe(false)
      expect(license().generatingTrialKey).toBe(false)
      expect(mockedGetStat).not.toHaveBeenCalled()
    })

    it('stores the server message and stops loading when the trial is not activated', async () => {
      mockedGetTrialLicense.mockResolvedValue({
        success: false,
        responseMessage: 'License is not activated.',
      } as never)

      store.dispatch(generateTrialLicense())

      await waitFor(() => expect(license().error).toBe('License is not activated.'))
      expect(license().isLicenseValid).toBe(false)
      expect(license().generatingTrialKey).toBe(false)
    })

    it('stops loading when the trial endpoint returns no body', async () => {
      mockedGetTrialLicense.mockResolvedValue(null as never)

      store.dispatch(generateTrialLicense())

      await waitFor(() => expect(license().islicenseCheckResultLoaded).toBe(true))
      expect(license().isLicenseValid).toBe(false)
      expect(license().generatingTrialKey).toBe(false)
      expect(license().error).toBe('')
    })

    it('stores the server message when the trial activation is rejected', async () => {
      mockedGetTrialLicense.mockRejectedValue({
        response: { status: 500, data: { responseMessage: 'License is not activated.' } },
      })

      store.dispatch(generateTrialLicense())

      await waitFor(() => expect(license().error).toBe('License is not activated.'))
      expect(license().isLicenseValid).toBe(false)
      expect(license().generatingTrialKey).toBe(false)
    })

    it('marks the license invalid when the trial endpoint throws', async () => {
      mockedGetTrialLicense.mockRejectedValue(new Error('trial boom'))

      store.dispatch(generateTrialLicense())

      await waitFor(() => expect(license().error).toBe('trial boom'))
      expect(license().isLicenseValid).toBe(false)
      expect(license().generatingTrialKey).toBe(false)
    })
  })

  describe('resetLicenseForNewSsa (DELETE /deleteConfig)', () => {
    it('clears the unusable license and asks for a new SSA when the reset succeeds', async () => {
      mockedLicenseConfigDelete.mockResolvedValue({ success: true } as never)
      store.dispatch(setLicenseUnusable(true))

      store.dispatch(resetLicenseForNewSsa())

      await waitFor(() => expect(license().isConfigValid).toBe(false))
      expect(license().isLicenseUnusable).toBe(false)
      expect(mockedLicenseConfigDelete).toHaveBeenCalledTimes(1)
    })

    it('keeps the unusable license screen with the reason when the reset fails', async () => {
      mockedLicenseConfigDelete.mockResolvedValue({
        success: false,
        responseMessage: 'reset failed',
      } as never)
      store.dispatch(setLicenseUnusable(true))

      store.dispatch(resetLicenseForNewSsa())

      await waitFor(() => expect(license().error).toBe('reset failed'))
      expect(license().isLicenseUnusable).toBe(true)
      expect(license().isConfigValid).toBeNull()
    })

    it('keeps the unusable license screen when the reset request throws', async () => {
      mockedLicenseConfigDelete.mockRejectedValue(new Error('network down'))
      store.dispatch(setLicenseUnusable(true))

      store.dispatch(resetLicenseForNewSsa())

      await waitFor(() => expect(license().error).toBe('network down'))
      expect(license().isLicenseUnusable).toBe(true)
    })

    it('sends one reset when the button is clicked again while a reset is running', async () => {
      mockedLicenseConfigDelete.mockResolvedValue({ success: true } as never)
      store.dispatch(setLicenseUnusable(true))

      store.dispatch(resetLicenseForNewSsa())
      store.dispatch(resetLicenseForNewSsa())

      await waitFor(() => expect(license().isConfigValid).toBe(false))
      expect(license().isLicenseUnusable).toBe(false)
      expect(mockedLicenseConfigDelete).toHaveBeenCalledTimes(1)
    })
  })
})
