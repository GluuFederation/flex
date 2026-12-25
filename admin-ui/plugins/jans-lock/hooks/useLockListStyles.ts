import { useMemo } from 'react'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK } from '@/context/theme/constants'
import { useStyles as useToolbarStyles } from '@/components/GluuSearchToolbar/GluuSearchToolbar.style'
import { useStyles } from '../components/styles/LockListPage.style'

export const useLockListStyles = () => {
  const { state } = useTheme()
  const isDark = state.theme === THEME_DARK
  const themeColors = useMemo(() => getThemeColor(state.theme), [state.theme])
  const { classes, cx } = useStyles({ isDark, themeColors })
  const { classes: toolbarClasses } = useToolbarStyles({ isDark, themeColors })
  return { classes, cx, themeColors, toolbarClasses }
}
