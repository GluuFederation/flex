import { makeStyles } from 'tss-react/mui'
import { alpha } from '@mui/material/styles'
import customColors from '@/customColors'
import { BORDER_RADIUS } from '@/constants'
import { getCardBorderStyle } from '@/styles/cardBorderStyles'
import { fontSizes, fontWeights } from '@/styles/fonts'

type GluuLoadErrorStyleParams = {
  isDark: boolean
  cardBg: string
  textColor: string
}

const STACKED_QUERY = '@container (max-width: 560px)'
const ICON_COLOR = customColors.statusInactive

export const useStyles = makeStyles<GluuLoadErrorStyleParams>()(
  (_theme, { isDark, cardBg, textColor }) => ({
    container: {
      containerType: 'inline-size',
      width: '100%',
    },
    card: {
      ...getCardBorderStyle({ isDark }),
      display: 'flex',
      alignItems: 'center',
      gap: 20,
      width: '100%',
      padding: '20px 24px',
      boxSizing: 'border-box',
      borderRadius: BORDER_RADIUS.DEFAULT,
      backgroundColor: cardBg,
      [STACKED_QUERY]: {
        flexDirection: 'column',
        gap: 16,
        padding: '28px 16px',
        textAlign: 'center',
      },
    },
    icon: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      width: 48,
      height: 48,
      margin: 6,
      borderRadius: '50%',
      color: ICON_COLOR,
      backgroundColor: alpha(ICON_COLOR, 0.14),
      boxShadow: `0 0 0 6px ${alpha(ICON_COLOR, 0.06)}`,
    },
    text: {
      flex: '1 1 auto',
      minWidth: 0,
    },
    title: {
      margin: 0,
      color: textColor,
      fontSize: fontSizes.md,
      fontWeight: fontWeights.semiBold,
      lineHeight: '24px',
    },
    message: {
      margin: '4px 0 0',
      color: alpha(textColor, 0.72),
      fontSize: fontSizes.base,
      lineHeight: '21px',
      whiteSpace: 'normal',
      wordBreak: 'normal',
      overflowWrap: 'break-word',
    },
    retryButton: {
      flexShrink: 0,
    },
    retryIcon: {
      fontSize: 18,
    },
  }),
)
