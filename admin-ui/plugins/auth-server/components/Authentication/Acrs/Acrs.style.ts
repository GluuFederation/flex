import { makeStyles } from 'tss-react/mui'
import type { ThemeConfig } from '@/context/theme/config'
import { ICON_SIZE, SPACING } from '@/constants'
import { fontFamily, lineHeights } from '@/styles/fonts'

type AcrsStylesParams = {
  themeColors: ThemeConfig
}

const TABLE_LINE_HEIGHT = lineHeights.relaxed

export const useStyles = makeStyles<AcrsStylesParams>()((_, { themeColors }) => ({
  page: {
    'fontFamily': fontFamily,
    'width': '100%',
    'maxWidth': '100%',
    'minWidth': 0,
    'boxSizing': 'border-box' as const,
    'paddingTop': SPACING.CARD_CONTENT_GAP,
    '& table td': {
      verticalAlign: 'middle',
      minWidth: 0,
      lineHeight: TABLE_LINE_HEIGHT,
      wordBreak: 'break-all',
      overflowWrap: 'anywhere',
    },
    '& table th': {
      verticalAlign: 'middle',
      lineHeight: TABLE_LINE_HEIGHT,
    },
  },
  viewIcon: {
    fontSize: ICON_SIZE.SM,
    color: themeColors.fontColor,
  },
  editIcon: {
    fontSize: ICON_SIZE.SM,
    color: themeColors.fontColor,
  },
}))
