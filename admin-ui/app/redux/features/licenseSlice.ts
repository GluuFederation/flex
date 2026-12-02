import { createSlice } from '@reduxjs/toolkit'
import reducerRegistry from 'Redux/reducers/ReducerRegistry'

const initialState = {
  isLicenseValid: false,
  islicenseCheckResultLoaded: false,
  isLoading: false,
  isConfigValid: null,
  error: '',
  errorSSA: '',
  generatingTrialKey: false,
  isNoValidLicenseKeyFound: false,
  isUnderThresholdLimit: true,
  isMauCheckFailed: false,
  isLicenseUnusable: false,
  isValidatingFlow: false,
}

const licenseSlice = createSlice({
  name: 'license',
  initialState,
  reducers: {
    checkLicensePresent: (state, _action) => {
      state.islicenseCheckResultLoaded = false
      state.isMauCheckFailed = false
      state.isLicenseUnusable = false
    },
    checkUserLicenseKeyResponse: (state, action) => {
      if (action.payload?.success) {
        state.isLicenseValid = action.payload.success
        state.error = ''
      } else {
        state.error = action.payload.responseMessage
      }
    },
    checkLicensePresentResponse: (state, action) => {
      if (typeof action.payload?.isLicenseValid === 'boolean') {
        state.isLicenseValid = action.payload.isLicenseValid
      }
      state.islicenseCheckResultLoaded = true
    },
    checkLicenseConfigValid: (_state, _action) => {},
    checkLicenseConfigValidResponse: (state, action) => {
      state.isConfigValid = action.payload || false
    },
    uploadNewSsaToken: (state, _action) => {
      state.isLoading = true
      state.errorSSA = ''
    },
    uploadNewSsaTokenResponse: (state, action) => {
      state.isLoading = false
      state.errorSSA = action?.payload
    },
    generateTrialLicense: (state) => {
      state.generatingTrialKey = true
    },
    generateTrialLicenseResponse: (state, _action) => {
      state.generatingTrialKey = false
    },
    retrieveLicenseKeyResponse: (state, action) => {
      state.isLoading = false
      state.isNoValidLicenseKeyFound = action.payload.isNoValidLicenseKeyFound
    },
    checkThresholdLimit: (state, action) => {
      state.isUnderThresholdLimit = action.payload.isUnderThresholdLimit
      state.isLoading = false
    },
    setMauCheckFailed: (state, action) => {
      state.isMauCheckFailed = action.payload
      state.isLoading = false
    },
    setLicenseUnusable: (state, action) => {
      state.isLicenseUnusable = action.payload
      state.isLoading = false
    },
    setValidatingFlow: (state, action) => {
      state.isValidatingFlow = action.payload.isValidatingFlow
    },
    setLicenseError: (state, action) => {
      state.error = action.payload
    },
    resetLicenseForNewSsa: (state) => {
      state.isLoading = true
      state.error = ''
    },
  },
})

export const {
  checkLicensePresent,
  checkUserLicenseKeyResponse,
  checkLicensePresentResponse,
  checkLicenseConfigValid,
  checkLicenseConfigValidResponse,
  uploadNewSsaToken,
  uploadNewSsaTokenResponse,
  generateTrialLicense,
  generateTrialLicenseResponse,
  retrieveLicenseKeyResponse,
  checkThresholdLimit,
  setMauCheckFailed,
  setLicenseUnusable,
  setValidatingFlow,
  setLicenseError,
  resetLicenseForNewSsa,
} = licenseSlice.actions

export default licenseSlice.reducer
reducerRegistry.register('licenseReducer', licenseSlice.reducer)
