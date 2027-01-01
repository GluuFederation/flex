import { useMemo } from 'react'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK } from '@/context/theme/constants'
import { useStyles as useToolbarStyles } from '@/components/GluuSearchToolbar/GluuSearchToolbar.style'
import { useStyles } from '../components/styles/LockListPage.style'

const useStyleParams = () => {
  const { theme } = useTheme().state
  return useMemo(
    () => ({ isDark: theme === THEME_DARK, themeColors: getThemeColor(theme) }),
    [theme],
  )
}

export const useLockListStyles = () => {
  const styleParams = useStyleParams()
  const { classes, cx } = useStyles(styleParams)
  return { classes, cx, themeColors: styleParams.themeColors }
}

export const useLockToolbarStyles = () => useToolbarStyles(useStyleParams()).classes
