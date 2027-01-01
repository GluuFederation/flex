import { useNavigate, NavigateOptions } from 'react-router-dom'
import { useCallback, useMemo } from 'react'

const configuredBasePath = process.env.BASE_PATH ?? '/admin/'

const APP_BASE_URL: string = configuredBasePath.endsWith('/')
  ? configuredBasePath
  : `${configuredBasePath}/`

const buildAppRootUrl = (origin: string = window.location.origin): string =>
  `${origin}${APP_BASE_URL}`

const LOGOUT_PATH = '/logout'

const PLUGIN_BASE_PATHS = {
  SAML: '/saml',
  HOME: '/home',
  USER_MANAGEMENT: '/user',
  AUTH_SERVER: '/auth-server',
  SERVICES: '/config',
  SCIM: '/scim',
  FIDO: '/fido',
  SMTP: '/smtp',
  JANS_LOCK: '/jans-lock',
  SCHEMA: '/attributes', // Schema uses /attributes as base
} as const

const ROUTES = {
  // ========== Plugin Base Paths ==========
  PLUGIN_BASE_PATHS,

  // ========== Home & Dashboard ==========
  HOME_DASHBOARD: `${PLUGIN_BASE_PATHS.HOME}/dashboard`,

  // ========== User Management Plugin ==========
  USER_MANAGEMENT: `${PLUGIN_BASE_PATHS.USER_MANAGEMENT}/usersmanagement`,
  USER_ADD: `${PLUGIN_BASE_PATHS.USER_MANAGEMENT}/usermanagement/add`,
  USER_EDIT: (id: string) =>
    `${PLUGIN_BASE_PATHS.USER_MANAGEMENT}/usermanagement/edit/${encodeURIComponent(id)}`,
  USER_EDIT_TEMPLATE: `${PLUGIN_BASE_PATHS.USER_MANAGEMENT}/usermanagement/edit/:id`,
  USER_VIEW: (id: string) =>
    `${PLUGIN_BASE_PATHS.USER_MANAGEMENT}/usermanagement/view/${encodeURIComponent(id)}`,
  USER_VIEW_TEMPLATE: `${PLUGIN_BASE_PATHS.USER_MANAGEMENT}/usermanagement/view/:id`,

  // ========== Admin Console Plugin ==========
  // Dashboard
  ADMIN_DASHBOARD: `${PLUGIN_BASE_PATHS.HOME}/dashboard`,
  ADMIN_HEALTH: `${PLUGIN_BASE_PATHS.HOME}/health`,
  ADMIN_LICENSE_DETAILS: `${PLUGIN_BASE_PATHS.HOME}/licenseDetails`,
  ADMIN_MAU_GRAPH: `${PLUGIN_BASE_PATHS.HOME}/maugraph`,
  ADMIN_SETTINGS: `${PLUGIN_BASE_PATHS.HOME}/settings`,
  ADMIN_MAPPING: `${PLUGIN_BASE_PATHS.HOME}/mapping`,
  ADMIN_POLICIES_LIST: `${PLUGIN_BASE_PATHS.HOME}/policies`,
  ADMIN_POLICIES_CREATE: `${PLUGIN_BASE_PATHS.HOME}/policies/create`,
  ADMIN_POLICIES_VIEW: (inum: string) =>
    `${PLUGIN_BASE_PATHS.HOME}/policies/${encodeURIComponent(inum)}`,
  ADMIN_POLICIES_VIEW_TEMPLATE: `${PLUGIN_BASE_PATHS.HOME}/policies/:inum`,
  ADMIN_POLICIES_EDIT: (inum: string) =>
    `${PLUGIN_BASE_PATHS.HOME}/policies/${encodeURIComponent(inum)}/edit`,
  ADMIN_POLICIES_EDIT_TEMPLATE: `${PLUGIN_BASE_PATHS.HOME}/policies/:inum/edit`,
  ADMIN_AUDIT_LOGS: `${PLUGIN_BASE_PATHS.HOME}/audit-logs`,

  // Assets
  ASSETS_LIST: `${PLUGIN_BASE_PATHS.HOME}/assets`,
  ASSET_ADD: `${PLUGIN_BASE_PATHS.HOME}/asset/add`,
  ASSET_EDIT: (inum: string) => `${PLUGIN_BASE_PATHS.HOME}/asset/edit/${encodeURIComponent(inum)}`,
  ASSET_EDIT_TEMPLATE: `${PLUGIN_BASE_PATHS.HOME}/asset/edit/:id`,
  ASSET_VIEW: (inum: string) => `${PLUGIN_BASE_PATHS.HOME}/asset/view/${encodeURIComponent(inum)}`,
  ASSET_VIEW_TEMPLATE: `${PLUGIN_BASE_PATHS.HOME}/asset/view/:id`,

  // Webhooks
  WEBHOOK_LIST: `${PLUGIN_BASE_PATHS.HOME}/webhook`,
  WEBHOOK_ADD: `${PLUGIN_BASE_PATHS.HOME}/webhook/add`,
  WEBHOOK_VIEW: (inum: string) =>
    `${PLUGIN_BASE_PATHS.HOME}/webhook/view/${encodeURIComponent(inum)}`,
  WEBHOOK_VIEW_TEMPLATE: `${PLUGIN_BASE_PATHS.HOME}/webhook/view/:id`,
  WEBHOOK_EDIT: (inum: string) =>
    `${PLUGIN_BASE_PATHS.HOME}/webhook/edit/${encodeURIComponent(inum)}`,
  WEBHOOK_EDIT_TEMPLATE: `${PLUGIN_BASE_PATHS.HOME}/webhook/edit/:id`,

  // Custom Scripts (shares admin base path)
  CUSTOM_SCRIPT_LIST: `${PLUGIN_BASE_PATHS.HOME}/scripts`,
  CUSTOM_SCRIPT_ADD: `${PLUGIN_BASE_PATHS.HOME}/script/new`,
  CUSTOM_SCRIPT_VIEW: (inum: string) =>
    `${PLUGIN_BASE_PATHS.HOME}/script/view/${encodeURIComponent(inum)}`,
  CUSTOM_SCRIPT_VIEW_TEMPLATE: `${PLUGIN_BASE_PATHS.HOME}/script/view/:id`,
  CUSTOM_SCRIPT_EDIT: (inum: string) =>
    `${PLUGIN_BASE_PATHS.HOME}/script/edit/${encodeURIComponent(inum)}`,
  CUSTOM_SCRIPT_EDIT_TEMPLATE: `${PLUGIN_BASE_PATHS.HOME}/script/edit/:id`,

  // ========== Schema / User Claims Plugin ==========
  ATTRIBUTES_LIST: `${PLUGIN_BASE_PATHS.SCHEMA}`,
  ATTRIBUTE_ADD: '/attribute/new',
  ATTRIBUTE_EDIT: (inum: string) => `/attribute/edit/${encodeURIComponent(inum)}`,
  ATTRIBUTE_EDIT_TEMPLATE: '/attribute/edit/:gid',
  ATTRIBUTE_VIEW: (inum: string) => `/attribute/view/${encodeURIComponent(inum)}`,
  ATTRIBUTE_VIEW_TEMPLATE: '/attribute/view/:gid',

  // ========== Auth Server Plugin ==========
  // Clients
  AUTH_SERVER_CLIENTS_LIST: `${PLUGIN_BASE_PATHS.AUTH_SERVER}/clients`,
  AUTH_SERVER_CLIENTS_LIST_WITH_SCOPE: (scopeInum: string) =>
    `${PLUGIN_BASE_PATHS.AUTH_SERVER}/clients?scopeInum=${encodeURIComponent(scopeInum)}`,
  AUTH_SERVER_CLIENT_ADD: `${PLUGIN_BASE_PATHS.AUTH_SERVER}/client/new`,
  AUTH_SERVER_CLIENT_EDIT: (inum: string) =>
    `${PLUGIN_BASE_PATHS.AUTH_SERVER}/client/edit/${encodeURIComponent(inum)}`,
  AUTH_SERVER_CLIENT_EDIT_TEMPLATE: `${PLUGIN_BASE_PATHS.AUTH_SERVER}/client/edit/:id`,
  AUTH_SERVER_CLIENT_VIEW: (inum: string) =>
    `${PLUGIN_BASE_PATHS.AUTH_SERVER}/client/view/${encodeURIComponent(inum)}`,
  AUTH_SERVER_CLIENT_VIEW_TEMPLATE: `${PLUGIN_BASE_PATHS.AUTH_SERVER}/client/view/:id`,

  // Scopes
  AUTH_SERVER_SCOPES_LIST: `${PLUGIN_BASE_PATHS.AUTH_SERVER}/scopes`,
  AUTH_SERVER_SCOPE_ADD: `${PLUGIN_BASE_PATHS.AUTH_SERVER}/scope/new`,
  AUTH_SERVER_SCOPE_EDIT: (inum: string) =>
    `${PLUGIN_BASE_PATHS.AUTH_SERVER}/scope/edit/${encodeURIComponent(inum)}`,
  AUTH_SERVER_SCOPE_EDIT_TEMPLATE: `${PLUGIN_BASE_PATHS.AUTH_SERVER}/scope/edit/:id`,
  AUTH_SERVER_SCOPE_VIEW: (inum: string) =>
    `${PLUGIN_BASE_PATHS.AUTH_SERVER}/scope/view/${encodeURIComponent(inum)}`,
  AUTH_SERVER_SCOPE_VIEW_TEMPLATE: `${PLUGIN_BASE_PATHS.AUTH_SERVER}/scope/view/:id`,

  // Configuration
  AUTH_SERVER_CONFIG_PROPERTIES: `${PLUGIN_BASE_PATHS.AUTH_SERVER}/config/properties`,
  AUTH_SERVER_CONFIG_KEYS: `${PLUGIN_BASE_PATHS.AUTH_SERVER}/config/keys`,
  AUTH_SERVER_CONFIG_LOGGING: `${PLUGIN_BASE_PATHS.AUTH_SERVER}/config/logging`,
  AUTH_SERVER_CONFIG_API: `${PLUGIN_BASE_PATHS.AUTH_SERVER}/config-api-configuration`,

  // SSA
  AUTH_SERVER_SSA_LIST: `${PLUGIN_BASE_PATHS.AUTH_SERVER}/config/ssa`,
  AUTH_SERVER_SSA_ADD: `${PLUGIN_BASE_PATHS.AUTH_SERVER}/config/ssa/new`,

  // Authentication
  AUTH_SERVER_AUTHN: `${PLUGIN_BASE_PATHS.AUTH_SERVER}/authn`,
  AUTH_SERVER_AUTHN_EDIT: (id: string) =>
    `${PLUGIN_BASE_PATHS.AUTH_SERVER}/authn/edit/${encodeURIComponent(id)}`,
  AUTH_SERVER_AUTHN_EDIT_TEMPLATE: `${PLUGIN_BASE_PATHS.AUTH_SERVER}/authn/edit/:id`,
  AUTH_SERVER_AUTHN_VIEW: (id: string) =>
    `${PLUGIN_BASE_PATHS.AUTH_SERVER}/authn/view/${encodeURIComponent(id)}`,
  AUTH_SERVER_AUTHN_VIEW_TEMPLATE: `${PLUGIN_BASE_PATHS.AUTH_SERVER}/authn/view/:id`,

  // Sessions
  AUTH_SERVER_SESSIONS: `${PLUGIN_BASE_PATHS.AUTH_SERVER}/sessions`,

  // Metrics
  AUTH_SERVER_METRICS: `${PLUGIN_BASE_PATHS.AUTH_SERVER}/metrics`,

  // Agama

  // ========== Services Plugin ==========
  SERVICES_CACHE: `${PLUGIN_BASE_PATHS.SERVICES}/cache`,
  SERVICES_PERSISTENCE: `${PLUGIN_BASE_PATHS.SERVICES}/persistence`,

  // ========== SAML Plugin ==========
  SAML_BASE: PLUGIN_BASE_PATHS.SAML,
  SAML_CONFIG: `${PLUGIN_BASE_PATHS.SAML}/config`,
  SAML_IDP_LIST: `${PLUGIN_BASE_PATHS.SAML}/identity-providers`,
  SAML_IDP_ADD: `${PLUGIN_BASE_PATHS.SAML}/identity-providers/add`,
  SAML_IDP_EDIT: `${PLUGIN_BASE_PATHS.SAML}/identity-providers/edit`,
  SAML_SP_LIST: `${PLUGIN_BASE_PATHS.SAML}/service-providers`,
  SAML_SP_ADD: `${PLUGIN_BASE_PATHS.SAML}/service-providers/add`,
  SAML_SP_EDIT: `${PLUGIN_BASE_PATHS.SAML}/service-providers/edit`,

  // ========== SCIM Plugin ==========
  SCIM_BASE: PLUGIN_BASE_PATHS.SCIM,

  // ========== FIDO Plugin ==========
  FIDO_BASE: `${PLUGIN_BASE_PATHS.FIDO}/configuration`,
  FIDO_METRICS: `${PLUGIN_BASE_PATHS.FIDO}/metrics`,
  FIDO_SECURITY_MONITOR: `${PLUGIN_BASE_PATHS.FIDO}/security-monitor`,

  // ========== SMTP Plugin ==========
  SMTP_BASE: `${PLUGIN_BASE_PATHS.SMTP}/smtpmanagement`,

  // ========== Jans Lock Plugin ==========
  JANS_LOCK_BASE: `${PLUGIN_BASE_PATHS.JANS_LOCK}/configuration`,
  JANS_LOCK_POLICY_STORES: `${PLUGIN_BASE_PATHS.JANS_LOCK}/policy-stores`,
  JANS_LOCK_POLICY_STORES_ADD: `${PLUGIN_BASE_PATHS.JANS_LOCK}/policy-stores/add`,
  JANS_LOCK_POLICY_STORES_EDIT: `${PLUGIN_BASE_PATHS.JANS_LOCK}/policy-stores/edit`,
  JANS_LOCK_AUDIT_LOGS: `${PLUGIN_BASE_PATHS.JANS_LOCK}/audit-logs`,
  JANS_LOCK_HEALTH: `${PLUGIN_BASE_PATHS.JANS_LOCK}/health`,
  JANS_LOCK_TELEMETRY: `${PLUGIN_BASE_PATHS.JANS_LOCK}/telemetry`,
  JANS_LOCK_TRACE: `${PLUGIN_BASE_PATHS.JANS_LOCK}/trace`,

  // ========== Core app pages ==========

  PROFILE: '/profile',
  LOGOUT: LOGOUT_PATH,

  // ========== Wildcard routes ==========
  WILDCARD: '/*',
  ROOT: '/',
} as const

export const useAppNavigation = () => {
  const navigate = useNavigate()

  const navigateToRoute = useCallback(
    (route: string, options?: NavigateOptions): void => {
      navigate(route, options)
    },
    [navigate],
  )

  const navigateBack = useCallback(
    (fallbackRoute?: string): void => {
      if (window.history.length > 1) {
        navigate(-1)
      } else if (fallbackRoute) {
        navigateToRoute(fallbackRoute)
      }
    },
    [navigate, navigateToRoute],
  )

  return useMemo(
    () => ({
      navigateToRoute,
      navigateBack,
      navigate,
    }),
    [navigateToRoute, navigateBack, navigate],
  )
}

export { ROUTES, APP_BASE_URL, buildAppRootUrl }
