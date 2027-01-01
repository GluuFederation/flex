import React from 'react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Provider } from 'react-redux'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { combineReducers, configureStore } from '@reduxjs/toolkit'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import getThemeColor from '@/context/theme/config'
import { DEFAULT_THEME, THEME_DARK, THEME_LIGHT } from '@/context/theme/constants'
import i18n from '@/i18n'
import { LANG_CODES, STORAGE_KEYS } from '@/constants'
import { storage } from '@/utils/storage'
import { createDate } from '@/utils/dayjsUtils'
import LockAuditLogsPage from 'Plugins/jans-lock/components/LockAuditLogsPage'
import LockHealthPage from 'Plugins/jans-lock/components/LockHealthPage'
import LockTelemetryPage from 'Plugins/jans-lock/components/LockTelemetryPage'

const mockDatePicker = jest.fn()
const mockRefetch = jest.fn()
const mockWriteText = jest.fn()

jest.mock('@/cedarling', () => ({
  useCedarling: jest.fn(),
  ADMIN_UI_RESOURCES: { Lock: 'Lock' },
  CEDAR_RESOURCE_SCOPES: { Lock: ['read', 'write'] },
}))

jest.mock('@/components/GluuDatePicker', () => {
  const { GluuDatePicker } = jest.requireActual('@/components/GluuDatePicker')
  return {
    GluuDatePicker: (props: object) => {
      mockDatePicker(props)
      return <GluuDatePicker {...props} />
    },
  }
})

jest.mock('JansConfigApi', () => ({
  useRequestLockLogRecordsEventRange: jest.fn(),
  requestLockHealthRecordsEventRange: jest.fn(),
  useRequestLockTelemetryRecordsEventRange: jest.fn(),
  getRequestLockLogRecordsEventRangeQueryKey: (params: object) => ['log', params],
  getRequestLockHealthRecordsEventRangeQueryKey: (params?: object) => [
    'health',
    ...(params ? [params] : []),
  ],
  getRequestLockTelemetryRecordsEventRangeQueryKey: (params: object) => ['telemetry', params],
}))

const HOOKS = {
  log: 'useRequestLockLogRecordsEventRange',
  telemetry: 'useRequestLockTelemetryRecordsEventRange',
} as const

const hook = (kind: keyof typeof HOOKS): jest.Mock => jest.requireMock('JansConfigApi')[HOOKS[kind]]

const getHealth: jest.Mock = jest.requireMock('JansConfigApi').requestLockHealthRecordsEventRange

const setEntries = (kind: keyof typeof HOOKS, data?: object[], rest: object = {}) =>
  hook(kind).mockReturnValue({
    data,
    isFetching: false,
    isError: false,
    refetch: mockRefetch,
    ...rest,
  })

const setCanRead = (canRead: boolean) =>
  jest.requireMock('@/cedarling').useCedarling.mockReturnValue({
    hasCedarReadPermission: jest.fn(() => canRead),
    hasCedarWritePermission: jest.fn(() => false),
    authorizeHelper: jest.fn(),
  })

const store = configureStore({
  reducer: combineReducers({
    authReducer: (state = { permissions: [] }) => state,
    toastReducer: (
      state: { message: string }[] = [],
      action: { type: string; payload?: object },
    ) =>
      action.type.startsWith('toast/') ? [...state, action.payload as { message: string }] : state,
    noReducer: (state = {}) => state,
  }),
})

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
const invalidate = jest.spyOn(queryClient, 'invalidateQueries')

const renderPage = (Page: React.FC) =>
  render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <AppTestWrapper>
          <Page />
        </AppTestWrapper>
      </QueryClientProvider>
    </Provider>,
  )

const searchedWith = (kind: keyof typeof HOOKS) => hook(kind).mock.calls.at(-1)?.[0]
const field = (name: RegExp) => screen.getByRole('textbox', { name })
const type = (name: RegExp, value: string) => fireEvent.change(field(name), { target: { value } })
const search = () => fireEvent.keyDown(field(/request id/i), { key: 'Enter' })
const openFilters = () => fireEvent.click(screen.getByRole('button', { name: 'Filters' }))
const applyFilter = () => fireEvent.click(screen.getByRole('button', { name: 'Apply Filter' }))
const datePicker = () => mockDatePicker.mock.calls.at(-1)?.[0]
const pickDay = async (daysAgo: number, dates: ('Start' | 'End')[]) => {
  const day = createDate().subtract(daysAgo, 'day')
  const range = { Start: day.startOf('day'), End: day.endOf('day') }
  for (const name of dates) {
    await act(async () => datePicker()[`on${name}DateChange`](range[name]))
  }
}
const expand = (index = 0) =>
  fireEvent.click(screen.getAllByRole('button', { name: /expand/i })[index])

const DATE_ORDER_ERROR = 'Start date cannot be after end date'

const LOG = {
  inum: 'log-1',
  creationDate: '2026-12-02T10:02:12Z',
  eventTime: '2026-12-02T10:02:11.196Z',
  service: 'lock',
  nodeName: 'node-1',
  eventType: 'decision',
  severityLevel: 'INFO',
  action: 'Jans::Action::"read"',
  requestedResource: 'Document::"d-17"',
  principalId: 'user-0042',
  clientId: 'client-0001',
  decisionResult: 'ALLOW',
  requestId: 'req-7f3a90',
  policyStoreId: 'ps-0001',
  policyStoreVersion: '1.4.0',
  contextInformation: { key1: 'value1', key2: 'value2' },
}

beforeAll(() => {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: mockWriteText },
  })
})

