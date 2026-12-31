import type { ServiceStatusValue } from '@/constants'
import type { ServiceHealth } from '@/hooks/types'

export type { ServiceStatusValue }

export type ServiceStatusCardProps = {
  service: ServiceHealth
  isDark: boolean
}
