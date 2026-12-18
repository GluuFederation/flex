import customColors from '@/customColors'
import { OPACITY } from '@/constants'
import { fontFamily } from '@/styles/fonts'

export const RECHARTS_INITIAL_DIMENSION = { width: 100, height: 100 }

export const Y_AXIS_LABEL_STYLE = { fontFamily } as const

export const getXAxisLabelStyle = (color: string) => ({ fontFamily, color })

export const CHART_CONSTANTS = {
  MIN_MAX: 1200,
  TICK_INTERVAL: 300,
  MAX_TICK_INTERVALS: 5,
  DOT_RADIUS: 3.5,
  ACTIVE_DOT_RADIUS: 5,
  FILL_OPACITY: OPACITY.PLACEHOLDER,
  MARGIN: { top: 10, right: 30, left: 0, bottom: 20 },
  Y_AXIS_WIDTH: 48,
} as const

export const chartGlobalStyles = {
  '.recharts-legend-wrapper': {
    display: 'none',
  },
  'table > thead > tr > th .Mui-active': {
    color: `var(--theme-text-color, ${customColors.primaryDark})`,
  },
  'table > thead > tr > th .Mui-active > svg': {
    color: `var(--theme-text-color, ${customColors.primaryDark})`,
  },
}
