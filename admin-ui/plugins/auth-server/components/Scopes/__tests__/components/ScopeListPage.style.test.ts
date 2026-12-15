import { renderHook } from '@testing-library/react'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK, THEME_LIGHT } from '@/context/theme/constants'
import { useStyles } from 'Plugins/auth-server/components/Scopes/components/styles/ScopeListPage.style'

describe('ScopeListPage scope type badges', () => {
  it.each([THEME_LIGHT, THEME_DARK])('gives each scope type its own color in %s theme', (theme) => {
    const { result } = renderHook(() =>
      useStyles({ isDark: theme === THEME_DARK, themeColors: getThemeColor(theme) }),
    )
    const { default: fallback, ...types } = result.current.badgeStyles.scopeTypeBadge
    const colors = Object.values(types).map((style) => style.backgroundColor)
    expect(new Set(colors).size).toBe(colors.length)
    expect(colors).not.toContain(fallback.backgroundColor)
  })
})
