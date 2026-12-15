import { makeStyles } from 'tss-react/mui'
import customColors, { hexToRgb } from '@/customColors'
import {
  SHARED_DROPDOWN_STYLES,
  createBaseOptionStyles,
} from '@/components/GluuDropdown/sharedDropdownStyles'
import type { ThemeConfig } from '@/context/theme/config'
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

export const FAILURE_LINE = { strokeWidth: 1, dotRadius: DOT_RADIUS } as const

const OPTION_PADDING = '12px 16px'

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
  const dropdownBg = isDark ? customColors.darkDropdownBg : customColors.white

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
    kpiGrid: {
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
    kpiCard: {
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
    kpiLabel: {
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
    kpiValue: {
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
    mobilePageTitle: createMobilePageTitleStyle(themeColors.fontColor),
    menu: {
      backgroundColor: dropdownBg,
      border: 'none',
      borderRadius: SHARED_DROPDOWN_STYLES.borderRadius,
      boxShadow: `0px 4px 11px 0px rgba(${hexToRgb(customColors.black)}, 0.05)`,
      padding: 0,
      width: 'max-content',
      minWidth: SHARED_DROPDOWN_STYLES.minWidth,
      maxHeight: SHARED_DROPDOWN_STYLES.maxHeight,
      overflow: 'visible',
      position: 'relative',
    },
    menuContent: {
      padding: SHARED_DROPDOWN_STYLES.padding,
      maxHeight: SHARED_DROPDOWN_STYLES.maxHeight,
      overflowY: 'auto',
      overflowX: 'hidden',
    },
    menuArrow: {
      'position': 'absolute',
      'top': '-15px',
      'left': '50%',
      'transform': 'translateX(-50%)',
      'width': SHARED_DROPDOWN_STYLES.arrowWidth,
      'height': SHARED_DROPDOWN_STYLES.arrowHeight,
      'zIndex': SHARED_DROPDOWN_STYLES.arrowZIndex,
      'pointerEvents': 'none',
      '& svg': {
        width: '100%',
        height: '100%',
        fill: dropdownBg,
        color: dropdownBg,
        filter: `drop-shadow(0px -1px 2px rgba(${hexToRgb(customColors.black)}, 0.1))`,
      },
    },
    menuOption: {
      ...createBaseOptionStyles({ isDark, optionPadding: OPTION_PADDING }),
      whiteSpace: 'nowrap' as const,
    },
    fullWidthRow: {
      width: '100%',
      marginBottom: SPACING.CARD_GAP,
    },
  }
})
