import { makeStyles } from 'tss-react/mui'
import { getModalContainerStyle } from '@/styles/cardBorderStyles'
import { MODAL } from '@/constants'
import { fontFamily, fontWeights, fontSizes, lineHeights } from '@/styles/fonts'
import type { ThemeConfig } from '@/context/theme/config'

type StylesParams = {
  isDark: boolean
  themeColors: ThemeConfig
}

const VIEW_MODAL_WIDTH = '70vw'

export const useStyles = makeStyles<StylesParams>()((_theme, { isDark, themeColors }) => {
  return {
    modalContainer: {
      ...getModalContainerStyle({ isDark, themeColors }),
      width: `min(${VIEW_MODAL_WIDTH}, ${MODAL.MAX_VW})`,
      maxWidth: VIEW_MODAL_WIDTH,
      height: 'auto',
      flexShrink: 0,
      overflow: 'visible',
    },
    header: {
      display: 'flex',
      alignItems: 'center',
      padding: '20px 24px',
      paddingRight: 56,
      fontFamily,
      fontWeight: fontWeights.bold,
      fontSize: fontSizes.xl,
      lineHeight: lineHeights.normal,
      color: themeColors.fontColor,
    },
    content: {
      padding: '0 24px 8px',
      overflowX: 'auto',
      overflowY: 'auto',
      maxHeight: '60vh',
      color: themeColors.fontColor,
    },
    footer: {
      display: 'flex',
      justifyContent: 'flex-end',
      padding: '12px 24px 20px',
    },
  }
})
