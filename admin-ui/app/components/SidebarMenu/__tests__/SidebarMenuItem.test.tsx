import React from 'react'
import { MemoryRouter } from 'react-router-dom'
import { render, screen, fireEvent } from '@testing-library/react'
import { SidebarMenuItem } from '../SidebarMenuItem'
import { MenuContext } from '../MenuContext'
import type { SidebarMenuContext, SidebarMenuEntry } from '../types'
import { ThemeContext } from '@/context/theme/themeContext'
import type { ThemeContextType } from '@/context/theme/themeContext'
import { THEME_DARK, THEME_LIGHT } from '@/context/theme/constants'
import customColors from '@/customColors'
import { getViewState, setViewState } from '@/utils/viewStateCache'

type RenderOptions = {
  entries?: Record<string, SidebarMenuEntry>
  theme?: ThemeContextType['state']['theme']
}

const renderItem = (
  props: React.ComponentProps<typeof SidebarMenuItem>,
  { entries = {}, theme = THEME_LIGHT }: RenderOptions = {},
) => {
  const menuValue: SidebarMenuContext = {
    entries,
    addEntry: jest.fn(),
    updateEntry: jest.fn(),
    removeEntry: jest.fn(),
  }
  const themeValue: ThemeContextType = {
    state: { theme },
    dispatch: jest.fn(),
  }
  return {
    menuValue,
    ...render(
      <MemoryRouter>
        <ThemeContext.Provider value={themeValue}>
          <MenuContext.Provider value={menuValue}>
            <ul>
              <SidebarMenuItem {...props} />
            </ul>
          </MenuContext.Provider>
        </ThemeContext.Provider>
      </MemoryRouter>,
    ),
  }
}

