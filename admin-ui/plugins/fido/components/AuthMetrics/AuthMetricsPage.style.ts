import { makeStyles } from 'tss-react/mui'
import type { ThemeConfig } from '@/context/theme/config'
import customColors from '@/customColors'
import {
  BORDER_RADIUS,
  CHART_AXIS,
  createMobilePageTitleStyle,
  MOBILE_QUERY,
  SPACING,
  SUMMARY_CARD,
  TABLET_MAX_QUERY,
  WIDE_MAX_QUERY,
} from '@/constants'
import { fontFamily, fontWeights, fontSizes, lineHeights } from '@/styles/fonts'
import { getCardBorderStyle } from '@/styles/cardBorderStyles'
import {
  CHART_HEIGHT,
  DESKTOP_CHART_GEOMETRY,
  MOBILE_CHART_GEOMETRY,
} from 'Plugins/fido/shared/charts'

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

export const DONUT = { INNER_RADIUS: '54%', OUTER_RADIUS: '81%', PADDING_ANGLE: 2 } as const

export const OPTION_PADDING = '12px 16px'

type StylesParams = {
  isDark: boolean
  themeColors: ThemeConfig
}

export const useAuthMetricsStyles = makeStyles<StylesParams>()((
  _theme,
  { isDark, themeColors },
) => {
  const cardBorderStyle = getCardBorderStyle({ isDark, borderRadius: BORDER_RADIUS.DEFAULT })
  const cardBg = themeColors.settings?.cardBackground ?? themeColors.card?.background

  return {
    notice: {
      fontFamily,
      fontSize: fontSizes.base,
      color: themeColors.fontColor,
      marginBottom: SPACING.CARD_GAP,
    },
    filterRow: {
      width: '100%',
      marginBottom: SPACING.CARD_GAP,
    },
    summaryGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
      gap: SPACING.CARD_BUTTON_GAP,
      width: '100%',
      marginBottom: SPACING.CARD_GAP,
      [WIDE_MAX_QUERY]: {
        'gridTemplateColumns': 'repeat(6, minmax(0, 1fr))',
        '& > *': { gridColumn: 'span 2' },
        '& > :nth-of-type(n + 4)': { gridColumn: 'span 3' },
      },
      [MOBILE_QUERY]: {
        'gridTemplateColumns': 'repeat(2, minmax(0, 1fr))',
        '& > *, & > :nth-of-type(n + 4)': { gridColumn: 'auto' },
        '& > :first-of-type': { gridColumn: '1 / -1' },
      },
    },
    summary: {
      backgroundColor: cardBg,
      ...cardBorderStyle,
      borderRadius: BORDER_RADIUS.DEFAULT,
      containerType: 'inline-size' as const,
      minHeight: SUMMARY_CARD.MIN_HEIGHT,
      width: '100%',
      padding: `${SUMMARY_CARD.PADDING_VERTICAL}px ${SPACING.CARD_PADDING}px`,
      boxSizing: 'border-box' as const,
      display: 'flex',
      flexDirection: 'column' as const,
      justifyContent: 'center',
      gap: SUMMARY_CARD.CONTENT_GAP,
      [TABLET_MAX_QUERY]: {
        minHeight: 0,
        padding: `${SPACING.CONTENT_PADDING}px ${SPACING.CARD_PADDING}px`,
        gap: SPACING.CARD_CONTENT_GAP,
      },
      [MOBILE_QUERY]: {
        padding: SPACING.CARD_BUTTON_GAP,
        justifyContent: 'space-between',
      },
    },
    summaryText: {
      fontFamily,
      fontSize: `clamp(${fontSizes.md}, 12cqi, ${fontSizes.xl})`,
      fontWeight: fontWeights.medium,
      lineHeight: lineHeights.tight,
      color: themeColors.fontColor,
      margin: 0,
      [TABLET_MAX_QUERY]: {
        fontSize: fontSizes.md,
      },
      [MOBILE_QUERY]: {
        fontSize: `clamp(${fontSizes.pill}, 13cqi, ${fontSizes.md})`,
      },
    },
    summaryValue: {
      fontFamily,
      fontSize: `clamp(${fontSizes['2xl']}, 22cqi, ${fontSizes['4xl']})`,
      fontWeight: fontWeights.semiBold,
      lineHeight: lineHeights.normal,
      color: themeColors.fontColor,
      margin: 0,
      [TABLET_MAX_QUERY]: {
        fontSize: fontSizes['2xl'],
      },
    },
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
    donutShare: {
      fill: customColors.white,
      fontFamily,
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.semiBold,
    },
    mobilePageTitle: createMobilePageTitleStyle(themeColors.fontColor),
    fullWidthRow: {
      'width': '100%',
      'marginBottom': SPACING.CARD_GAP,
      '&:last-of-type': {
        marginBottom: 0,
      },
    },
  }
})
