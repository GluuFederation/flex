import { makeStyles } from 'tss-react/mui'
import { MOBILE_QUERY, TABLET_MAX_QUERY } from '@/constants'
import { CHART_HEIGHT } from '@/components/GluuChart'

export const COUNT_LABEL = { CHAR_WIDTH: 0.65, AXIS_SPACE: 10 } as const

const AUTH_CHART_HEIGHT_MOBILE = 240

export const DOT_RADIUS = 3

export const SUCCESS_LINE = { strokeWidth: 3, dotRadius: 5 } as const

export const ACR_LINE = { strokeWidth: 2 } as const

export const LOADING_SPINNER_SIZE = 40

export const useMetricsChartStyles = makeStyles()(() => ({
  chartCanvas: {
    width: '100%',
    height: CHART_HEIGHT.DESKTOP,
    [TABLET_MAX_QUERY]: {
      height: CHART_HEIGHT.COMPACT,
    },
    [MOBILE_QUERY]: {
      height: AUTH_CHART_HEIGHT_MOBILE,
    },
  },
}))
