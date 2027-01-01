import React from 'react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Provider } from 'react-redux'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { combineReducers, configureStore } from '@reduxjs/toolkit'
import { createDate } from '@/utils/dayjsUtils'
import { clearViewState } from '@/utils/viewStateCache'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import LockTracePage from 'Plugins/jans-lock/components/LockTracePage'

const mockWriteText = jest.fn()
const mockRefetch = jest.fn()
const mockDatePicker = jest.fn()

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
  useSearchRecords: jest.fn(),
  useGetRecord: jest.fn(),
  useInvestigateExecutions: jest.fn(),
  useInvestigateInvocations: jest.fn(),
  useGetExecution: jest.fn(),
  getSearchRecordsQueryKey: (params: object) => ['records', params],
  getGetRecordQueryKey: (id: string, params: object) => ['record', id, params],
  getInvestigateExecutionsQueryKey: (params: object) => ['executions', params],
  getInvestigateInvocationsQueryKey: (params: object) => ['invocations', params],
}))

type Reply = { data?: object; error?: object }
type QueryOptions = { query: { enabled: boolean } }

const api = jest.requireMock('JansConfigApi')

const answer = (hook: string, reply: (...args: (string | object)[]) => Reply) =>
  api[hook].mockImplementation((...args: (string | object)[]) => {
    const { query } = args[args.length - 1] as QueryOptions
    return {
      data: undefined,
      error: null,
      isFetching: false,
      isPlaceholderData: false,
      refetch: mockRefetch,
      ...(query.enabled ? reply(...args) : {}),
    }
  })

const failure = (status: number, data?: object) =>
  Object.assign(new Error('failed'), { response: { status, data } })

const record = (index: number) => ({
  producer_id: 'cedarling-fleet-1',
  record_id: `rec-${index}`,
  content_digest: 'sha256:abc',
  assertion: { trace: { signed_at: '2026-12-09T10:02:11Z' } },
  assertion_raw: '{"trace":  {}}',
  verification: { signature_valid: index !== 2, key_id: 'key-1', key_authorized: true },
  ingestion: {
    receipt_sequence: 100 + index,
    received_at: '2026-12-09T10:02:11.480Z',
    receipt_state: 'COMMITTED',
    late_flag: index === 2,
  },
})

const EXECUTION = {
  trace_execution_id: 'exec-1',
  execution_authority: 'https://idp.example.org',
  started_at: '2026-12-09T10:02:00Z',
  workload_id: 'spiffe://example.org/agent/agent-17',
  session_id: 'S-4302',
  session_issuer: 'https://idp.example.org',
  bootstrap_record: { producer_id: 'jans-auth', record_id: 'rec-boot' },
  authentication: { status: 'pending', reason: 'record_not_received' },
}

const INVOCATION = {
  invocation_record: { producer_id: 'cedarling-fleet-1', record_id: 'rec-inv' },
  invoked_at: '2026-12-08T16:31:40Z',
  action: 'PublishReport',
  outcome: 'DENIED',
  workload_id: 'spiffe://example.org/agent/agent-17',
  trace_execution_id: 'exec-1',
  execution_authority: 'https://idp.example.org',
  initiator: { issuer: 'https://idp.example.org', sub: '2b91d0' },
  decision: { status: 'resolved', record: { producer_id: 'lock', record_id: 'rec-dec' } },
  bootstrap: { status: 'resolved', record: { producer_id: 'jans-auth', record_id: 'rec-boot' } },
  authentication: { status: 'pending', reason: 'record_not_received' },
  findings: [{ link: 'authentication', status: 'pending', reason: 'record_not_received' }],
}

const page = (total: number, params: string | object) => {
  const { start = 0, count = 0 } = params as { start?: number; count?: number }
  return Array.from({ length: total }, (_, index) => record(index + 1)).slice(start, start + count)
}

const setCanRead = (canRead: boolean) =>
  jest.requireMock('@/cedarling').useCedarling.mockReturnValue({
    hasCedarReadPermission: jest.fn(() => canRead),
    hasCedarWritePermission: jest.fn(() => false),
    authorizeHelper: jest.fn(),
  })

