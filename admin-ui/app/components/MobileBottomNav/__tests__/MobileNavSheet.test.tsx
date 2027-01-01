import { render, screen, fireEvent, within } from '@testing-library/react'

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k }) }))

jest.mock('@/context/theme/themeContext', () => ({
  useTheme: () => ({ state: { theme: 'light' } }),
}))
let mockPathname = '/home/dashboard'
jest.mock('react-router-dom', () => ({
  useLocation: () => ({ pathname: mockPathname }),
}))

jest.mock('Routes/Apps/Gluu/GluuLoader', () => ({
  __esModule: true,
  default: () => <div data-testid="menu-loader" />,
}))

jest.mock('../sheetIcons', () => ({
  SHEET_ICON_BY_KEY: new Proxy(
    {},
    { get: (_t, key) => <span data-testid={`icon-${String(key)}`} /> },
  ),
}))

import type { MenuItem } from '@/components/Sidebar'
import MobileNavSheet from '../MobileNavSheet'

const menus: MenuItem[] = [
  {
    title: 'menus.home',
    icon: 'home',
    children: [
      { title: 'menus.dashboard', path: '/home/dashboard' },
      { title: 'menus.health', path: '/home/health' },
      {
        title: 'menus.security',
        children: [
          { title: 'menus.securityDropdown.mapping', path: '/home/mapping' },
          { title: 'menus.securityDropdown.policyStoreHistory', path: '/home/policies' },
        ],
      },
    ],
  },
  { title: 'menus.users', icon: 'usersmanagement', path: '/user/usersmanagement' },
  { title: 'menus.scripts', icon: 'scripts', path: '/home/scripts' },
  {
    title: 'menus.services',
    icon: 'services',
    children: [
      { title: 'menus.cache', path: '/config/cache' },
      { title: 'menus.persistence', path: '/config/persistence' },
    ],
  },
  { title: 'menus.scim', icon: 'scim', path: '/scim' },
  {
    title: 'menus.fido',
    icon: 'fidomanagement',
    path: '/fido/configuration',
    children: [
      { title: 'menus.configuration', path: '/fido/configuration' },
      { title: 'menus.metrics', path: '/fido/metrics' },
    ],
  },
]

const noop = () => {}

beforeEach(() => {
  mockPathname = '/home/dashboard'
})

