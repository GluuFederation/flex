import { CHART_AXIS } from '@/constants'

export const TIME_CHART_LAYOUTS = {
  DESKTOP: {
    maxFlatChars: 60,
    maxDots: 40,
    dotScale: 1,
    fontSize: CHART_AXIS.TICK_FONT_SIZE,
    labelGap: 12,
    endSpace: 32,
    yAxisWidth: 60,
    minYAxisWidth: 60,
    margin: { top: 12, right: 16, bottom: 8 },
  },
  MOBILE: {
    maxFlatChars: 24,
    maxDots: 12,
    dotScale: 0.7,
    fontSize: 10,
    labelGap: 8,
    endSpace: 16,
    yAxisWidth: 'auto',
    minYAxisWidth: 14,
    margin: { top: 12, right: 16, bottom: 4 },
  },
} as const

export const TILTED_LABEL = { ANGLE: -45, CHAR_WIDTH: 0.52, TICK_SPACE: 8, GAP: -8 } as const

export const AUTH_CHART_HEIGHT_MOBILE = 240

export const DOT_RADIUS = 3

export const SUCCESS_LINE = { strokeWidth: 3, dotRadius: 5 } as const

export const FAILURE_LINE = { strokeWidth: 1, dotRadius: DOT_RADIUS } as const