const store = configureStore({
  reducer: combineReducers({
    authReducer: (state = { permissions: [] }) => state,
    toastReducer: (state = {}) => state,
    noReducer: (state = {}) => state,
  }),
})

const queryClient = new QueryClient()
const invalidate = jest.spyOn(queryClient, 'invalidateQueries')

const renderPage = () =>
  render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <AppTestWrapper>
          <LockTracePage />
        </AppTestWrapper>
      </QueryClientProvider>
    </Provider>,
  )

const field = (name: RegExp) => screen.getByRole('textbox', { name })
const type = (name: RegExp, value: string) => fireEvent.change(field(name), { target: { value } })
const searchBy = (label: string) => {
  const select = screen.getByRole('combobox', { name: /^Search By/ })
  const { value } = within(select).getByRole<HTMLOptionElement>('option', { name: label })
  fireEvent.change(select, { target: { value } })
}
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const openFilters = () => press('Filters')
const datePicker = () => mockDatePicker.mock.calls.at(-1)?.[0]
const pickDay = async (daysAgo: number, dates: ('Start' | 'End')[]) => {
  const day = createDate().subtract(daysAgo, 'day')
  const range = { Start: day.startOf('day'), End: day.endOf('day') }
  for (const name of dates) {
    await act(async () => datePicker()[`on${name}DateChange`](range[name]))
  }
}
const openTab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }))
const expand = () => fireEvent.click(screen.getAllByRole('button', { name: /expand/i })[0])
const lastArgs = (hook: string) => api[hook].mock.calls.at(-1)
const isEnabled = (hook: string) => (lastArgs(hook).at(-1) as QueryOptions).query.enabled

const searchRecords = async () => {
  type(/^Policy Store ID/, 'ps-0001')
  press('Search')
  await screen.findByText('rec-1')
}

const searchExecutions = async () => {
  openTab('Executions')
  type(/^Person Issuer/, 'https://idp.example.org')
  type(/^Person Subject/, '7f3c9a')
  press('Search')
  await screen.findByRole('link', { name: 'exec-1' })
}

const searchInvocations = async () => {
  openTab('Invocations')
  type(/^Resource Type/, 'Report')
  type(/^Resource ID/, 'r-3')
  press('Search')
  await screen.findByText('PublishReport')
}

beforeAll(() => {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: mockWriteText },
  })
})

beforeEach(() => {
  jest.clearAllMocks()
  clearViewState()
  window.history.replaceState(null, '', '/jans-lock/trace')
  mockWriteText.mockResolvedValue(undefined)
  setCanRead(true)
  answer('useSearchRecords', (params) => ({ data: { records: page(12, params) } }))
  answer('useGetRecord', () => ({ data: record(2) }))
  answer('useInvestigateExecutions', () => ({ data: { items: [EXECUTION] } }))
  answer('useInvestigateInvocations', () => ({ data: { items: [INVOCATION] } }))
  answer('useGetExecution', (_id, params) => ({
    data: {
      execution_authority: 'https://idp.example.org',
      ordering: 'receipt_sequence',
      completeness: 'not_assessed',
      records: page(12, params),
    },
  }))
})

