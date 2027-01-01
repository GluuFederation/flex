import { render, screen } from '@testing-library/react'
import type { TFunction } from 'i18next'
import { StatusIndicator } from '../StatusIndicator'
import { ThemeContext } from '@/context/theme/themeContext'
import type { ThemeContextType } from '@/context/theme/themeContext'
import { THEME_DARK, THEME_LIGHT } from '@/context/theme/constants'
import type { ServiceStatusValue } from '@/constants'

const classes = {
  statusIndicator: 'status-indicator',
  statusDot: 'status-dot',
  statusDotActive: 'status-dot--active',
  statusDotInactive: 'status-dot--inactive',
  statusDotDegraded: 'status-dot--degraded',
  statusDotUnknown: 'status-dot--unknown',
  statusTitle: 'status-title',
}

const t = ((key: string) => key) as TFunction

const renderIndicator = (
  status: ServiceStatusValue,
  theme: ThemeContextType['state']['theme'] = THEME_LIGHT,
) => {
  const value: ThemeContextType = { state: { theme }, dispatch: jest.fn() }
  return render(
    <ThemeContext.Provider value={value}>
      <StatusIndicator label="menus.oauthserver" status={status} classes={classes} t={t} />
    </ThemeContext.Provider>,
  )
}

describe('StatusIndicator', () => {
  it('renders the translated server name', () => {
    renderIndicator('up')
    expect(screen.getByText('menus.oauthserver')).toBeInTheDocument()
  })

  it.each([
    ['up', 'active'],
    ['down', 'inactive'],
    ['degraded', 'degraded'],
    ['unknown', 'unknown'],
  ] as const)('gives the status %s its own dot', (status, dot) => {
    const { container } = renderIndicator(status)
    expect(container.querySelector('.status-dot')).toHaveClass(`status-dot--${dot}`)
    expect(container.querySelectorAll('[class*="status-dot--"]')).toHaveLength(1)
  })

  it('renders in dark theme without error', () => {
    renderIndicator('up', THEME_DARK)
    expect(screen.getByText('menus.oauthserver')).toBeInTheDocument()
  })
})
