import { makeStyles } from 'tss-react/mui'
import type { ThemeConfig } from '@/context/theme/config'
import customColors from '@/customColors'
import { fontFamily, fontWeights, fontSizes, lineHeights, letterSpacing } from '@/styles/fonts'
import { BORDER_RADIUS, OPACITY } from '@/constants'

interface GluuTabsStyleParams {
  isDark: boolean
  themeColors: ThemeConfig
}

const TAB_INDICATOR_HEIGHT = 3
const SCROLL_ARROW_WIDTH = 28
const SCROLL_MASK = `linear-gradient(to right, transparent var(--arrow-start, 0px), black var(--arrow-start, 0px), black calc(100% - var(--arrow-end, 0px)), transparent calc(100% - var(--arrow-end, 0px)))`

export const useStyles = makeStyles<GluuTabsStyleParams>()((_theme, { isDark, themeColors }) => {
  const inactiveTabColor = isDark ? customColors.lightBlue : themeColors.textMuted
  const activeTabColor = themeColors.badges.statusActive

  return {
    root: {
      width: '100%',
    },
    tabsContainer: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      width: '100%',
    },
    tabsScrollable: {
      flex: 1,
      minWidth: 0,
    },
    tabsRightAction: {
      flexShrink: 0,
      marginLeft: 16,
    },
    tabs: {
      'position': 'relative',
      '& .MuiTabs-scroller': {
        scrollPaddingInline: SCROLL_ARROW_WIDTH,
        maskImage: SCROLL_MASK,
      },
      '& .MuiTab-root': {
        color: inactiveTabColor,
        fontFamily: fontFamily,
        fontSize: fontSizes.base,
        fontWeight: fontWeights.medium,
        lineHeight: lineHeights.tight,
        letterSpacing: letterSpacing.normal,
        textTransform: 'none',
      },
      '& .MuiTab-root.Mui-selected': {
        color: activeTabColor,
        fontWeight: fontWeights.semiBold,
        background: activeTabColor,
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        backgroundClip: 'text',
        position: 'relative',
      },
      '& .MuiTabs-indicator': {
        background: activeTabColor,
        height: TAB_INDICATOR_HEIGHT,
        borderRadius: BORDER_RADIUS.THIN,
        boxShadow: `0 2px 4px ${activeTabColor}`,
      },
      '& .MuiTabs-scrollButtons': {
        'position': 'absolute',
        'insetBlock': 0,
        'left': 0,
        'zIndex': 1,
        'color': inactiveTabColor,
        'width': SCROLL_ARROW_WIDTH,
        'justifyContent': 'flex-start',
        'opacity': OPACITY.FULL,
        '&.Mui-disabled': {
          display: 'none',
        },
      },
      '& .MuiTabs-scroller + .MuiTabs-scrollButtons': {
        left: 'auto',
        right: 0,
        justifyContent: 'flex-end',
      },
      '& .MuiTabs-scrollButtons:not(.Mui-disabled) ~ .MuiTabs-scroller': {
        '--arrow-start': `${SCROLL_ARROW_WIDTH}px`,
      },
      '& .MuiTabs-scroller:has(+ .MuiTabs-scrollButtons:not(.Mui-disabled))': {
        '--arrow-end': `${SCROLL_ARROW_WIDTH}px`,
      },
    },
  }
})