describe('LockTracePage records', () => {
  it('shows one search form and an empty table before the first search', () => {
    renderPage()
    expect(screen.getAllByRole('button', { name: 'Search' })).toHaveLength(1)
    expect(screen.getByRole('columnheader', { name: /^Record ID/ })).toBeInTheDocument()
    expect(screen.getByText(/^Fill in the search above/)).toBeInTheDocument()
    expect(isEnabled('useSearchRecords')).toBe(false)
    expect(isEnabled('useGetRecord')).toBe(false)
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeDisabled()
  })

  it.each([
    ['Policy Store ID', ['Policy Store ID: *'], ['Version:', 'Event Kind:']],
    ['Bundle Hash', ['Bundle Hash: *'], ['Event Kind:']],
    ['Producer ID', ['Producer ID: *'], ['Event Kind:']],
  ])('asks only for what a search by %s needs', async (option, labels, filters) => {
    renderPage()
    searchBy(option)
    const names = screen
      .getAllByRole('textbox')
      .flatMap((input) => (input as HTMLInputElement).labels?.[0]?.textContent ?? [])
    expect(names).toEqual(labels)

    openFilters()
    expect(await screen.findByText('Received From:')).toBeInTheDocument()
    const shown = ['Version:', 'Event Kind:'].filter((label) => screen.queryByLabelText(label))
    expect(shown).toEqual(filters)
    press('Cancel')

    press('Search')
    expect(await screen.findByRole('alert')).toHaveTextContent(`${option}: This field is required`)
    expect(isEnabled('useSearchRecords')).toBe(false)
    expect(isEnabled('useGetRecord')).toBe(false)
  })

  it('has no filters for a search by Record ID', async () => {
    renderPage()
    searchBy('Record ID')
    expect(screen.getAllByRole('textbox').map(({ id }) => id)).toEqual(['recordId', 'producerId'])
    expect(screen.queryByRole('button', { name: 'Filters' })).not.toBeInTheDocument()
    press('Search')
    expect(await screen.findByRole('alert')).toHaveTextContent('Record ID: This field is required')
    expect(isEnabled('useGetRecord')).toBe(false)
  })

  it('forgets the errors when another way to search is chosen', async () => {
    renderPage()
    press('Search')
    await screen.findByRole('alert')
    searchBy('Bundle Hash')
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })

  it('searches by bundle hash without the policy store typed before', async () => {
    renderPage()
    type(/^Policy Store ID/, 'ps-0001')
    searchBy('Bundle Hash')
    type(/^Bundle Hash/, 'sha256:9f')
    press('Search')
    await screen.findByText('rec-1')
    expect(lastArgs('useSearchRecords')[0]).toMatchObject({ bundle_hash: 'sha256:9f' })
    expect(lastArgs('useSearchRecords')[0]).not.toHaveProperty('policy_store_id')
  })

  it('searches the records of a producer by event kind', async () => {
    renderPage()
    searchBy('Producer ID')
    type(/^Producer ID/, 'jans-auth')
    openFilters()
    const kinds = screen.getByRole('combobox', { name: /^Event Kind/ })
    expect(kinds).toHaveDisplayValue('All')
    const { value } = within(kinds).getByRole<HTMLOptionElement>('option', {
      name: 'Execution started',
    })
    fireEvent.change(kinds, { target: { value } })
    expect(isEnabled('useSearchRecords')).toBe(false)
    press('Apply Filter')
    await screen.findByText('rec-1')
    expect(lastArgs('useSearchRecords')[0]).toMatchObject({
      producer_id: 'jans-auth',
      event_kind: 'EXECUTION_STARTED',
    })
    expect(screen.getByRole('button', { name: 'Filters (1)' })).toBeInTheDocument()
  })

  it('keeps the filters for later while the search field is empty', async () => {
    renderPage()
    openFilters()
    type(/^Version/, '1.4.0')
    press('Apply Filter')
    expect(await screen.findByRole('button', { name: 'Filters (1)' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(isEnabled('useSearchRecords')).toBe(false)

    await searchRecords()
    expect(lastArgs('useSearchRecords')[0]).toMatchObject({
      policy_store_id: 'ps-0001',
      policy_store_version: '1.4.0',
    })
  })

  it('drops the changed filters on Cancel but keeps the typed search', async () => {
    renderPage()
    type(/^Policy Store ID/, 'ps-0001')
    openFilters()
    type(/^Version/, '1.4.0')
    press('Cancel')
    await waitFor(() => expect(screen.queryByText('Received From:')).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Filters' })).toBeInTheDocument()
    expect(field(/^Policy Store ID/)).toHaveValue('ps-0001')
    press('Search')
    await screen.findByText('rec-1')
    expect(lastArgs('useSearchRecords')[0]).not.toHaveProperty('policy_store_version')
  })

  it('restores a valid range when other dates are cancelled', async () => {
    renderPage()
    openFilters()
    await pickDay(4, ['Start', 'End'])
    press('Apply Filter')
    const { startDate, endDate } = datePicker()

    fireEvent.click(await screen.findByRole('button', { name: 'Filters (1)' }))
    await pickDay(2, ['End', 'Start'])
    await act(async () => fireEvent.keyDown(document, { key: 'Escape' }))
    press('Filters (1)')

    expect(datePicker()).toMatchObject({ startDate, endDate })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Apply Filter' })).toBeEnabled()
  })

  it('explains a wrong date range in the popup and does not apply it', async () => {
    renderPage()
    openFilters()
    await pickDay(40, ['End'])
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Start date cannot be after end date',
    )
    expect(screen.getByRole('button', { name: 'Apply Filter' })).toBeDisabled()
    expect(isEnabled('useSearchRecords')).toBe(false)
  })

  it('names the searched period when nothing matches', async () => {
    answer('useSearchRecords', () => ({ data: { records: [] } }))
    renderPage()
    type(/^Policy Store ID/, 'ps-0001')
    press('Search')
    expect(
      await screen.findByText(/^Nothing matches this search between .* and .*Use Filters/),
    ).toBeInTheDocument()
  })

  it('pages through records without knowing their total', async () => {
    renderPage()
    await searchRecords()
    expect(lastArgs('useSearchRecords')[0]).toMatchObject({
      policy_store_id: 'ps-0001',
      start: 0,
      count: 11,
    })
    expect(screen.getByText('1-10 of 10+')).toBeInTheDocument()
    expect(screen.queryByText('rec-11')).not.toBeInTheDocument()

    fireEvent.click(screen.getByTitle(/next page/i))
    expect(await screen.findByText('rec-11')).toBeInTheDocument()
    expect(lastArgs('useSearchRecords')[0]).toMatchObject({ start: 10, count: 11 })
    expect(screen.getByText('11-12 of 12')).toBeInTheDocument()
    expect(screen.getByTitle(/next page/i)).toBeDisabled()
  })

  it('goes back to the first page on Refresh and keeps the search', async () => {
    renderPage()
    await searchRecords()
    fireEvent.click(screen.getByTitle(/next page/i))
    await screen.findByText('rec-11')
    invalidate.mockClear()
    press('Refresh')
    expect(await screen.findByText('rec-1')).toBeInTheDocument()
    expect(field(/^Policy Store ID/)).toHaveValue('ps-0001')
    expect(invalidate).toHaveBeenCalledTimes(1)
    expect(invalidate.mock.calls[0][0]).toMatchObject({ refetchType: 'none' })

    press('Refresh')
    expect(invalidate.mock.calls[1][0]).toMatchObject({ refetchType: 'active' })
  })

  it('shows signature and flags, and copies both forms of the assertion', async () => {
    renderPage()
    await searchRecords()
    const flagged = screen.getByText('rec-2').closest('tr') as HTMLElement
    expect(within(flagged).getByText('Invalid')).toBeInTheDocument()
    expect(within(flagged).getByText('Late')).toBeInTheDocument()

    expand()
    expect(screen.getByText('sha256:abc')).toBeInTheDocument()
    expect(screen.getByText('Committed')).toBeInTheDocument()
    press('Copy assertion JSON')
    press('Copy raw assertion')
    await waitFor(() => expect(mockWriteText).toHaveBeenCalledTimes(2))
    expect(mockWriteText.mock.calls.map(([text]) => text)).toEqual([
      JSON.stringify(record(1).assertion, null, 2),
      '{"trace":  {}}',
    ])
  })

  it.each([
    ['restricted', { restricted: true }, /names a person.*lock\/trace\.investigate/],
    ['removed', { retention: { status: 'removed' } }, /removed by the evidence retention/],
    ['not returned', {}, /did not return the signed content/],
  ])('says why the signed content is missing when it is %s', async (_, envelope, reason) => {
    const withoutContent = { ...record(1), assertion: undefined, assertion_raw: undefined }
    answer('useSearchRecords', () => ({
      data: { records: [{ ...withoutContent, ...envelope }] },
    }))
    renderPage()
    await searchRecords()
    expand()
    expect(screen.getByText(reason)).toBeInTheDocument()
    expect(screen.getByText('sha256:abc')).toBeInTheDocument()
    expect(screen.queryByText('{}')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^copy/i })).not.toBeInTheDocument()
  })

  it('shows who a restricted record names and when content was removed', async () => {
    const withoutContent = { ...record(1), assertion: undefined, assertion_raw: undefined }
    const identity = (sub: string) => ({ issuer: 'https://op.example.org', sub, sub_masked: true })
    answer('useSearchRecords', () => ({
      data: {
        records: [
          { ...withoutContent, restricted: true, human_principal: identity('3b1e0c') },
          { ...record(2), assertion: undefined, retention: { removed_at: '2026-12-10T08:00:00Z' } },
        ],
      },
    }))
    renderPage()
    await searchRecords()
    expand()
    expect(screen.getByText('https://op.example.org')).toBeInTheDocument()
    expect(screen.getByText('3b1e0c')).toBeInTheDocument()
    expect(screen.queryByText(/^Removed At/)).not.toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: /expand/i })[0])
    expect(screen.getByText(/^Removed At/)).toBeInTheDocument()
  })

  it('shows a dash where the server sent nothing', async () => {
    answer('useInvestigateInvocations', () => ({
      data: {
        items: [{ invocation_record: INVOCATION.invocation_record, action: 'PublishReport' }],
      },
    }))
    renderPage()
    await searchInvocations()
    const row = screen.getByText('PublishReport').closest('tr') as HTMLElement
    expect(within(row).getAllByText('—')).toHaveLength(6)
  })

  it('finds one record by its ID and returns to the search results', async () => {
    renderPage()
    await searchRecords()
    searchBy('Record ID')
    type(/^Record ID/, ' rec/2 ')
    type(/^Producer ID/, 'cedarling-fleet-1')
    press('Search')
    await waitFor(() => expect(screen.queryByText('rec-1')).not.toBeInTheDocument())
    expect(screen.getByText('rec-2')).toBeInTheDocument()
    expect(lastArgs('useGetRecord').slice(0, 2)).toEqual([
      'rec%2F2',
      { producer_id: 'cedarling-fleet-1' },
    ])
    expect(invalidate).toHaveBeenLastCalledWith({
      queryKey: ['record', 'rec%2F2', { producer_id: 'cedarling-fleet-1' }],
      exact: false,
      refetchType: 'active',
    })

    searchBy('Policy Store ID')
    expect(field(/^Policy Store ID/)).toHaveValue('ps-0001')
    press('Search')
    expect(await screen.findByText('rec-1')).toBeInTheDocument()
  })

  it('says when no record has the ID', async () => {
    answer('useGetRecord', () => ({
      data: record(1),
      error: failure(404, { error: 'record_not_found' }),
    }))
    renderPage()
    searchBy('Record ID')
    type(/^Record ID/, 'rec-9')
    press('Search')
    expect(await screen.findByText('No record has this ID')).toBeInTheDocument()
  })

  it('asks for the producer when more than one used the record ID', async () => {
    answer('useGetRecord', () => ({ error: failure(409, { error: 'ambiguous_identifier' }) }))
    renderPage()
    searchBy('Record ID')
    type(/^Record ID/, 'rec-1')
    press('Search')
    expect(await screen.findByText(/More than one producer/)).toBeInTheDocument()
  })

  it.each([
    [403, undefined, /Your role needs the https:\/\/jans\.io\/oauth\/lock\/trace\.readonly/],
    [404, undefined, /This server does not offer TRACE search/],
    [400, { reason: 'trace_disabled' }, /TRACE is turned off/],
  ])('explains a failed search with status %s', async (status, data, message) => {
    answer('useSearchRecords', () => ({ error: failure(status, data) }))
    renderPage()
    type(/^Policy Store ID/, 'ps-0001')
    press('Search')
    expect(await screen.findByText(message)).toBeInTheDocument()
    press('Try Again')
    expect(mockRefetch).toHaveBeenCalledTimes(1)
  })
})