beforeEach(() => {
  jest.clearAllMocks()
  storage.set(STORAGE_KEYS.INIT_THEME, DEFAULT_THEME)
  mockWriteText.mockResolvedValue(undefined)
  setCanRead(true)
  setEntries('log', [LOG])
  queryClient.clear()
  getHealth.mockResolvedValue([])
  setEntries('telemetry', [])
})

describe('LockAuditLogsPage', () => {
  it('lists the entries of the last month with the newest first', () => {
    setEntries('log', [
      { ...LOG, inum: 'old', eventTime: '2026-12-02T08:00:00Z', decisionResult: 'DENY' },
      LOG,
    ])
    renderPage(LockAuditLogsPage)
    const entries = screen.getAllByText('user-0042 read Document::"d-17"')
    expect(entries).toHaveLength(2)
    const [first, second] = entries.map((entry) => entry.closest('tr') as HTMLElement)
    expect(within(first).getByText('ALLOW')).toBeInTheDocument()
    expect(within(second).getByText('DENY')).toBeInTheDocument()
    expect(searchedWith('log')).toEqual({
      eventStartDate: createDate().subtract(1, 'month').startOf('day').toISOString(),
      eventEndDate: expect.stringMatching(/:59\.999Z$/),
      limit: 1000,
    })
  })

  it('shows date, time and text together in the log entry, like the Admin UI audit log', () => {
    renderPage(LockAuditLogsPage)
    expect(screen.getAllByRole('columnheader').map(({ textContent }) => textContent)).toEqual([
      '',
      '#',
      'Decision',
      'Log Entry',
    ])
    const local = createDate(LOG.eventTime)
    const cell = screen.getByText('user-0042 read Document::"d-17"').closest('td') as HTMLElement
    expect(within(cell).getByText(local.format('DD-MM-YYYY'))).toBeInTheDocument()
    expect(within(cell).getByText(local.format('HH:mm:ss'))).toBeInTheDocument()
  })

  it('keeps the text on one line until the entry is opened', () => {
    renderPage(LockAuditLogsPage)
    const text = () => screen.getByText('user-0042 read Document::"d-17"')
    expect(text()).toHaveStyle({ whiteSpace: 'nowrap', textOverflow: 'ellipsis' })
    expand()
    expect(text()).not.toHaveStyle({ whiteSpace: 'nowrap' })
  })

  it.each([THEME_LIGHT, THEME_DARK])(
    'makes an info severity stand out in the %s theme',
    (theme) => {
      storage.set(STORAGE_KEYS.INIT_THEME, theme)
      renderPage(LockAuditLogsPage)
      expand()
      const { backgroundColor, textColor } = getThemeColor(theme).formFooter.apply
      expect(screen.getByText('INFO')).toHaveStyle({ backgroundColor, color: textColor })
    },
  )

  it('shows the details of an entry and leaves out what the server did not send', () => {
    renderPage(LockAuditLogsPage)
    expand()
    ;[
      'req-7f3a90',
      'decision',
      'INFO',
      'client-0001',
      'node-1',
      'key1=value1',
      'key2=value2',
      createDate(LOG.creationDate).format('DD-MM-YYYY HH:mm:ss'),
    ].forEach((text) => expect(screen.getByText(text)).toBeInTheDocument())
    expect(screen.queryByText('JTI:')).not.toBeInTheDocument()
  })

  it('shows the policy store ID and the version as two fields, named like the search fields', () => {
    renderPage(LockAuditLogsPage)
    expand()
    const row = (label: string) =>
      screen.getAllByText(`${label}:`).map((element) => element.parentElement?.parentElement)
    expect(row('Policy Store ID').at(-1)).toHaveTextContent('Policy Store ID:ps-0001')
    expect(row('Policy Store Version').at(-1)).toHaveTextContent('Policy Store Version:1.4.0')
    expect(field(/^policy store id/i)).toBeInTheDocument()
    expect(field(/^policy store version/i)).toBeInTheDocument()
  })

  it('shows a dash for a decision the server did not send', () => {
    setEntries('log', [{ ...LOG, decisionResult: undefined }])
    renderPage(LockAuditLogsPage)
    expect(screen.getByText('—')).toBeInTheDocument()
  })

  it('shows a dash for an entry without a principal, action and resource', () => {
    setEntries('log', [
      { ...LOG, principalId: undefined, action: undefined, requestedResource: undefined },
    ])
    renderPage(LockAuditLogsPage)
    const cell = screen.getByText('—').closest('td') as HTMLElement
    expect(
      within(cell).getByText(createDate(LOG.eventTime).format('DD-MM-YYYY')),
    ).toBeInTheDocument()
  })

  it('searches right away with Enter', async () => {
    renderPage(LockAuditLogsPage)
    type(/request id/i, ' req-1 ')
    type(/version/i, '1.4.0')
    expect(searchedWith('log')).not.toHaveProperty('requestId')

    search()
    await waitFor(() =>
      expect(searchedWith('log')).toMatchObject({
        requestId: 'req-1',
        policyStoreVersion: '1.4.0',
      }),
    )
    expect(searchedWith('log')).not.toHaveProperty('policyStoreId')
    expect(invalidate).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: ['log', searchedWith('log')] }),
    )
  })

  it('searches once, a moment after the last key', async () => {
    renderPage(LockAuditLogsPage)
    expect(screen.queryByRole('button', { name: 'Search' })).not.toBeInTheDocument()
    type(/request id/i, 'req')
    type(/request id/i, 'req-1')
    type(/version/i, '1.4.0')
    expect(searchedWith('log')).not.toHaveProperty('requestId')

    await waitFor(
      () =>
        expect(searchedWith('log')).toMatchObject({
          requestId: 'req-1',
          policyStoreVersion: '1.4.0',
        }),
      { timeout: 3000 },
    )
    expect(invalidate).toHaveBeenCalledTimes(1)
  })

  it('keeps only the dates in the popup', async () => {
    renderPage(LockAuditLogsPage)
    expect(screen.queryByText('Start Date:')).not.toBeInTheDocument()

    openFilters()
    expect(await screen.findByText('Start Date:')).toBeInTheDocument()
    expect(screen.getByText('End Date:')).toBeInTheDocument()
    expect(document.querySelector('[aria-invalid="true"]')).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Search Filter' })).not.toBeInTheDocument()
  })

  it('searches right away when only the dates are applied', async () => {
    renderPage(LockAuditLogsPage)
    openFilters()
    applyFilter()
    await waitFor(() => expect(invalidate).toHaveBeenCalledTimes(1))
  })

  it('searches with the typed fields when the dates are applied', async () => {
    renderPage(LockAuditLogsPage)
    type(/request id/i, 'req-1')
    openFilters()
    applyFilter()
    await waitFor(() => expect(searchedWith('log')).toHaveProperty('requestId', 'req-1'), {
      timeout: 3000,
    })
    expect(invalidate).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Apply Filter' })).not.toBeInTheDocument()
  })

  it('keeps the typed fields when the popup is closed without applying', () => {
    renderPage(LockAuditLogsPage)
    type(/request id/i, 'req-1')
    openFilters()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('button', { name: 'Apply Filter' })).not.toBeInTheDocument()
    expect(field(/request id/i)).toHaveValue('req-1')
    expect(searchedWith('log')).not.toHaveProperty('requestId')
  })

  it('restores a valid range when other dates are cancelled', async () => {
    renderPage(LockAuditLogsPage)
    openFilters()
    await pickDay(4, ['Start', 'End'])
    applyFilter()
    await waitFor(() => expect(invalidate).toHaveBeenCalledTimes(1))
    const { startDate, endDate } = datePicker()

    fireEvent.click(screen.getByRole('button', { name: 'Filters (1)' }))
    await pickDay(2, ['End', 'Start'])
    await act(async () => fireEvent.keyDown(document, { key: 'Escape' }))
    fireEvent.click(screen.getByRole('button', { name: 'Filters (1)' }))

    expect(datePicker()).toMatchObject({ startDate, endDate })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Apply Filter' })).toBeEnabled()
  })

  it('explains a wrong date range in the popup and does not apply it', async () => {
    renderPage(LockAuditLogsPage)
    openFilters()
    await pickDay(40, ['End'])
    expect(await screen.findByRole('alert')).toHaveTextContent(DATE_ORDER_ERROR)
    expect(screen.getByRole('button', { name: 'Apply Filter' })).toBeDisabled()
    expect(invalidate).not.toHaveBeenCalled()
  })

  it('does not load the previous search again when a filter is removed', async () => {
    renderPage(LockAuditLogsPage)
    type(/version/i, '1.4.0')
    search()
    await waitFor(() => expect(searchedWith('log')).toHaveProperty('policyStoreVersion', '1.4.0'))
    const previous = ['log', searchedWith('log')]
    queryClient.setQueryData(previous, [LOG])

    type(/version/i, '')
    search()
    await waitFor(() => expect(searchedWith('log')).not.toHaveProperty('policyStoreVersion'))
    expect(queryClient.getQueryState(previous)?.isInvalidated).toBe(false)
  })

  it('has no limit field, like the other list pages', () => {
    renderPage(LockAuditLogsPage)
    expect(screen.queryByRole('textbox', { name: /limit/i })).not.toBeInTheDocument()
  })

  it('goes back to the default search with Refresh', async () => {
    renderPage(LockAuditLogsPage)
    type(/request id/i, 'req-1')
    search()
    await waitFor(() => expect(searchedWith('log')).toHaveProperty('requestId', 'req-1'))

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    await waitFor(() => expect(searchedWith('log')).not.toHaveProperty('requestId'))
    expect(field(/request id/i)).toHaveValue('')
  })

  it('says when the limit cut the result', () => {
    const { unmount } = renderPage(LockAuditLogsPage)
    expect(screen.queryByText(/stopped at its limit/i)).not.toBeInTheDocument()
    unmount()

    setEntries(
      'log',
      Array.from({ length: 1000 }, (_, index) => ({ ...LOG, inum: `log-${index}` })),
    )
    renderPage(LockAuditLogsPage)
    expect(screen.getByText(/stopped at its limit of 1000 entries/i)).toBeInTheDocument()
  })

  it.each([THEME_LIGHT, THEME_DARK])('keeps the limit notice readable in %s', (theme) => {
    storage.set(STORAGE_KEYS.INIT_THEME, theme)
    setEntries(
      'log',
      Array.from({ length: 1000 }, (_, index) => ({ ...LOG, inum: `log-${index}` })),
    )
    renderPage(LockAuditLogsPage)
    expect(screen.getByText(/stopped at its limit/i)).toHaveStyle({
      color: getThemeColor(theme).fontColor,
    })
  })

  it('shows the load error with a retry', () => {
    setEntries('log', undefined, { isError: true })
    renderPage(LockAuditLogsPage)
    fireEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(mockRefetch).toHaveBeenCalledTimes(1)
  })

  it('does not keep old entries on screen when a new search fails', () => {
    setEntries(
      'log',
      Array.from({ length: 1000 }, (_, index) => ({ ...LOG, inum: `log-${index}` })),
      { isError: true },
    )
    renderPage(LockAuditLogsPage)
    expect(screen.queryByText('user-0042 read Document::"d-17"')).not.toBeInTheDocument()
    expect(screen.queryByText(/stopped at its limit/i)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument()
  })

  it('says when nothing was found', () => {
    setEntries('log', [])
    renderPage(LockAuditLogsPage)
    expect(screen.getByText('No entries found for this search')).toBeInTheDocument()
  })

  it('does not say that nothing was found before the server answers', () => {
    setEntries('log', undefined, { isFetching: true })
    renderPage(LockAuditLogsPage)
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.queryByText('No entries found for this search')).not.toBeInTheDocument()
  })

  it('asks the server for nothing without read permission', () => {
    setCanRead(false)
    renderPage(LockAuditLogsPage)
    expect(hook('log').mock.calls.at(-1)?.[1].query.enabled).toBe(false)
    expect(screen.queryByRole('button', { name: 'Refresh' })).not.toBeInTheDocument()
  })
})

