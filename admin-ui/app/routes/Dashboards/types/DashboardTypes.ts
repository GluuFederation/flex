import type { MauStatEntry } from 'Plugins/admin/components/MAU/types'

export type { MauStatEntry }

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