describe('LockTracePage executions', () => {
  it('follows the cursor of the server and can go back', async () => {
    answer('useInvestigateExecutions', (params) => {
      const isSecond = (params as { cursor?: string }).cursor === 'next-1'
      return {
        data: isSecond
          ? { items: [{ ...EXECUTION, trace_execution_id: 'exec-2' }] }
          : { items: [EXECUTION], next_cursor: 'next-1' },
      }
    })
    renderPage()
    await searchExecutions()
    expect(lastArgs('useInvestigateExecutions')[0]).toMatchObject({
      person_issuer: 'https://idp.example.org',
      person_sub: '7f3c9a',
      count: 10,
    })
    expect(lastArgs('useInvestigateExecutions')[0]).not.toHaveProperty('cursor')

    fireEvent.click(screen.getByTitle(/next page/i))
    expect(await screen.findByRole('link', { name: 'exec-2' })).toBeInTheDocument()
    expect(screen.getByTitle(/next page/i)).toBeDisabled()

    fireEvent.click(screen.getByTitle(/previous page/i))
    expect(await screen.findByRole('link', { name: 'exec-1' })).toBeInTheDocument()
    expect(lastArgs('useInvestigateExecutions')[0]).not.toHaveProperty('cursor')
  })

  it('shows why the sign-in record is not linked', async () => {
    renderPage()
    await searchExecutions()
    expand()
    expect(screen.getByText('S-4302')).toBeInTheDocument()
    expect(screen.getByText('Producer jans-auth, record rec-boot')).toBeInTheDocument()
    expect(screen.getAllByText('Pending')).toHaveLength(2)
    expect(screen.getByText('Record not received yet')).toBeInTheDocument()
  })

  it('opens an execution with its direct records and returns to the results', async () => {
    renderPage()
    await searchExecutions()
    fireEvent.click(screen.getByRole('link', { name: 'exec-1' }))
    expect(await screen.findByText('Direct Records')).toBeInTheDocument()
    expect(lastArgs('useGetExecution').slice(0, 2)).toEqual([
      'exec-1',
      { execution_authority: 'https://idp.example.org', start: 0, count: 11 },
    ])
    expect(screen.getByText('spiffe://example.org/agent/agent-17')).toBeInTheDocument()
    expect(screen.getByText('Not assessed')).toBeInTheDocument()

    press('Back to results')
    expect(await screen.findByRole('link', { name: 'exec-1' })).toBeInTheDocument()
    expect(field(/^Person Subject/)).toHaveValue('7f3c9a')
  })

  it('opens an execution by its ID', async () => {
    answer('useGetExecution', () => ({
      data: { records: page(30, { start: 0, count: 30 }) },
      error: failure(404, { error: 'execution_not_found' }),
    }))
    renderPage()
    openTab('Executions')
    searchBy('Execution ID')
    type(/^Execution ID/, 'exec/9')
    press('Search')
    expect(await screen.findByText('No execution has this ID')).toBeInTheDocument()
    expect(lastArgs('useGetExecution')[0]).toBe('exec%2F9')
    expect(window.location.search).toBe('?execution=exec%2F9')
  })

  it('needs an execution ID and does not ask for dates with it', async () => {
    renderPage()
    openTab('Executions')
    searchBy('Execution ID')
    expect(screen.queryByText('From:')).not.toBeInTheDocument()
    press('Search')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Execution ID: This field is required',
    )
    expect(window.location.search).toBe('')
  })

  it('says when more than one authority uses the ID', async () => {
    answer('useGetExecution', () => ({ error: failure(409, { error: 'ambiguous_identifier' }) }))
    renderPage()
    openTab('Executions')
    searchBy('Execution ID')
    type(/^Execution ID/, 'exec-1')
    press('Search')
    expect(await screen.findByText(/More than one authority/)).toBeInTheDocument()
  })

  it('names the scope that a person search needs', async () => {
    answer('useInvestigateExecutions', () => ({ error: failure(403) }))
    renderPage()
    openTab('Executions')
    type(/^Person Issuer/, 'a')
    type(/^Person Subject/, 'b')
    press('Search')
    expect(await screen.findByText(/lock\/trace\.investigate/)).toBeInTheDocument()
  })
})

