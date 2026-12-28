import { useEffect } from 'react'
import { render, screen, fireEvent, within } from '@testing-library/react'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import GluuTabs from 'Routes/Apps/Gluu/GluuTabs'
import type { GluuTabsProps } from 'Routes/Apps/Gluu/types/GluuComponentPropsTypes'

const baseProps = (overrides: Partial<GluuTabsProps> = {}): GluuTabsProps => ({
  tabNames: ['General', 'Advanced'],
  tabToShow: (id: string) => <div>Panel {id}</div>,
  ...overrides,
})

const MountProbe = ({ id, mounted }: { id: string; mounted: string[] }) => {
  useEffect(() => {
    mounted.push(id)
  }, [id, mounted])
  return <div>Panel {id}</div>
}

const renderTabs = (props: GluuTabsProps) =>
  render(
    <AppTestWrapper>
      <GluuTabs {...props} />
    </AppTestWrapper>,
  )

describe('GluuTabs', () => {
  it('renders a tab per tabNames entry with a data-testid', () => {
    renderTabs(baseProps())
    expect(screen.getByTestId('General')).toBeInTheDocument()
    expect(screen.getByTestId('Advanced')).toBeInTheDocument()
    expect(screen.getAllByRole('tab')).toHaveLength(2)
  })

  it('renders the active tab panel content and hides inactive panels', () => {
    renderTabs(baseProps())
    expect(screen.getByText('Panel General')).toBeInTheDocument()

    const panels = screen.getAllByRole('tabpanel', { hidden: true })
    expect(panels).toHaveLength(2)
    expect(panels[0]).not.toHaveAttribute('hidden')
    expect(panels[1]).toHaveAttribute('hidden')
  })

  it('switches the panel and calls onTabChange when a tab is clicked', () => {
    const onTabChange = jest.fn()
    renderTabs(baseProps({ onTabChange }))

    fireEvent.click(screen.getByTestId('Advanced'))

    expect(onTabChange.mock.calls).toEqual([[0], [1]])
    expect(screen.getByText('Panel Advanced')).toBeInTheDocument()
  })

  it('keeps the scroll arrows on phones', () => {
    const originalObserver = window.IntersectionObserver
    window.IntersectionObserver = jest.fn((onChange: IntersectionObserverCallback) => {
      const observer: IntersectionObserver = {
        root: null,
        rootMargin: '',
        scrollMargin: '',
        thresholds: [],
        disconnect: jest.fn(),
        unobserve: jest.fn(),
        takeRecords: () => [],
        observe: (target) => {
          const bounds = target.getBoundingClientRect()
          onChange(
            [
              {
                target,
                time: 0,
                isIntersecting: false,
                intersectionRatio: 0,
                boundingClientRect: bounds,
                intersectionRect: bounds,
                rootBounds: null,
              },
            ],
            observer,
          )
        },
      }
      return observer
    })

    const { container } = renderTabs(baseProps())
    const arrows = container.querySelectorAll('.MuiTabs-scrollButtons')
    window.IntersectionObserver = originalObserver

    expect(arrows).toHaveLength(2)
    arrows.forEach((arrow) => expect(arrow).not.toHaveClass('MuiTabs-scrollButtonsHideMobile'))
  })

  it('shows the description of the open tab above its content', () => {
    renderTabs(
      baseProps({
        tabNames: [
          { name: 'General', description: 'Basic settings.' },
          { name: 'Advanced', description: 'Expert settings.' },
        ],
      }),
    )
    const panel = screen.getByRole('tabpanel')
    expect(panel).toHaveTextContent(/^Basic settings\.Panel General$/)

    fireEvent.click(screen.getByTestId('Advanced'))
    expect(screen.getByRole('tabpanel')).toHaveTextContent(/^Expert settings\.Panel Advanced$/)
  })

  it('builds the ids from idPrefix so two tab groups can share a page', () => {
    render(
      <AppTestWrapper>
        <GluuTabs {...baseProps()} />
        <GluuTabs {...baseProps({ idPrefix: 'row-1' })} />
      </AppTestWrapper>,
    )
    expect(screen.getAllByRole('tab').map(({ id }) => id)).toEqual([
      'simple-tab-0',
      'simple-tab-1',
      'row-1-tab-0',
      'row-1-tab-1',
    ])
    const [, prefixed] = screen.getAllByRole('tabpanel')
    expect(prefixed).toHaveAttribute('id', 'row-1-tabpanel-0')
    expect(prefixed).toHaveAttribute('aria-labelledby', 'row-1-tab-0')
  })

  it('selects the initial tab according to defaultTab', () => {
    renderTabs(baseProps({ defaultTab: 1 }))
    expect(screen.getByText('Panel Advanced')).toBeInTheDocument()

    const panels = screen.getAllByRole('tabpanel', { hidden: true })
    expect(panels[0]).toHaveAttribute('hidden')
    expect(panels[1]).not.toHaveAttribute('hidden')
  })

  it('renders the rightAction when provided', () => {
    renderTabs(baseProps({ rightAction: <button type="button">Extra Action</button> }))
    expect(screen.getByRole('button', { name: 'Extra Action' })).toBeInTheDocument()
  })

  it('supports object tab entries and uses their id for tabToShow', () => {
    renderTabs(
      baseProps({
        tabNames: [
          { name: 'First', id: 'first-id' },
          { name: 'Second', id: 'second-id' },
        ],
        tabToShow: (id: string) => <div>Content for {id}</div>,
      }),
    )

    expect(screen.getByTestId('First')).toBeInTheDocument()
    expect(screen.getByTestId('Second')).toBeInTheDocument()
    expect(screen.getByText('Content for first-id')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('Second'))
    expect(screen.getByText('Content for second-id')).toBeInTheDocument()
  })

  it('renders the tab label inside each tab element', () => {
    renderTabs(baseProps())
    const generalTab = screen.getByTestId('General')
    expect(within(generalTab).getByText('General')).toBeInTheDocument()
  })

  it('restores the last selected tab when the page is opened again', () => {
    window.history.pushState({}, '', '/tabs-restore')
    const tabNames = ['Alpha', 'Beta']
    const first = renderTabs(baseProps({ tabNames }))
    fireEvent.click(screen.getByTestId('Beta'))
    first.unmount()

    const onTabChange = jest.fn()
    renderTabs(baseProps({ tabNames, onTabChange }))

    expect(screen.getByText('Panel Beta')).toBeInTheDocument()
    expect(onTabChange).toHaveBeenCalledWith(1)
  })

  it('lets a requested defaultTab win over the saved tab and saves it', () => {
    window.history.pushState({}, '', '/tabs-requested')
    const tabNames = ['Alpha', 'Beta', 'Gamma']
    const first = renderTabs(baseProps({ tabNames }))
    fireEvent.click(screen.getByTestId('Gamma'))
    first.unmount()

    const requested = renderTabs(baseProps({ tabNames, defaultTab: 1 }))
    expect(screen.getByText('Panel Beta')).toBeInTheDocument()
    requested.unmount()

    const onTabChange = jest.fn()
    renderTabs(baseProps({ tabNames, onTabChange }))
    expect(screen.getByText('Panel Beta')).toBeInTheDocument()
    expect(onTabChange).toHaveBeenCalledWith(1)
  })

  it('keeps the saved tab when the same history entry is shown again', () => {
    window.history.pushState({ key: 'entry-1', usr: null, idx: 0 }, '', '/tabs-replay')
    const tabNames = ['Alpha', 'Beta', 'Gamma']
    const first = renderTabs(baseProps({ tabNames, defaultTab: 1 }))
    expect(screen.getByText('Panel Beta')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('Gamma'))
    first.unmount()

    const replay = renderTabs(baseProps({ tabNames, defaultTab: 1 }))
    expect(screen.getByText('Panel Gamma')).toBeInTheDocument()
    replay.unmount()

    window.history.pushState({ key: 'entry-2', usr: null, idx: 1 }, '', '/tabs-replay')
    renderTabs(baseProps({ tabNames, defaultTab: 1 }))
    expect(screen.getByText('Panel Beta')).toBeInTheDocument()
  })

  it('lets the URL pick navigation tabs and never mounts a saved tab first', () => {
    window.history.pushState({}, '', '/nav-one')
    const tabNames = [
      { name: 'NavOne', path: '/nav-one' },
      { name: 'NavTwo', path: '/nav-two' },
    ]
    const mounted: string[] = []
    const tabToShow = (id: string) => <MountProbe id={id} mounted={mounted} />
    const first = renderTabs(baseProps({ tabNames, tabToShow, withNavigation: true }))
    fireEvent.click(screen.getByTestId('NavTwo'))
    expect(window.location.pathname).toBe('/nav-two')
    first.unmount()

    window.history.pushState({}, '', '/nav-one')
    mounted.length = 0
    renderTabs(baseProps({ tabNames, tabToShow, withNavigation: true }))

    expect(screen.getByText('Panel NavOne')).toBeInTheDocument()
    expect(mounted).toEqual(['NavOne'])
  })
})
