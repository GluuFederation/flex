import type { TimeWindowPreset } from './types'

export const AUTH_METRICS_CACHE_CONFIG = {
  STALE_TIME: 5 * 60 * 1000,
  GC_TIME: 10 * 60 * 1000,
} as const

export const PAGE_SIZE = {
  SERIES: 500,
} as const

export const MAX_ENTRY_PAGES = 200

export const METRIC_TYPES = {
  AUTH_SUCCESS: 'user_authentication_success',
  AUTH_FAILURE: 'user_authentication_failure',
  AUTH_RATE: 'user_authentication_rate',
  DCR_RATE: 'dynamic_client_registration_rate',
  ACCESS_TOKEN: 'tkn_access_token_count',
  ID_TOKEN: 'tkn_id_token_count',
  REFRESH_TOKEN: 'tkn_refresh_token_count',
  AUTHORIZATION_CODE: 'tkn_authorization_code_count',
  LOGOUT_STATUS_JWT: 'tkn_logout_status_jwt_count',
  LONG_LIVED_ACCESS_TOKEN: 'tkn_long_lived_access_token_count',
} as const

export const COUNT_KEY = 'intervalCount'

export const AGGREGATION_TYPES = {
  HOURLY: 'HOURLY',
  DAILY: 'DAILY',
} as const

export const AUTH_SERVER_APP_TYPE = 'jans_auth'

export const AXIS_KEYS = {
  TIMESTAMP: '__timestamp',
  LABEL: '__label',
} as const

const HOUR_MS = 3_600_000

export const RAW_LOOKBACK_MS = HOUR_MS

export const PERIOD_STEP_MS = {
  [AGGREGATION_TYPES.HOURLY]: HOUR_MS,
  [AGGREGATION_TYPES.DAILY]: 24 * HOUR_MS,
}

export const PERIOD_LABEL_FORMATS = {
  [AGGREGATION_TYPES.HOURLY]: 'MMM-DD HH:00',
  [AGGREGATION_TYPES.DAILY]: 'MMM-DD',
}

export const HOURLY_MAX_SPAN_DAYS = 2

export const POINT_LABEL_FORMAT = 'MMM-DD HH:mm'

export const MAX_FLAT_AXIS_LABELS = 10

export const TIME_AXIS = {
  interval: 'preserveStartEnd',
  minTickGap: 24,
  padding: { left: 0, right: 32 },
  zIndex: 0,
} as const

export const TILTED_TIME_AXIS = {
  ...TIME_AXIS,
  angle: -45,
  textAnchor: 'end',
  minTickGap: 0,
  height: 72,
} as const

export const SPARSE_SERIES_MAX_POINTS = 40

export const SUCCESS_LINE = { strokeWidth: 3, dotRadius: 5 } as const

export const FAILURE_LINE = { strokeWidth: 1, dotRadius: 3 } as const

export const DEFAULT_SELECTED_RANGE_DAYS = 7

export const DATE_PRESETS: readonly TimeWindowPreset[] = [
  { labelKey: 'fields.date_preset_24h', value: 1, unit: 'hour', windows: [3, 6, 12, 18, 24] },
  { labelKey: 'fields.date_preset_7d', value: 7, unit: 'day', windows: [2, 3, 5, 7] },
  { labelKey: 'fields.date_preset_30d', value: 30, unit: 'day', windows: [7, 10, 15, 21, 30] },
]

export const TIME_WINDOW_LABEL_KEYS = {
  hour: 'fields.time_window_hours',
  day: 'fields.time_window_days',
} as const
