import React from 'react'
import { act, renderHook } from '@testing-library/react'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { GetMetricAggregationsParams, MetricAggregationPagedResult } from 'JansConfigApi'
import i18n from '@/i18n'
import { LANG_CODES } from '@/constants'
import { useAuthMetricsCharts } from '@/components/GluuAuthMetrics/hooks'
import { METRIC_TYPES } from '@/components/GluuAuthMetrics/constants'
import type { AuthMetricsChartsOptions, MetricRange } from '@/components/GluuAuthMetrics/types'

const mockAggregations = jest.fn<
  Promise<MetricAggregationPagedResult>,
  [GetMetricAggregationsParams]
>()

const mockIsTodayHours = ({ start_date }: GetMetricAggregationsParams) =>
  start_date === '2026-12-15T00:00:00'

jest.mock('JansConfigApi', () => ({
  getMetricAggregations: (params: GetMetricAggregationsParams) =>
    mockIsTodayHours(params)
      ? Promise.resolve({ totalEntriesCount: 0, entries: [] })
      : mockAggregations(params),
  getMetricEntries: () => Promise.resolve({ totalEntriesCount: 0, entries: [] }),
}))

const WEEK: MetricRange = {
  startDate: new Date(Date.UTC(2026, 11, 9)),
  endDate: new Date(Date.UTC(2026, 11, 15, 23, 59, 59)),
}

const THREE_HOURS: MetricRange = {
  startDate: new Date(Date.UTC(2026, 11, 15, 9)),
  endDate: new Date(Date.UTC(2026, 11, 15, 11, 59, 59)),
}

const oneRow = (
  startDate: string,
  endDate: string,
  count: number,
): MetricAggregationPagedResult => ({
  totalEntriesCount: 1,
  entries: [{ startDate, endDate, data: { count } }],
})

const weekRow = () => oneRow('2026-12-10T00:00:00', '2026-12-10T23:59:59', 100)

const hourRow = () => oneRow('2026-12-15T10:00:00', '2026-12-15T10:59:59', 5)

const isWeek = ({ start_date }: GetMetricAggregationsParams) => start_date.startsWith('2026-12-09')

const renderCharts = (options: Omit<AuthMetricsChartsOptions, 'range'> = {}) => {
  const store = configureStore({ reducer: { authReducer: () => ({ hasSession: true }) } })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <Provider store={store}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </Provider>
  )
  const renders = { count: 0 }
  const view = renderHook(
    ({ range }) => {
      renders.count += 1
      return useAuthMetricsCharts({ range, ...options })
    },
    { wrapper, initialProps: { range: WEEK } },
  )

  return { ...view, renders }
}

const holdHourRequests = () => {
  const release = new Map<string, () => void>()

  mockAggregations.mockImplementation((params) =>
    isWeek(params)
      ? Promise.resolve(weekRow())
      : new Promise((resolve) => {
          release.set(params.metricType ?? '', () => resolve(hourRow()))
        }),
  )

  return release
}

const arrive = (open?: () => void) =>
  act(async () => {
    open?.()
    await jest.advanceTimersByTimeAsync(50)
  })