describe('SidebarMenuItem', () => {
  it('renders the title text', () => {
    renderItem({ title: 'Dashboard', to: '/dashboard' })
    expect(screen.getByText('Dashboard')).toBeInTheDocument()
  })

  it('renders a router link for a normal "to" route', () => {
    renderItem({ title: 'Dashboard', to: '/dashboard' })
    const link = screen.getByText('Dashboard').closest('a')
    expect(link).toHaveAttribute('href', '/dashboard')
  })

  it('renders a router link (not a toggle anchor) when href is provided', () => {
    // The link branch keys off `to`; with only `href` set it still routes via
    // <Link>, so it renders an anchor rather than the toggle-only fallback.
    renderItem({ title: 'Docs', href: 'https://docs.example.com' })
    const link = screen.getByText('Docs').closest('a')
    expect(link).toBeInTheDocument()
    expect(link).toHaveClass('sidebar-menu__entry__link')
  })

  it('invokes handleClick instead of navigating for the logout entry', () => {
    const handleClick = jest.fn()
    renderItem({ title: 'Logout', to: 'logout', handleClick })
    fireEvent.click(screen.getByText('Logout').closest('a') as HTMLAnchorElement)
    expect(handleClick).toHaveBeenCalledTimes(1)
  })

  it('forgets the remembered state of the page a menu link opens, and no other', () => {
    setViewState('tabs:/dashboard:a|b', '1')
    setViewState('tabs:/reports:a|b', '1')
    renderItem({ title: 'Dashboard', to: '/dashboard' })
    fireEvent.click(screen.getByText('Dashboard'))
    expect(getViewState('tabs:/dashboard:a|b')).toBeUndefined()
    expect(getViewState('tabs:/reports:a|b')).toBe('1')
  })

  it.each(['metaKey', 'ctrlKey', 'shiftKey', 'altKey'])(
    'keeps them when a menu link is clicked with %s, which leaves this tab where it is',
    (modifier) => {
      setViewState('tabs:/dashboard:a|b', '1')
      renderItem({ title: 'Dashboard', to: '/dashboard' })
      fireEvent.click(screen.getByText('Dashboard'), { [modifier]: true })
      expect(getViewState('tabs:/dashboard:a|b')).toBe('1')
    },
  )

  it('keeps them when a menu group is only expanded', () => {
    setViewState('tabs:/child:a|b', '1')
    renderItem({ title: 'Group', children: <SidebarMenuItem title="Child" to="/child" /> })
    fireEvent.click(screen.getByText('Group'))
    expect(getViewState('tabs:/child:a|b')).toBe('1')
  })

  it.each(['Enter', ' '])('lets the keyboard reach a menu group and toggle it with %p', (key) => {
    const closedEntries = new Proxy({} as Record<string, SidebarMenuEntry>, {
      get: (_target, id): SidebarMenuEntry | undefined =>
        typeof id === 'string' ? { id, exact: true, open: false } : undefined,
    })
    const { menuValue } = renderItem(
      { title: 'Group', children: <SidebarMenuItem title="Child" to="/child" /> },
      { entries: closedEntries },
    )
    const header = screen.getByRole('button', { name: 'Group' })
    expect(header).toHaveAttribute('tabindex', '0')
    expect(header).toHaveAttribute('aria-expanded', 'false')
    fireEvent.keyDown(header, { key })
    expect(menuValue.updateEntry).toHaveBeenCalledWith(expect.any(String), { open: true })
  })

  it('tells assistive tech when a menu group is open', () => {
    const openEntries = new Proxy({} as Record<string, SidebarMenuEntry>, {
      get: (_target, id): SidebarMenuEntry | undefined =>
        typeof id === 'string' ? { id, exact: true, open: true } : undefined,
    })
    renderItem(
      { title: 'Group', children: <SidebarMenuItem title="Child" to="/child" /> },
      { entries: openEntries },
    )
    expect(screen.getByRole('button', { name: 'Group' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('renders nothing clickable for an empty node', () => {
    const { container } = renderItem({ title: 'Group', isEmptyNode: true })
    expect(container.querySelector('a')).toBeNull()
    expect(screen.queryByText('Group')).not.toBeInTheDocument()
  })

  it('marks the li active when the resolved entry is active', () => {
    // The entry is keyed by a generated useId(), so back the entries map with a
    // Proxy that resolves any id to an active entry — this exercises the active
    // branch regardless of the generated id.
    const activeEntries = new Proxy({} as Record<string, SidebarMenuEntry>, {
      get: (_target, key): SidebarMenuEntry | undefined =>
        typeof key === 'string' ? { id: key, exact: true, active: true } : undefined,
    })
    const { container } = renderItem(
      { title: 'Dashboard', to: '/dashboard', sidebarMenuActiveClass: 'is-active' },
      { entries: activeEntries },
    )
    const li = container.querySelector('li') as HTMLElement
    expect(li).toHaveClass('active')

    // Sanity check: an inactive entry does NOT get the active class.
    const inactiveEntries = new Proxy({} as Record<string, SidebarMenuEntry>, {
      get: (_target, key): SidebarMenuEntry | undefined =>
        typeof key === 'string' ? { id: key, exact: true, active: false } : undefined,
    })
    const { container: inactive } = renderItem(
      { title: 'Reports', to: '/reports', sidebarMenuActiveClass: 'is-active' },
      { entries: inactiveEntries },
    )
    expect(inactive.querySelector('li')).not.toHaveClass('active')
  })

  it('renders a caret when there are children and noCaret is not set', () => {
    const { container } = renderItem({
      title: 'Parent',
      to: '/parent',
      children: <SidebarMenuItem title="Child" to="/child" />,
    })
    expect(container.querySelector('.sidebar-menu__entry__chevron')).toBeInTheDocument()
  })

  it('omits the caret when noCaret is set', () => {
    const { container } = renderItem({
      title: 'Parent',
      to: '/parent',
      noCaret: true,
      children: <SidebarMenuItem title="Child" to="/child" />,
    })
    expect(container.querySelector('.sidebar-menu__entry__chevron')).toBeNull()
  })

  it('renders nested children inside a submenu list', () => {
    renderItem({
      title: 'Parent',
      to: '/parent',
      children: <SidebarMenuItem title="Child" to="/child" />,
    })
    expect(screen.getByText('Child')).toBeInTheDocument()
  })

  it('colors the icon white in dark theme', () => {
    const { container } = renderItem(
      { title: 'WithIcon', to: '/x', icon: <svg data-testid="icon" /> },
      { theme: THEME_DARK },
    )
    const icon = container.querySelector('[data-testid="icon"]')
    expect(icon).toHaveAttribute('fill', customColors.white)
  })
})
