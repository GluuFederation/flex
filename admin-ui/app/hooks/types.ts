import type { ReactElement } from 'react'
import type { TooltipContentProps } from 'recharts'
import type { ThemeConfig } from '@/context/theme/config'
import type { JsonValue } from '@/routes/Apps/Gluu/types/common'
import type { PluginMenu } from '@/components/Sidebar'
import type { ServiceStatusValue } from '@/constants'

export type ChartTooltipFormatter = (value: JsonValue) => string

export type ChartTooltipProps = Pick<TooltipContentProps, 'payload' | 'active'>

export type ChartTheme = {
  themeColors: ThemeConfig
  isDark: boolean
  cardBg: string
  gridProps: {
    strokeDasharray: string
    stroke: string
  }
  axisTick: {
    fill: string
    fontSize: number
  }
  renderTooltip: (
    props: ChartTooltipProps,
    formatter?: ChartTooltipFormatter,
    title?: string,
  ) => ReactElement
}

export type FilteredMenus = {
  menus: PluginMenu[]
  firstPath: string | null
  isReady: boolean
}

export type ServiceHealth = {
  name: string
  status: ServiceStatusValue
  error?: string
  lastChecked?: Date
}

export type ServiceStatusResponse = {
  [serviceName: string]: string
}

export type UseClientsParams = {
  limit?: number
  pattern?: string
  startIndex?: number
  sortBy?: string
  sortOrder?: string
}
