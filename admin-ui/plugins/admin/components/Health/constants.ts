export { STATUS_MAP, DEFAULT_STATUS, STATUS_LABEL_KEYS } from '@/constants'

export const HEALTH_CACHE_CONFIG = {
  STALE_TIME: 5 * 60 * 1000,
  GC_TIME: 10 * 60 * 1000,
} as const
