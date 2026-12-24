/**
 * App Reducers
 */
import authReducer from '../features/authSlice'
import { reducer as initReducer } from '../features/initSlice'
import logoutReducer from '../features/logoutSlice'
import licenseReducer from '../features/licenseSlice'
import toastReducer from '../features/toastSlice'
import cedarPermissionsReducer from '../features/cedarPermissionsSlice'
import sessionReducer from '../features/sessionSlice'
import { reducer as scopeReducer } from '../features/scopeSlice'
import { reducer as webhookReducer } from '../features/webhookSlice'

const appReducers = {
  authReducer,
  initReducer,
  logoutReducer,
  licenseReducer,
  toastReducer,
  cedarPermissions: cedarPermissionsReducer,
  sessionReducer,
  scopeReducer,
  webhookReducer,
}

export default appReducers