describe('useAuthMetricsCharts', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-12-15T11:30:00Z') })
    mockAggregations.mockReset()
  })

  afterEach(() => jest.useRealTimers())

  it('keeps the old range on screen until every metric of the new range has arrived', async () => {
    const release = holdHourRequests()
    const { result, rerender } = renderCharts()
    await arrive()
    expect(result.current.totals.success).toBe(100)
    const { authRows, acrRows, tokenRows, totals } = result.current

    rerender({ range: THREE_HOURS })
    await arrive()
    expect(release.size).toBe(8)
    expect(result.current).toMatchObject({ isBusy: true, authRows, acrRows, tokenRows, totals })

    await arrive(release.get(METRIC_TYPES.AUTH_SUCCESS))
    expect(result.current).toMatchObject({ isBusy: true, authRows, acrRows, tokenRows, totals })

    await arrive(() => release.forEach((open) => open()))
    expect(result.current.isBusy).toBe(false)

    expect(result.current.authRows.map((row) => [row.__label, row.success, row.failure])).toEqual([
      ['Dec-15 09:00', 0, 0],
      ['Dec-15 10:00', 5, 5],
      ['Dec-15 11:00', 0, 0],
    ])
    expect(result.current.totals).toMatchObject({ success: 5, failure: 5, attempts: 10 })
  })

  it('draws nothing on first load until every metric has arrived', async () => {
    let open = () => {}
    mockAggregations.mockImplementation(({ metricType }) =>
      metricType === METRIC_TYPES.AUTH_SUCCESS
        ? new Promise((resolve) => {
            open = () => resolve(weekRow())
          })
        : Promise.resolve(weekRow()),
    )
    const { result } = renderCharts()
    await arrive()

    expect(result.current.authRows).toEqual([])
    expect(result.current.tokenRows).toEqual([])

    await arrive(open)
    expect(result.current.authRows).toHaveLength(7)
  })

  it('loads the same range again on request and draws up to the new load', async () => {
    mockAggregations.mockImplementation(() => Promise.resolve(hourRow()))
    const { result, rerender } = renderCharts()
    rerender({ range: THREE_HOURS })
    jest.setSystemTime(new Date('2026-12-15T10:30:00Z'))
    await arrive()
    expect(result.current.authRows).toHaveLength(2)

    jest.setSystemTime(new Date('2026-12-15T11:30:00Z'))
    rerender({ range: { ...THREE_HOURS } })
    await arrive()
    expect(result.current.authRows).toHaveLength(2)

    const release = holdHourRequests()
    act(() => result.current.refetch())
    await arrive()
    expect(release.size).toBe(8)

    await arrive(release.get(METRIC_TYPES.AUTH_SUCCESS))
    expect(result.current.authRows).toHaveLength(2)

    await arrive(() => release.forEach((open) => open()))
    expect(result.current.authRows).toHaveLength(3)
  })

  it('loads a range again when it is chosen a second time', async () => {
    mockAggregations.mockImplementation((params) =>
      Promise.resolve(isWeek(params) ? weekRow() : hourRow()),
    )
    const { rerender } = renderCharts()
    await arrive()
    rerender({ range: THREE_HOURS })
    await arrive()
    mockAggregations.mockClear()

    rerender({ range: { ...WEEK } })
    await arrive()

    expect(mockAggregations).toHaveBeenCalledTimes(8)
  })

  it('reuses figures still within the stale time when a range is chosen again', async () => {
    mockAggregations.mockImplementation((params) =>
      Promise.resolve(isWeek(params) ? weekRow() : hourRow()),
    )
    const { rerender } = renderCharts({ staleTime: 60_000 })
    await arrive()
    rerender({ range: THREE_HOURS })
    await arrive()
    mockAggregations.mockClear()

    rerender({ range: { ...WEEK } })
    await arrive()

    expect(mockAggregations).not.toHaveBeenCalled()
  })

  it('asks the server for nothing while turned off', async () => {
    const { result } = renderCharts({ enabled: false })
    await arrive()

    expect(mockAggregations).not.toHaveBeenCalled()
    expect(result.current).toMatchObject({ isBusy: false, isLoading: false })
  })

  it('counts as loading only until the first figures are on screen', async () => {
    mockAggregations.mockImplementation(() => Promise.resolve(weekRow()))
    const { result } = renderCharts()
    expect(result.current.isLoading).toBe(true)

    await arrive()
    expect(result.current.isLoading).toBe(false)

    mockAggregations.mockImplementation(() => new Promise(() => {}))
    act(() => result.current.refetch())
    await arrive()
    expect(result.current).toMatchObject({ isBusy: true, isLoading: false })
  })

  it('counts and draws only the ACRs that had a successful login', async () => {
    const day = { startDate: '2026-12-10T00:00:00', endDate: '2026-12-10T23:59:59' }
    mockAggregations.mockImplementation(({ metricType }) =>
      Promise.resolve(
        metricType === METRIC_TYPES.AUTH_SUCCESS
          ? {
              totalEntriesCount: 2,
              entries: [
                { ...day, metricSubType: 'password', data: { count: 3 } },
                { ...day, metricSubType: 'unused', data: { count: 0 } },
              ],
            }
          : weekRow(),
      ),
    )
    const { result } = renderCharts()
    await arrive()

    expect(result.current.totals.acrCount).toBe(1)
    expect(result.current.acrSeries.map(({ label }) => label)).toEqual(['password'])
  })

  it('names the months in the language the user picks', async () => {
    mockAggregations.mockResolvedValue(weekRow())
    try {
      await act(() => i18n.changeLanguage(LANG_CODES.PT))
      const { result } = renderCharts()
      await arrive()

      expect(result.current.authRows[1].__label).toBe('dez-10')
    } finally {
      await act(() => i18n.changeLanguage(LANG_CODES.EN))
    }
  })

  it.each([
    [
      METRIC_TYPES.AUTH_FAILURE,
      { success: 100, failure: null, attempts: null, successRate: null },
      { success: 100 },
      'failure',
    ],
    [
      METRIC_TYPES.AUTH_SUCCESS,
      { success: null, failure: 100, attempts: null, successRate: null, acrCount: null },
      { failure: 100 },
      'success',
    ],
  ])('leaves out the figures that need %s when it fails', async (failed, totals, row, missing) => {
    mockAggregations.mockImplementation(({ metricType }) =>
      metricType === failed ? Promise.reject(new Error('unavailable')) : Promise.resolve(weekRow()),
    )
    const { result } = renderCharts()
    await arrive()

    expect(result.current.totals).toMatchObject(totals)
    expect(result.current.authRows[1]).toMatchObject(row)
    expect(result.current.authRows[1]).not.toHaveProperty(missing)
  })

  it.each([
    ['one metric', (metricType?: string) => metricType === METRIC_TYPES.AUTH_FAILURE],
    ['every metric', () => true],
  ])('keeps the figures on screen when a reload of %s fails', async (_, fails) => {
    mockAggregations.mockImplementation(() => Promise.resolve(weekRow()))
    const { result } = renderCharts()
    await arrive()

    mockAggregations.mockImplementation(({ metricType }) =>
      fails(metricType) ? Promise.reject(new Error('unavailable')) : Promise.resolve(weekRow()),
    )
    act(() => result.current.refetch())
    await arrive()

    expect(result.current).toMatchObject({ isPartial: true, isError: false })
    expect(result.current.totals).toMatchObject({ success: 100, failure: 100 })
  })

  it.each([
    [
      [METRIC_TYPES.AUTH_SUCCESS],
      { auth: false, rate: true, acr: true, tokens: false, registrations: false, timing: false },
    ],
    [
      [METRIC_TYPES.AUTH_SUCCESS, METRIC_TYPES.AUTH_FAILURE],
      { auth: true, rate: true, acr: true, tokens: false, registrations: false, timing: false },
    ],
    [
      [
        METRIC_TYPES.ACCESS_TOKEN,
        METRIC_TYPES.ID_TOKEN,
        METRIC_TYPES.REFRESH_TOKEN,
        METRIC_TYPES.AUTHORIZATION_CODE,
      ],
      { auth: false, rate: false, acr: false, tokens: true, registrations: false, timing: false },
    ],
    [
      [METRIC_TYPES.CLIENT_REGISTRATION],
      { auth: false, rate: false, acr: false, tokens: false, registrations: true, timing: false },
    ],
    [
      [METRIC_TYPES.AUTH_TIME],
      { auth: false, rate: false, acr: false, tokens: false, registrations: false, timing: true },
    ],
  ])('marks the charts that have no loaded data when %j fail', async (failed, failedCharts) => {
    mockAggregations.mockImplementation(({ metricType }) =>
      failed.some((type) => type === metricType)
        ? Promise.reject(new Error('unavailable'))
        : Promise.resolve(weekRow()),
    )
    const { result } = renderCharts()
    await arrive()

    expect(result.current.failedCharts).toEqual(failedCharts)
  })

  it('counts client registrations per period', async () => {
    mockAggregations.mockImplementation(({ metricType }) =>
      Promise.resolve(
        metricType === METRIC_TYPES.CLIENT_REGISTRATION
          ? oneRow('2026-12-10T00:00:00', '2026-12-10T23:59:59', 3)
          : weekRow(),
      ),
    )
    const { result } = renderCharts()
    await arrive()

    expect(result.current.registrationRows.map((row) => row.registrations)).toEqual([
      0, 3, 0, 0, 0, 0, 0,
    ])
  })

  it('averages sign-in time by the number of sign-ins in each period', async () => {
    const period = (day: number, count: number, mean: number | null) => ({
      startDate: `2026-12-${day}T00:00:00`,
      endDate: `2026-12-${day}T23:59:59`,
      data: { count, mean },
    })
    mockAggregations.mockImplementation(({ metricType }) =>
      Promise.resolve(
        metricType === METRIC_TYPES.AUTH_TIME
          ? {
              totalEntriesCount: 3,
              entries: [period(10, 2, 3), period(10, 6, 7), period(11, 0, null)],
            }
          : weekRow(),
      ),
    )
    const { result } = renderCharts()
    await arrive()

    expect(result.current.durationRows.map((row) => row.duration)).toEqual([
      null,
      6,
      null,
      null,
      null,
      null,
      null,
    ])
  })

  it('reports a partial result when one metric fails and an error when all fail', async () => {
    mockAggregations.mockImplementation((params) =>
      isWeek(params) && params.metricType !== METRIC_TYPES.ID_TOKEN
        ? Promise.resolve(weekRow())
        : Promise.reject(new Error('unavailable')),
    )
    const { result, rerender } = renderCharts()

    await arrive()
    expect(result.current).toMatchObject({ isPartial: true, isError: false })
    expect(result.current.totals.success).toBe(100)

    rerender({ range: THREE_HOURS })
    await arrive()
    expect(result.current).toMatchObject({ isPartial: false, isError: true })
  })

  it('does not render again for each metric that arrives while others are still loading', async () => {
    const release = holdHourRequests()
    const { rerender, renders } = renderCharts()
    await arrive()
    rerender({ range: THREE_HOURS })
    await arrive()
    const [last, ...early] = [...release.values()]
    renders.count = 0

    for (const open of early) await arrive(open)
    expect(renders.count).toBe(0)

    await arrive(last)
    expect(renders.count).toBeGreaterThan(0)
  })

  it('keeps the last complete figures when a reload of the same range fails in part', async () => {
    jest.setSystemTime(new Date('2026-12-15T10:30:00Z'))
    mockAggregations.mockImplementation(() => Promise.resolve(hourRow()))
    const { result, rerender } = renderCharts()
    rerender({ range: THREE_HOURS })
    await arrive()
    const { authRows, acrRows, tokenRows, totals } = result.current
    expect(totals).toMatchObject({ success: 5, failure: 5, successRate: 50 })

    jest.setSystemTime(new Date('2026-12-15T11:30:00Z'))
    mockAggregations.mockImplementation(({ metricType }) =>
      metricType === METRIC_TYPES.AUTH_SUCCESS
        ? Promise.reject(new Error('unavailable'))
        : Promise.resolve(oneRow('2026-12-15T10:00:00', '2026-12-15T10:59:59', 9)),
    )
    act(() => result.current.refetch())
    await arrive()

    expect(result.current).toMatchObject({
      isPartial: true,
      isError: false,
      authRows,
      acrRows,
      tokenRows,
      totals,
    })
  })

  it('does not mix an earlier load into a range chosen again when part of it fails', async () => {
    mockAggregations.mockImplementation((params) =>
      Promise.resolve(isWeek(params) ? weekRow() : hourRow()),
    )
    const { result, rerender } = renderCharts()
    await arrive()
    rerender({ range: THREE_HOURS })
    await arrive()

    mockAggregations.mockImplementation(({ metricType }) =>
      metricType === METRIC_TYPES.AUTH_SUCCESS
        ? Promise.reject(new Error('unavailable'))
        : Promise.resolve(oneRow('2026-12-10T00:00:00', '2026-12-10T23:59:59', 40)),
    )
    rerender({ range: { ...WEEK } })
    await arrive()

    expect(result.current).toMatchObject({ isPartial: true, isError: false })
    expect(result.current.totals).toMatchObject({ success: null, failure: 40, attempts: null })
  })

  it('shows a reload whose only failure is a metric that never loaded', async () => {
    const failIdToken =
      (count: number) =>
      ({ metricType }: GetMetricAggregationsParams) =>
        metricType === METRIC_TYPES.ID_TOKEN
          ? Promise.reject(new Error('unavailable'))
          : Promise.resolve(oneRow('2026-12-10T00:00:00', '2026-12-10T23:59:59', count))
    mockAggregations.mockImplementation(failIdToken(100))
    const { result } = renderCharts()
    await arrive()

    mockAggregations.mockImplementation(failIdToken(40))
    act(() => result.current.refetch())
    await arrive()

    expect(result.current.isPartial).toBe(true)
    expect(result.current.totals).toMatchObject({ success: 40, failure: 40 })
  })
})