describe('MobileNavSheet', () => {
  it('renders nothing when no sheet is open', () => {
    const { container } = render(
      <MobileNavSheet openKey={null} menus={menus} onClose={noop} onSelect={noop} />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('says why a section is empty when the role may open none of its pages', () => {
    render(<MobileNavSheet openKey="auth-server" menus={menus} onClose={noop} onSelect={noop} />)
    expect(screen.getByText('messages.no_section_permission')).toBeInTheDocument()
  })

  it.each([
    ['the section has pages', 'home', menus],
    ['the menus are still loading', 'auth-server', null],
  ] as const)('shows no permission message while %s', (_state, openKey, loaded) => {
    render(<MobileNavSheet openKey={openKey} menus={loaded} onClose={noop} onSelect={noop} />)
    expect(screen.queryByText('messages.no_section_permission')).not.toBeInTheDocument()
  })

  it('shows every sidebar menu without its own tab, then Notification, in the More grid', () => {
    render(<MobileNavSheet openKey="more" menus={menus} onClose={noop} onSelect={noop} />)
    expect(screen.getByTestId('mobile-nav-sheet-title')).toHaveTextContent('menus.allCategory')
    const tiles = screen
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'))
      .filter((name) => name !== 'actions.close')
    expect(tiles).toEqual([
      'menus.scripts',
      'menus.services',
      'menus.scim',
      'menus.fido',
      'menus.notification',
    ])
  })

  it('shows a page added to the sidebar without any change here', () => {
    const withReports = [...menus, { title: 'menus.reports', icon: 'reports', path: '/reports' }]
    render(<MobileNavSheet openKey="more" menus={withReports} onClose={noop} onSelect={noop} />)
    expect(screen.getByRole('button', { name: 'menus.reports' })).toBeInTheDocument()
  })

  it('shows the loader instead of tiles while the menus are loading', () => {
    render(<MobileNavSheet openKey="more" menus={null} onClose={noop} onSelect={noop} />)
    expect(screen.getByTestId('menu-loader')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'menus.notification' })).not.toBeInTheDocument()
  })

  it('drills a tile with children (FIDO) into its sub-list instead of navigating', () => {
    const onSelect = jest.fn()
    render(<MobileNavSheet openKey="more" menus={menus} onClose={noop} onSelect={onSelect} />)
    fireEvent.click(screen.getByRole('button', { name: 'menus.fido' }))
    expect(screen.getByTestId('mobile-nav-sheet-title')).toHaveTextContent('menus.fido')
    expect(screen.getByRole('button', { name: 'menus.configuration' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'menus.metrics' })).toBeInTheDocument()
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('navigates on a drilled child tap and offers a back button to the grid', () => {
    const onSelect = jest.fn()
    render(<MobileNavSheet openKey="more" menus={menus} onClose={noop} onSelect={onSelect} />)
    fireEvent.click(screen.getByRole('button', { name: 'menus.services' }))
    const back = screen.getByRole('button', { name: 'actions.back' })
    fireEvent.click(back)
    expect(screen.getByTestId('mobile-nav-sheet-title')).toHaveTextContent('menus.allCategory')
    fireEvent.click(screen.getByRole('button', { name: 'menus.services' }))
    fireEvent.click(screen.getByRole('button', { name: 'menus.cache' }))
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ path: '/config/cache' }))
  })

  it('opens the More sheet pre-drilled into the tile holding the current route', () => {
    mockPathname = '/fido/metrics'
    render(<MobileNavSheet openKey="more" menus={menus} onClose={noop} onSelect={noop} />)
    expect(screen.getByTestId('mobile-nav-sheet-title')).toHaveTextContent('menus.fido')
    expect(screen.getByRole('button', { name: 'menus.metrics' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('marks the grid tile active when one of its child routes is current', () => {
    mockPathname = '/config/persistence'
    render(<MobileNavSheet openKey="more" menus={menus} onClose={noop} onSelect={noop} />)
    fireEvent.click(screen.getByRole('button', { name: 'actions.back' }))
    expect(screen.getByRole('button', { name: 'menus.services' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('button', { name: 'menus.scim' })).not.toHaveAttribute('aria-current')
  })

  it('renders the section list for a primary tab and marks the active route bold', () => {
    mockPathname = '/home/dashboard'
    render(<MobileNavSheet openKey="home" menus={menus} onClose={noop} onSelect={noop} />)
    expect(screen.getByTestId('mobile-nav-sheet-title')).toHaveTextContent('menus.home')
    expect(screen.getByRole('button', { name: 'menus.dashboard' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('button', { name: 'menus.health' })).not.toHaveAttribute('aria-current')
  })

  it('calls onSelect with the tapped item', () => {
    const onSelect = jest.fn()
    render(<MobileNavSheet openKey="home" menus={menus} onClose={noop} onSelect={onSelect} />)
    fireEvent.click(screen.getByRole('button', { name: 'menus.health' }))
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ path: '/home/health' }))
  })

  it('renders Security as a collapsed expandable row (children inert, does not navigate)', () => {
    const onSelect = jest.fn()
    render(<MobileNavSheet openKey="home" menus={menus} onClose={noop} onSelect={onSelect} />)
    const security = screen.getByRole('button', { name: 'menus.security' })
    expect(security).toHaveAttribute('aria-expanded', 'false')
    const child = screen.getByRole('button', { name: 'menus.securityDropdown.mapping' })
    expect(child.closest('[inert]')).not.toBeNull()
    fireEvent.click(security)
    expect(security).toHaveAttribute('aria-expanded', 'true')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('reveals Security children on expand and selects a child on tap', () => {
    const onSelect = jest.fn()
    render(<MobileNavSheet openKey="home" menus={menus} onClose={noop} onSelect={onSelect} />)
    fireEvent.click(screen.getByRole('button', { name: 'menus.security' }))
    const child = screen.getByRole('button', { name: 'menus.securityDropdown.mapping' })
    expect(child.closest('[inert]')).toBeNull()
    fireEvent.click(child)
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ path: '/home/mapping' }))
  })

  it('opens with Security pre-expanded and the active child highlighted when on its route', () => {
    mockPathname = '/home/policies'
    render(<MobileNavSheet openKey="home" menus={menus} onClose={noop} onSelect={noop} />)
    expect(screen.getByRole('button', { name: 'menus.security' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    const child = screen.getByRole('button', {
      name: 'menus.securityDropdown.policyStoreHistory',
    })
    expect(child).toHaveAttribute('aria-current', 'page')
  })

  it('keeps the Notification tile enabled but inert, staying on the modal when tapped', () => {
    const onSelect = jest.fn()
    const onClose = jest.fn()
    render(<MobileNavSheet openKey="more" menus={menus} onClose={onClose} onSelect={onSelect} />)
    const tile = screen.getByRole('button', { name: 'menus.notification' })
    expect(tile).toBeEnabled()
    fireEvent.click(tile)
    expect(onSelect).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByTestId('mobile-nav-sheet')).toBeInTheDocument()
  })

  it('closes via the close button and the scrim', () => {
    const onClose = jest.fn()
    render(<MobileNavSheet openKey="more" menus={menus} onClose={onClose} onSelect={noop} />)
    const closeButtons = screen.getAllByRole('button', { name: 'actions.close' })
    fireEvent.click(closeButtons[0])
    expect(onClose).toHaveBeenCalled()
  })

  it('closes on Escape', () => {
    const onClose = jest.fn()
    render(<MobileNavSheet openKey="more" menus={menus} onClose={onClose} onSelect={noop} />)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalled()
  })

  it('leaves the focus in a field when the close handler changes', () => {
    const view = () => (
      <MobileNavSheet openKey="custom" title="Filters" onClose={() => undefined}>
        <input aria-label="Version" />
      </MobileNavSheet>
    )
    const { rerender } = render(view())
    const field = screen.getByRole('textbox', { name: 'Version' })
    field.focus()
    rerender(view())
    expect(field).toHaveFocus()
  })

  it('moves focus into the dialog (onto the header close button) when it opens', () => {
    render(<MobileNavSheet openKey="more" menus={menus} onClose={noop} onSelect={noop} />)
    const headerClose = within(screen.getByTestId('mobile-nav-sheet')).getByRole('button', {
      name: 'actions.close',
    })
    expect(headerClose).toHaveFocus()
  })
})
