import type { TimeWindowPreset } from './types'

export const AUTH_METRICS_CACHE_CONFIG = {
  STALE_TIME: 5 * 60 * 1000,
  GC_TIME: 10 * 60 * 1000,
} as const

export const PAGE_SIZE = 500

export const MAX_ENTRY_PAGES = 200

export const METRIC_TYPES = {
  AUTH_SUCCESS: 'user_authentication_success',
  AUTH_FAILURE: 'user_authentication_failure',
  ACCESS_TOKEN: 'tkn_access_token_count',
  ID_TOKEN: 'tkn_id_token_count',
  REFRESH_TOKEN: 'tkn_refresh_token_count',
  AUTHORIZATION_CODE: 'tkn_authorization_code_count',
} as const

export const SERIES_KEYS = {
  SUCCESS: 'success',
  FAILURE: 'failure',
  ACCESS_TOKEN: 'accessToken',
  ID_TOKEN: 'idToken',
  REFRESH_TOKEN: 'refreshToken',
  AUTHORIZATION_CODE: 'authorizationCode',
} as const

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

export const DAILY_LABELS_MAX_DAYS = 31

export const YEAR_SPAN_MS = 365 * 24 * HOUR_MS

export const YEAR_LABEL_FORMAT = 'MMM-DD-YYYY'

export const DEFAULT_SELECTED_RANGE_DAYS = 7

export const MAX_RATE_WITH_FAILURES = 99.9

export const RATE_FORMAT = {
  style: 'percent',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
} as const

export const DATE_PRESETS: readonly TimeWindowPreset[] = [
  { labelKey: 'fields.date_preset_24h', value: 1, unit: 'hour', windows: [3, 6, 12, 18, 24] },
  { labelKey: 'fields.date_preset_7d', value: 7, unit: 'day', windows: [2, 3, 5, 7] },
  { labelKey: 'fields.date_preset_30d', value: 30, unit: 'day', windows: [7, 10, 15, 21, 30] },
]

export const TIME_WINDOW_LABEL_KEYS = {
  hour: 'fields.time_window_hours',
  day: 'fields.time_window_days',
} as const
