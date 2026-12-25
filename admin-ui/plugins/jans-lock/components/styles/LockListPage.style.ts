import { makeStyles } from 'tss-react/mui'
import type { ThemeConfig } from '@/context/theme/config'
import {
  BORDER_RADIUS,
  ICON_SIZE,
  MOBILE_MEDIA_QUERY,
  SPACING,
  createMobilePageTitleStyle,
} from '@/constants'
import { getCardBorderStyle } from '@/styles/cardBorderStyles'
import { fontFamily, fontSizes, fontWeights, lineHeights } from '@/styles/fonts'
import { createSearchCardStyle } from '@/styles/searchCardStyle'

type LockListPageStylesParams = {
  isDark: boolean
  themeColors: ThemeConfig
}

export const useStyles = makeStyles<LockListPageStylesParams>()((_, { isDark, themeColors }) => {
  const cardBg = themeColors.settings?.cardBackground ?? themeColors.card.background

  return {
    page: {
      fontFamily,
      paddingTop: SPACING.PAGE,
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        paddingBottom: SPACING.CONTENT_PADDING,
        boxSizing: 'border-box',
      },
    },
    mobilePageTitle: createMobilePageTitleStyle(themeColors.fontColor),
    searchCard: createSearchCardStyle({ cardBg, isDark }),
    tableCard: {
      'width': '100%',
      'minWidth': 0,
      'backgroundColor': cardBg,
      ...getCardBorderStyle({ isDark, borderRadius: BORDER_RADIUS.DEFAULT }),
      'borderRadius': BORDER_RADIUS.DEFAULT,
      'padding': SPACING.CARD_PADDING,
      'position': 'relative',
      'boxSizing': 'border-box',
      '& table td, & table th': {
        verticalAlign: 'middle',
        lineHeight: lineHeights.relaxed,
      },
    },
    tableTitle: {
      fontSize: fontSizes.xl,
      fontWeight: fontWeights.bold,
      color: themeColors.fontColor,
      margin: 0,
    },
    tableDescription: {
      color: themeColors.textMuted,
      fontSize: fontSizes.base,
      margin: `${SPACING.CARD_CONTENT_GAP}px 0 ${SPACING.CARD_BUTTON_GAP}px`,
    },
    breakableCell: {
      color: themeColors.fontColor,
      overflowWrap: 'anywhere',
    },
    actionIcon: {
      fontSize: ICON_SIZE.SM,
    },
    addIcon: {
      fontSize: ICON_SIZE.MD,
    },
  }
})