describe('LockTracePage invocations', () => {
  it('lists the invocations of a resource with their links', async () => {
    renderPage()
    await searchInvocations()
    expect(lastArgs('useInvestigateInvocations')[0]).toMatchObject({
      resource_type: 'Report',
      resource_id: 'r-3',
      count: 10,
    })
    expect(screen.getByText('DENIED')).toBeInTheDocument()
    expect(screen.getByText('agent-17')).toBeInTheDocument()

    expand()
    expect(screen.getByText('Producer cedarling-fleet-1, record rec-inv')).toBeInTheDocument()
    expect(screen.getByText('Producer lock, record rec-dec')).toBeInTheDocument()
    expect(screen.getByText('1 unresolved')).toBeInTheDocument()
    expect(screen.getAllByText('Resolved')).toHaveLength(2)
    expect(screen.getByText('Record not received yet')).toBeInTheDocument()
  })

  it('says when every link is resolved', async () => {
    answer('useInvestigateInvocations', () => ({
      data: { items: [{ ...INVOCATION, authentication: { status: 'resolved' } }] },
    }))
    renderPage()
    await searchInvocations()
    expect(screen.getByText('All resolved')).toBeInTheDocument()
  })
})

describe('LockTracePage on a narrow screen', () => {
  const width = jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get')
  const headers = () =>
    screen.getAllByRole('columnheader').flatMap(({ textContent }) => textContent || [])

  beforeEach(() => width.mockReturnValue(420))
  afterAll(() => width.mockRestore())

  it('moves the record columns that do not fit into the opened row', async () => {
    renderPage()
    type(/^Policy Store ID/, 'ps-0001')
    press('Search')
    await screen.findByText('Late')
    expect(headers()).toEqual(['Received At', 'Status'])
    expect(screen.queryByText('rec-1')).not.toBeInTheDocument()

    expand()
    expect(screen.getByText('rec-1')).toBeInTheDocument()
    expect(screen.getByText('101')).toBeInTheDocument()
    expect(screen.getByText('cedarling-fleet-1')).toBeInTheDocument()
  })

  it('keeps the execution link of an invocation in the opened row', async () => {
    renderPage()
    await searchInvocations()
    expect(headers()).toEqual(['Invoked At', 'Action', 'Outcome', 'Links'])
    expect(screen.queryByRole('link', { name: 'exec-1' })).not.toBeInTheDocument()
    expand()
    expect(screen.getByRole('link', { name: 'exec-1' })).toBeInTheDocument()
  })
})

