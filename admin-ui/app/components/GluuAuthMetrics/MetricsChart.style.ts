import { makeStyles } from 'tss-react/mui'
import { CHART_AXIS, MOBILE_QUERY, TABLET_MAX_QUERY } from '@/constants'
import { CHART_HEIGHT, DESKTOP_CHART_GEOMETRY, MOBILE_CHART_GEOMETRY } from '@/components/GluuChart'

export const TIME_CHART_LAYOUTS = {
  DESKTOP: {
    maxFlatChars: 60,
    maxDots: 40,
    dotScale: 1,
    fontSize: CHART_AXIS.TICK_FONT_SIZE,
    labelGap: 12,
    longLabelGap: 32,
    tiltedLabelGap: -8,
    endSpace: 32,
    minYAxisWidth: DESKTOP_CHART_GEOMETRY.AXIS_WIDTH,
    margin: { top: 12, right: 16, bottom: 8, left: 0 },
  },
  MOBILE: {
    maxFlatChars: 24,
    maxDots: 12,
    dotScale: 0.7,
    fontSize: 10,
    labelGap: 8,
    longLabelGap: 20,
    tiltedLabelGap: -5,
    endSpace: 16,
    minYAxisWidth: MOBILE_CHART_GEOMETRY.AXIS_WIDTH,
    margin: { top: 12, right: 16, bottom: 4, left: 0 },
  },
} as const

export const TILTED_LABEL = { ANGLE: -45, CHAR_WIDTH: 0.52, TICK_SPACE: 8 } as const

export const COUNT_LABEL = { CHAR_WIDTH: 0.65, AXIS_SPACE: 10 } as const

const AUTH_CHART_HEIGHT_MOBILE = 240

export const DOT_RADIUS = 3

export const SUCCESS_LINE = { strokeWidth: 3, dotRadius: 5 } as const

export const AREA_FILL_OPACITY = 0.35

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
