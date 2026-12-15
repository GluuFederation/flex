import { makeStyles } from 'tss-react/mui'
import { alpha } from '@mui/material/styles'
import { BORDER_RADIUS } from '@/constants'
import { getCardBorderStyle } from '@/styles/cardBorderStyles'
import { fontFamily, fontSizes, fontWeights, lineHeights } from '@/styles/fonts'
import type { ThemeConfig } from '@/context/theme/config'

type SignedOutStyleParams = {
  isDark: boolean
  themeColors: ThemeConfig
}

const useStyles = makeStyles<SignedOutStyleParams>()((theme, { isDark, themeColors }) => ({
  page: {
    position: 'fixed',
    inset: 0,
    zIndex: theme.zIndex.modal,
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 32,
    padding: '32px 16px',
    margin: 0,
    background: themeColors.background,
    color: themeColors.fontColor,
    fontFamily,
  },
  card: {
    ...getCardBorderStyle({ isDark }),
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: 400,
    padding: '32px 28px',
    borderRadius: BORDER_RADIUS.DEFAULT,
    backgroundColor: themeColors.card.background,
    textAlign: 'center',
  },
  title: {
    margin: 0,
    color: themeColors.fontColor,
    fontSize: fontSizes['2xl'],
    fontWeight: fontWeights.bold,
    lineHeight: lineHeights.loose,
    overflowWrap: 'anywhere',
  },
  description: {
    margin: '8px 0 24px',
    color: alpha(themeColors.fontColor, 0.72),
    fontSize: fontSizes.base,
    lineHeight: '21px',
    overflowWrap: 'anywhere',
  },
}))

export { useStyles }
