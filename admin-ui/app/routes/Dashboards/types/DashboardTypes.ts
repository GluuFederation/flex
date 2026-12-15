import type { MauStatEntry } from 'Plugins/admin/components/MAU/types'
import type { DATE_RANGE_TYPE } from '../constants'

export type { MauStatEntry }

export type DateRangeType = (typeof DATE_RANGE_TYPE)[keyof typeof DATE_RANGE_TYPE]

export type LockStatEntry = {
  monthly_active_users?: number
  monthly_active_clients?: number
  month?: string
}

export type DashboardChartProps = {
  statData: MauStatEntry[]
  startMonth: string
  endMonth: string
  textColor?: string
  gridColor?: string
  tooltipBackgroundColor?: string
  tooltipTextColor?: string
  isDark?: boolean
}
