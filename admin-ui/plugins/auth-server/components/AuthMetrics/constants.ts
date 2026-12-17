import type { TimeWindowPreset } from '@/components/GluuAuthMetrics'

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
