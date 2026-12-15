import { makeStyles } from 'tss-react/mui'
import type { ThemeConfig } from '@/context/theme/config'
import {
  BORDER_RADIUS,
  createMobilePageTitleStyle,
  MOBILE_QUERY,
  SPACING,
  SUMMARY_CARD,
  TABLET_MAX_QUERY,
  WIDE_MAX_QUERY,
} from '@/constants'
import { fontFamily, fontWeights, fontSizes, lineHeights } from '@/styles/fonts'
import { getCardBorderStyle } from '@/styles/cardBorderStyles'
import { CHART_HEIGHT } from 'Plugins/fido/shared/charts'
import { AUTH_CHART_HEIGHT_MOBILE } from './AuthMetricsChart.style'

interface StylesParams {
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
    fullWidthRow: {
      width: '100%',
      marginBottom: SPACING.CARD_GAP,
    },
  }
})