describe('LockHealthPage', () => {
  const REPORT = {
    inum: 'health-1',
    eventTime: '2026-12-02T10:00:02Z',
    service: 'Cedarling',
    nodeName: 'node-1',
    status: 'running',
    engineStatus: { core: 'success' },
  }
  const FAILING = {
    ...REPORT,
    inum: 'health-2',
    service: 'Lock Server',
    nodeName: 'node-2',
    status: 'degraded',
    engineStatus: { core: 'success', policy_store: 'failure' },
  }
  const STOPPED = { ...REPORT, inum: 'health-3', nodeName: 'node-3', status: 'stopped' }
  const nodes = () => screen.queryAllByText(/^node-\d+$/).map(({ textContent }) => textContent)
  const showNodes = async (reports: object[]) => {
    getHealth.mockResolvedValue(reports)
    renderPage(LockHealthPage)
    await waitFor(() => expect(nodes()).not.toHaveLength(0))
  }
  const cellsOf = (node: string) =>
    within(screen.getByText(node).closest('tr') as HTMLElement)
      .getAllByRole('cell')
      .map(({ textContent }) => textContent)
  const searchNodes = async (text: string) => {
    type(/^nodes/i, text)
    await act(async () => fireEvent.keyDown(field(/^nodes/i), { key: 'Enter' }))
  }

  it('lists every node in a table, stopped nodes first, then the other problems', async () => {
    await showNodes([REPORT, FAILING, STOPPED])
    expect(screen.getAllByRole('columnheader').map(({ textContent }) => textContent)).toEqual([
      '',
      'Date',
      'Time',
      'Service',
      'Node',
      'Status',
      'Components',
    ])
    const local = createDate(REPORT.eventTime)
    const reported = ['', local.format('DD-MM-YYYY'), local.format('HH:mm:ss')]
    expect(nodes()).toEqual(['node-3', 'node-2', 'node-1'])
    expect(cellsOf('node-3').slice(3, 6)).toEqual(['Cedarling', 'node-3', 'Inactive'])
    expect(cellsOf('node-2')).toEqual([
      ...reported,
      'Lock Server',
      'node-2',
      'Degraded',
      '2 components1 not ok',
    ])
    expect(cellsOf('node-1')).toEqual([
      ...reported,
      'Cedarling',
      'node-1',
      'Active',
      '1 componentall ok',
    ])
  })

  it('has one search field, then Search and Refresh, and no dates', async () => {
    await showNodes([REPORT])
    expect(screen.getAllByRole('textbox')).toEqual([field(/^nodes/i)])
    expect(screen.queryByText('Start Date:')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Filters' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Search' }).nextElementSibling).toBe(
      screen.getByRole('button', { name: 'Refresh' }),
    )
  })

  it('shows and hides the component statuses of a node', async () => {
    await showNodes([FAILING])
    expect(screen.queryByText('policy store')).not.toBeInTheDocument()
    expand()
    expect(screen.getByText('Component')).toBeInTheDocument()
    expect(cellsOf('policy store')).toEqual(['policy store', 'failure'])
    expect(cellsOf('core')).toEqual(['core', 'success'])
    fireEvent.click(screen.getByRole('button', { name: /collapse/i }))
    expect(screen.queryByText('policy store')).not.toBeInTheDocument()
  })

  it.each([
    ['green when all are fine', { core: 'ok', data: 'success' }, 'all ok', 'filledBadgeBg'],
    ['red when some are not', { core: 'stale', data: 'error' }, '2 not ok', 'statusInactive'],
  ] as const)('counts the components, in %s', async (_name, engineStatus, label, color) => {
    await showNodes([{ ...REPORT, engineStatus }])
    expect(screen.getByText('2 components')).toBeInTheDocument()
    expect(screen.getByText(label)).toHaveStyle({
      backgroundColor: getThemeColor(DEFAULT_THEME).badges[color],
    })
  })

  it('says when a node reported no component', async () => {
    await showNodes([{ ...REPORT, engineStatus: undefined }])
    expect(cellsOf('node-1').at(-1)).toBe('—')
    expand()
    expect(screen.getByText('No component statuses were reported')).toBeInTheDocument()
  })

  it.each([
    ['running', 'Active', 'filledBadgeBg'],
    ['stopped', 'Inactive', 'statusInactive'],
  ] as const)('shows a %s node as %s in its own color', async (status, label, color) => {
    await showNodes([{ ...REPORT, status }])
    expect(screen.getByText(label)).toHaveStyle({
      backgroundColor: getThemeColor(DEFAULT_THEME).badges[color],
    })
  })

  it.each([THEME_LIGHT, THEME_DARK])(
    'tells Degraded and Unknown apart in the %s theme',
    async (theme) => {
      storage.set(STORAGE_KEYS.INIT_THEME, theme)
      await showNodes([FAILING, { ...REPORT, status: 'starting' }])
      const { warningColor, badges, settings } = getThemeColor(theme)
      expect(screen.getByText('Degraded')).toHaveStyle({
        backgroundColor: warningColor,
        color: badges.filledWarningText,
      })
      expect(screen.getByText('Unknown')).toHaveStyle({
        backgroundColor: settings.formInputBackground,
      })
    },
  )

  it('shows a dash for everything the server did not send', async () => {
    getHealth.mockResolvedValue([{ inum: 'health-4', status: 'running' }])
    renderPage(LockHealthPage)
    const row = (await screen.findByText('Active')).closest('tr') as HTMLElement
    expect(
      within(row)
        .getAllByRole('cell')
        .map(({ textContent }) => textContent),
    ).toEqual(['', '—', '—', '—', '—', 'Active', '—'])
  })

  it('shows only the newest report of a node', async () => {
    await showNodes([
      { ...FAILING, service: 'Cedarling', nodeName: 'node-1' },
      { ...REPORT, eventTime: '2026-12-02T10:05:00Z' },
    ])
    expect(nodes()).toEqual(['node-1'])
    expect(screen.getByText('Active')).toBeInTheDocument()
    expect(
      screen.getByText(createDate('2026-12-02T10:05:00Z').format('HH:mm:ss')),
    ).toBeInTheDocument()
  })

  it.each([
    ['a service', ' lock server ', ['node-2']],
    ['a node', 'NODE-1', ['node-1']],
    ['a status', 'degraded', ['node-2']],
    ['Active, without the Inactive nodes', 'active', ['node-1']],
    ['nothing', '', ['node-3', 'node-2', 'node-1']],
  ])('finds the nodes of %s', async (_name, text, found) => {
    await showNodes([REPORT, FAILING, STOPPED])
    await searchNodes(text)
    await waitFor(() => expect(nodes().sort()).toEqual([...found].sort()))
  })

  it('searches a moment after the last key', async () => {
    await showNodes([REPORT, FAILING])
    type(/^nodes/i, 'lock')
    expect(nodes()).toHaveLength(2)
    await waitFor(() => expect(nodes()).toEqual(['node-2']), { timeout: 3000 })
  })

  it('filters the loaded nodes without asking the server again, until Search is pressed', async () => {
    await showNodes([REPORT, FAILING])
    await searchNodes('lock')
    await waitFor(() => expect(nodes()).toEqual(['node-2']))
    expect(getHealth).toHaveBeenCalledTimes(1)

    getHealth.mockResolvedValue([REPORT, { ...FAILING, nodeName: 'node-4' }])
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))
    await waitFor(() => expect(nodes()).toEqual(['node-4']))
    expect(getHealth).toHaveBeenCalledTimes(2)
  })

  it('goes back to the first page when a search leaves fewer nodes', async () => {
    await showNodes(
      Array.from({ length: 12 }, (_, index) => ({ ...REPORT, nodeName: `node-${index + 10}` })),
    )
    fireEvent.click(screen.getByRole('button', { name: /next/i }))
    await waitFor(() => expect(nodes()).toHaveLength(2))
    await searchNodes('node-10')
    await waitFor(() => expect(nodes()).toEqual(['node-10']))
  })

  it('says when nothing matches and shows every node again with Refresh', async () => {
    await showNodes([REPORT, FAILING])
    await searchNodes('no such node')
    expect(await screen.findByText('No entries found for this search')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    await waitFor(() => expect(nodes()).toHaveLength(2))
    expect(field(/^nodes/i)).toHaveValue('')
  })

  it('splits the nodes into pages', async () => {
    await showNodes(
      Array.from({ length: 12 }, (_, index) => ({ ...REPORT, nodeName: `node-${index + 10}` })),
    )
    expect(nodes()).toHaveLength(10)
    expect(screen.getByText(/of 12$/)).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Rows per page' })).toHaveValue('10')
  })

  it('asks for the last hour, and again up to now on Refresh', async () => {
    renderPage(LockHealthPage)
    expect(
      await screen.findByText(/^No node sent a health report in the last hour/),
    ).toBeInTheDocument()
    const [{ eventStartDate, eventEndDate }] = getHealth.mock.calls[0]
    expect(Math.round(createDate(eventEndDate).diff(eventStartDate, 'minute', true))).toBe(61)

    getHealth.mockResolvedValue([REPORT])
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    await waitFor(() => expect(nodes()).toEqual(['node-1']))
    expect(getHealth).toHaveBeenCalledTimes(2)
  })

  it('shows no empty message until the server answers', async () => {
    let answer: (reports: object[]) => void = () => undefined
    getHealth.mockImplementation(() => new Promise((resolve) => (answer = resolve)))
    renderPage(LockHealthPage)
    await waitFor(() => expect(getHealth).toHaveBeenCalledTimes(1))
    expect(screen.queryByText(/^No node sent/)).not.toBeInTheDocument()

    answer([])
    expect(await screen.findByText(/^No node sent/)).toBeInTheDocument()
  })

  it('says when there were more reports than it can load', async () => {
    await showNodes(Array.from({ length: 10000 }, () => REPORT))
    expect(nodes()).toEqual(['node-1'])
    expect(screen.getByText(/^Too many reports came in/)).toBeInTheDocument()
  })

  it('does not warn about the limit of the other lists', async () => {
    await showNodes(
      Array.from({ length: 1000 }, (_, index) => ({ ...REPORT, nodeName: `node-${index}` })),
    )
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('does not keep old nodes on screen when a refresh fails, and can try again', async () => {
    await showNodes([REPORT])
    getHealth.mockRejectedValueOnce(new Error('failed'))
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    const retry = await screen.findByRole('button', { name: /try again/i })
    expect(nodes()).toEqual([])

    fireEvent.click(retry)
    await waitFor(() => expect(nodes()).toEqual(['node-1']))
  })

  it('asks the server for nothing without read permission', () => {
    setCanRead(false)
    renderPage(LockHealthPage)
    expect(getHealth).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Refresh' })).not.toBeInTheDocument()
  })
})

describe('LockTelemetryPage', () => {
  it('keeps the dates on the card, followed by Search and then Refresh', async () => {
    renderPage(LockTelemetryPage)
    const endDate = await screen.findByText('End Date:')
    const searchButton = screen.getByRole('button', { name: 'Search' })
    const refreshButton = screen.getByRole('button', { name: 'Refresh' })
    expect(screen.getByText('Start Date:')).toBeInTheDocument()
    expect(endDate.compareDocumentPosition(searchButton)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(searchButton.nextElementSibling).toBe(refreshButton)
    expect(screen.queryByRole('button', { name: 'Filters' })).not.toBeInTheDocument()
  })

  const TELEMETRY = {
    inum: 'telemetry-1',
    creationDate: '2026-12-02T10:00:02Z',
    service: 'Lock Server',
    nodeName: 'node-1',
    status: 'running',
    intervalSecs: 5,
    policyStats: { 'payments/allow-read': 57, 'payments/deny-export': 41200 },
    errorCounters: { timeout: 14, io: 3 },
    operationalStats: { requests: 9 },
  }

  const rowTexts = (row = 1) =>
    within(screen.getAllByRole('row')[row])
      .getAllByRole('cell')
      .map(({ textContent }) => textContent)

  it('shows the date, the time and a summary of the counters of every report', () => {
    setEntries('telemetry', [
      TELEMETRY,
      { ...TELEMETRY, inum: 'telemetry-2', intervalSecs: undefined, errorCounters: {} },
    ])
    renderPage(LockTelemetryPage)
    expect(screen.getAllByRole('columnheader').map(({ textContent }) => textContent)).toEqual([
      '',
      'Date',
      'Time',
      'Service',
      'Node',
      'Status',
      'Interval',
      'Policy Stats',
      'Error Counters',
      'Operational Stats',
    ])
    const local = createDate(TELEMETRY.creationDate)
    expect(rowTexts()).toEqual([
      '',
      local.format('DD-MM-YYYY'),
      local.format('HH:mm:ss'),
      'Lock Server',
      'node-1',
      'running',
      '5 s',
      '2 policies',
      '17 total',
      '1 metric',
    ])
    expect(screen.getAllByText('5 s')).toHaveLength(1)
    expect(screen.getByText('None')).toBeInTheDocument()
  })

  it('centers the titles and the values, also in an opened report', () => {
    setEntries('telemetry', [TELEMETRY])
    renderPage(LockTelemetryPage)
    expand()
    const titles = ['Service', 'Policy Stats', 'Key', 'Evaluations'].map((name) =>
      screen.getAllByText(name)[0].closest('th'),
    )
    const values = ['Lock Server', '2 policies', 'payments/allow-read', '57'].map((text) =>
      screen.getByText(text).closest('td'),
    )
    ;[...titles, ...values].forEach((cell) => expect(cell).toHaveStyle({ textAlign: 'center' }))
  })

  it('shows a dash for everything the server did not send', () => {
    setEntries('telemetry', [
      {
        ...TELEMETRY,
        creationDate: undefined,
        service: undefined,
        nodeName: undefined,
        status: undefined,
        intervalSecs: undefined,
      },
    ])
    renderPage(LockTelemetryPage)
    expect(screen.getAllByText('—')).toHaveLength(6)
  })

  it('keeps the node on one line until the report is opened', () => {
    setEntries('telemetry', [TELEMETRY])
    renderPage(LockTelemetryPage)
    expect(screen.getByText('node-1')).toHaveStyle({ textOverflow: 'ellipsis' })
    expand()
    expect(screen.getByText('node-1')).not.toHaveStyle({ textOverflow: 'ellipsis' })
  })

  const tab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }))
  const details = () => {
    const [, table] = screen.getAllByRole<HTMLTableElement>('table')
    return Array.from(table.rows)
      .filter((row) => !row.hasAttribute('aria-hidden'))
      .map((row) => Array.from(row.cells, ({ textContent }) => textContent))
  }
  const sortBy = () => screen.getByRole<HTMLSelectElement>('combobox', { name: /sort by/i })
  const sortOptions = () => Array.from(sortBy().options).map(({ text }) => text)

  it.each([THEME_LIGHT, THEME_DARK])(
    'keeps the policy and metric counts quiet and the errors red in the %s theme',
    (theme) => {
      storage.set(STORAGE_KEYS.INIT_THEME, theme)
      setEntries('telemetry', [TELEMETRY])
      renderPage(LockTelemetryPage)
      const { settings, badges, fontColor } = getThemeColor(theme)
      ;['2 policies', '1 metric'].forEach((text) =>
        expect(screen.getByText(text)).toHaveStyle({
          backgroundColor: settings.formInputBackground,
          color: fontColor,
        }),
      )
      expect(screen.getByText('17 total')).toHaveStyle({ backgroundColor: badges.statusInactive })
    },
  )

  it('lists the most evaluated policies first and can sort them by name', () => {
    setEntries('telemetry', [TELEMETRY])
    renderPage(LockTelemetryPage)
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expand()
    expect(details()).toEqual([
      ['Key', 'Evaluations'],
      ['payments/deny-export', '41,200'],
      ['payments/allow-read', '57'],
    ])
    expect(sortOptions()).toEqual(['Evaluations, high to low', 'Alphabetical'])
    expect(screen.getByPlaceholderText('Filter by policy')).toBeInTheDocument()

    fireEvent.change(sortBy(), { target: { value: 'key' } })
    expect(details()[1]).toEqual(['payments/allow-read', '57'])
  })

  it('shows the share of every error and the total', () => {
    setEntries('telemetry', [{ ...TELEMETRY, errorCounters: { io: 3, timeout: 9, parse: 5 } }])
    renderPage(LockTelemetryPage)
    expand()
    tab('Error Counters (3)')
    expect(details()).toEqual([
      ['Key', 'Share', 'Count'],
      ['timeout', '53%', '9'],
      ['parse', '29%', '5'],
      ['io', '18%', '3'],
      ['Total', '100%', '17'],
    ])
    expect(sortOptions()).toEqual(['Count, high to low', 'Alphabetical'])
    expect(screen.getByText('1-3 of 3')).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('Filter by error type'), {
      target: { value: 'i' },
    })
    expect(details().slice(1)).toEqual([
      ['timeout', '53%', '9'],
      ['io', '18%', '3'],
      ['Total', '71%', '12'],
    ])

    fireEvent.change(screen.getByPlaceholderText('Filter by error type'), {
      target: { value: 'no such error' },
    })
    expect(screen.queryByText('Total')).not.toBeInTheDocument()
  })

  it('shows zero percent for errors that did not happen and never hides a rare one', () => {
    setEntries('telemetry', [
      { ...TELEMETRY, errorCounters: { none: 0 } },
      { ...TELEMETRY, inum: 'telemetry-8', errorCounters: { often: 999, rare: 1 } },
    ])
    renderPage(LockTelemetryPage)
    expand()
    tab('Error Counters (1)')
    expect(details().slice(1)).toEqual([
      ['none', '0%', '0'],
      ['Total', '0%', '0'],
    ])
    fireEvent.click(screen.getByRole('button', { name: /collapse/i }))
    expand(1)
    tab('Error Counters (2)')
    expect(details()[2]).toEqual(['rare', '0.1%', '1'])
  })

  it('groups the metrics by the start of their name', () => {
    setEntries('telemetry', [
      {
        ...TELEMETRY,
        operationalStats: {
          'token_cache.hits': 964,
          'authz.requests_total': 1248,
          'made_up.metric': 2,
          'uptime': 7,
          'authz.decision_allow': 1102,
        },
      },
    ])
    renderPage(LockTelemetryPage)
    expand()
    tab('Operational Stats (5)')
    expect(details()).toEqual([
      ['Metric', 'Category', 'Value'],
      ['authz.decision_allow', 'Authorization', '1,102'],
      ['authz.requests_total', 'Authorization', '1,248'],
      ['made_up.metric', 'made_up', '2'],
      ['token_cache.hits', 'Token cache', '964'],
      ['uptime', '—', '7'],
    ])
    expect(sortOptions()).toEqual(['Value, high to low', 'Category'])
    expect(sortBy()).toHaveValue('key')
    expect(screen.getByPlaceholderText('Filter by metric name')).toBeInTheDocument()

    fireEvent.change(sortBy(), { target: { value: 'highest' } })
    expect(details()[1]).toEqual(['authz.requests_total', 'Authorization', '1,248'])
  })

  it('says what is missing in a list without counters', () => {
    setEntries('telemetry', [{ ...TELEMETRY, errorCounters: {} }])
    renderPage(LockTelemetryPage)
    expand()
    fireEvent.click(screen.getByRole('tab', { name: 'Error Counters (0)' }))
    expect(screen.getByText('No errors were reported')).toBeInTheDocument()
    expect(screen.queryByText('Key')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Copy JSON' })).not.toBeInTheDocument()
  })

  it('filters, pages and copies the counters', async () => {
    const policyStats = Object.fromEntries(
      Array.from({ length: 12 }, (_, index) => [`policy-${index + 1}`, 100 - index]),
    )
    setEntries('telemetry', [{ ...TELEMETRY, policyStats }])
    renderPage(LockTelemetryPage)
    expand()
    expect(screen.getByText('policy-10')).toBeInTheDocument()
    expect(screen.queryByText('policy-11')).not.toBeInTheDocument()

    type(/filter/i, 'POLICY-12')
    expect(screen.getByText('policy-12')).toBeInTheDocument()
    expect(screen.queryByText('policy-1')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Copy JSON' }))
    await waitFor(() => expect(store.getState().toastReducer.at(-1)?.message).toBe('Copied'))
    expect(mockWriteText.mock.calls[0][0]).toBe(JSON.stringify(policyStats, null, 2))
  })

  it('says when the browser refuses to copy', async () => {
    mockWriteText.mockRejectedValueOnce(new Error('denied'))
    setEntries('telemetry', [TELEMETRY])
    renderPage(LockTelemetryPage)
    expand()
    fireEvent.click(screen.getByRole('button', { name: 'Copy JSON' }))
    await waitFor(() =>
      expect(store.getState().toastReducer.at(-1)?.message).toBe('Failed to copy to clipboard'),
    )
  })

  it('gives every open report its own tabs, starting on the first one', () => {
    setEntries('telemetry', [
      { ...TELEMETRY, inum: 'telemetry-3' },
      { ...TELEMETRY, inum: 'telemetry-4' },
    ])
    renderPage(LockTelemetryPage)
    expand()
    fireEvent.click(screen.getByRole('tab', { name: 'Error Counters (2)' }))
    expand()
    const ids = screen.getAllByRole('tab').map(({ id }) => id)
    expect(new Set(ids).size).toBe(6)
    const [, second] = screen.getAllByRole('tab', { name: 'Policy Stats (2)' })
    expect(second).toHaveAttribute('aria-selected', 'true')
  })

  describe('search by service, node or status', () => {
    const REPORTS = [
      TELEMETRY,
      { ...TELEMETRY, inum: 'telemetry-5', service: 'Cedarling', nodeName: 'edge-7' },
      { ...TELEMETRY, inum: 'telemetry-6', nodeName: 'node-3', status: 'degraded' },
    ]
    const nodes = () => screen.queryAllByText(/^(node|edge)-\d$/).map((node) => node.textContent)
    const searchFor = async (text: string) => {
      type(/^search/i, text)
      await act(async () => fireEvent.keyDown(field(/^search/i), { key: 'Enter' }))
    }

    it.each([
      ['a service', ' cedarling ', ['edge-7']],
      ['a node', 'NODE-3', ['node-3']],
      ['a status', 'running', ['node-1', 'edge-7']],
      ['nothing', '', ['node-1', 'edge-7', 'node-3']],
    ])('finds the reports of %s', async (_name, text, found) => {
      setEntries('telemetry', REPORTS)
      renderPage(LockTelemetryPage)
      await searchFor(text)
      await waitFor(() => expect(nodes()).toEqual(found))
    })

    it('searches a moment after the last key and keeps the dates on the card', async () => {
      setEntries('telemetry', REPORTS)
      renderPage(LockTelemetryPage)
      expect(screen.getByText('Start Date:')).toBeInTheDocument()
      type(/^search/i, 'edge')
      expect(nodes()).toHaveLength(3)
      await waitFor(() => expect(nodes()).toEqual(['edge-7']), { timeout: 3000 })
      expect(searchedWith('telemetry')).not.toHaveProperty('pattern')
      expect(invalidate).not.toHaveBeenCalled()
    })

    it('asks the server again when the dates change together with the text', async () => {
      setEntries('telemetry', REPORTS)
      renderPage(LockTelemetryPage)
      await pickDay(2, ['Start', 'End'])
      await searchFor('edge')
      await waitFor(() => expect(invalidate).toHaveBeenCalledTimes(1))
      expect(searchedWith('telemetry')).toMatchObject({
        eventStartDate: createDate().subtract(2, 'day').startOf('day').toISOString(),
      })
      expect(nodes()).toEqual(['edge-7'])
    })

    it('says when nothing matches and shows every report again with Refresh', async () => {
      setEntries('telemetry', REPORTS)
      renderPage(LockTelemetryPage)
      await searchFor('no such node')
      expect(await screen.findByText('No entries found for this search')).toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
      await waitFor(() => expect(nodes()).toHaveLength(3))
      expect(field(/^search/i)).toHaveValue('')
    })

    it('still says that the limit cut the result when the search leaves only a few reports', async () => {
      setEntries('telemetry', [
        ...Array.from({ length: 999 }, (_, index) => ({ ...TELEMETRY, inum: `many-${index}` })),
        { ...TELEMETRY, inum: 'telemetry-7', nodeName: 'edge-7' },
      ])
      renderPage(LockTelemetryPage)
      await searchFor('edge-7')
      await waitFor(() => expect(nodes()).toEqual(['edge-7']))
      expect(screen.getByText(/stopped at its limit of 1000 entries/i)).toBeInTheDocument()
    })
  })

  it('asks for the reports of the last month', () => {
    renderPage(LockTelemetryPage)
    expect(searchedWith('telemetry')).toEqual({
      eventStartDate: createDate().subtract(1, 'month').startOf('day').toISOString(),
      eventEndDate: expect.stringMatching(/:59\.999Z$/),
      limit: 1000,
    })
  })

  it('explains a wrong date range and does not search with it', async () => {
    renderPage(LockTelemetryPage)
    await pickDay(40, ['End'])
    expect(await screen.findByRole('alert')).toHaveTextContent(DATE_ORDER_ERROR)
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Search' })))
    expect(invalidate).not.toHaveBeenCalled()
  })

  it('explains a wrong date range in the language the user picks', async () => {
    renderPage(LockTelemetryPage)
    await pickDay(40, ['End'])
    expect(await screen.findByRole('alert')).toHaveTextContent(DATE_ORDER_ERROR)
    try {
      await act(() => i18n.changeLanguage(LANG_CODES.FR))

      expect(screen.getByRole('alert')).toHaveTextContent(
        'La date de début ne peut pas être postérieure à la date de fin',
      )
    } finally {
      await act(() => i18n.changeLanguage(LANG_CODES.EN))
    }
  })

  it('searches with the chosen dates', async () => {
    renderPage(LockTelemetryPage)
    await pickDay(2, ['Start', 'End'])
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))
    await waitFor(() => expect(invalidate).toHaveBeenCalledTimes(1))
    const day = createDate().subtract(2, 'day')
    expect(searchedWith('telemetry')).toMatchObject({
      eventStartDate: day.startOf('day').toISOString(),
      eventEndDate: day.endOf('day').toISOString(),
    })
  })

  it('says when the limit cut the result', () => {
    setEntries(
      'telemetry',
      Array.from({ length: 1000 }, (_, index) => ({ ...TELEMETRY, inum: `telemetry-${index}` })),
    )
    renderPage(LockTelemetryPage)
    expect(screen.getByText(/stopped at its limit of 1000 entries/i)).toBeInTheDocument()
  })

  it('shows the load error with a retry', () => {
    setEntries('telemetry', undefined, { isError: true })
    renderPage(LockTelemetryPage)
    fireEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(mockRefetch).toHaveBeenCalledTimes(1)
  })

  it('asks the server for nothing without read permission', () => {
    setCanRead(false)
    renderPage(LockTelemetryPage)
    expect(hook('telemetry').mock.calls.at(-1)?.[1].query.enabled).toBe(false)
    expect(screen.queryByRole('button', { name: 'Search' })).not.toBeInTheDocument()
  })
})