describe('LockTracePage tabs', () => {
  it.each([
    ['Records', 'Received From:', 'Received From:'],
    ['Executions', 'From:', 'From: *'],
    ['Invocations', 'From:', 'From: *'],
  ])('marks the dates of %s only when the search needs them', async (tab, title, text) => {
    renderPage()
    openTab(tab)
    openFilters()
    expect((await screen.findByText(title)).textContent).toBe(text)
  })

  it('keeps the search and page of each tab', async () => {
    renderPage()
    await searchRecords()
    fireEvent.click(screen.getByTitle(/next page/i))
    await screen.findByText('rec-11')
    await searchInvocations()
    openTab('Records')
    expect(field(/^Policy Store ID/)).toHaveValue('ps-0001')
    expect(screen.getByText('rec-11')).toBeInTheDocument()
  })

  it('closes an open execution when another tab is chosen', async () => {
    renderPage()
    await searchInvocations()
    fireEvent.click(screen.getByRole('link', { name: 'exec-1' }))
    await screen.findByText('Direct Records')
    openTab('Records')
    expect(await screen.findByRole('textbox', { name: /^Policy Store ID/ })).toBeInTheDocument()
    expect(window.location.search).toBe('')
  })

  it('asks nothing without the read permission', () => {
    setCanRead(false)
    renderPage()
    expect(screen.queryByRole('tab', { name: 'Records' })).not.toBeInTheDocument()
    expect(api.useSearchRecords).not.toHaveBeenCalled()
  })
})
