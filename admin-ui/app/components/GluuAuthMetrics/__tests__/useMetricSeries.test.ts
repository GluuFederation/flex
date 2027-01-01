import type {
  GetMetricAggregationsParams,
  GetMetricEntriesParams,
  MetricAggregationEntry,
  MetricAggregationPagedResult,
  MetricDataEntry,
  MetricEntryPagedResult,
} from 'JansConfigApi'
import { fetchMetricSeries } from '@/components/GluuAuthMetrics/hooks/useMetricSeries'
import {
  AGGREGATION_TYPES,
  MAX_ENTRY_PAGES,
  PAGE_SIZE,
} from '@/components/GluuAuthMetrics/constants'

type Source<Params, Result> = (params: Params) => Promise<Result>

const mockGetAggregations = jest.fn()
const mockGetEntries = jest.fn()

jest.mock('JansConfigApi', () => ({
  getMetricAggregations: (params: GetMetricAggregationsParams) => mockGetAggregations(params),
  getMetricEntries: (params: GetMetricEntriesParams) => mockGetEntries(params),
}))

const BASE_PARAMS: GetMetricEntriesParams = {
  metricType: 'user_authentication_success',
  appType: 'jans_auth',
  start_date: '2026-12-08T00:00:00',
  end_date: '2026-12-15T23:59:59',
}

const dayRow = (day: number, count: number): MetricAggregationEntry => ({
  startDate: `2026-12-${String(day).padStart(2, '0')}T00:00:00`,
  endDate: `2026-12-${String(day).padStart(2, '0')}T23:59:59`,
  data: { count },
})

const rawRow = (startDate: string, intervalCount: number): MetricDataEntry => ({
  startDate,
  data: { intervalCount, count: 9000 },
})

const spanRow = (startDate: string, endDate: string, intervalCount: number): MetricDataEntry => ({
  startDate,
  endDate,
  data: { intervalCount, count: 9000 },
})

const rowsInside = (rows: MetricDataEntry[]) => (params: GetMetricEntriesParams) => {
  const entries = rows.filter(
    (row) =>
      (row.startDate ?? '') >= params.start_date && (row.endDate ?? '') <= `${params.end_date}.999`,
  )
  return Promise.resolve({ totalEntriesCount: entries.length, entries })
}

const aggregationsFetcher = (entries: MetricAggregationEntry[]) => {
  const calls: GetMetricAggregationsParams[] = []

  const fetcher = (params: GetMetricAggregationsParams): Promise<MetricAggregationPagedResult> => {
    calls.push(params)
    const page = entries.slice(0, params.limit ?? entries.length)
    return Promise.resolve({
      start: 0,
      totalEntriesCount: entries.length,
      entriesCount: page.length,
      entries: page,
    })
  }

  return { fetcher, calls }
}

const entriesFetcher = (entries: MetricDataEntry[]) => {
  const calls: GetMetricEntriesParams[] = []

  const fetcher = (params: GetMetricEntriesParams): Promise<MetricEntryPagedResult> => {
    calls.push(params)
    const page = entries.slice(0, params.limit ?? entries.length)
    return Promise.resolve({
      start: 0,
      totalEntriesCount: entries.length,
      entriesCount: page.length,
      entries: page,
    })
  }

  return { fetcher, calls }
}

const loadSeries = (sources: {
  aggregationsFetcher: Source<GetMetricAggregationsParams, MetricAggregationPagedResult>
  entriesFetcher: Source<GetMetricEntriesParams, MetricEntryPagedResult>
}) => {
  mockGetAggregations.mockImplementation(sources.aggregationsFetcher)
  mockGetEntries.mockImplementation(sources.entriesFetcher)
  return fetchMetricSeries(BASE_PARAMS, AGGREGATION_TYPES.DAILY)
}

const loadEntries = (fetcher: Source<GetMetricEntriesParams, MetricEntryPagedResult>) =>
  loadSeries({ aggregationsFetcher: aggregationsFetcher([]).fetcher, entriesFetcher: fetcher })

describe('fetchMetricSeries', () => {
  it('asks for aggregates of the requested period type, oldest first', async () => {
    const aggregations = aggregationsFetcher([dayRow(8, 5)])
    const entries = entriesFetcher([])

    await loadSeries({
      aggregationsFetcher: aggregations.fetcher,
      entriesFetcher: entries.fetcher,
    })

    expect(aggregations.calls[0]).toMatchObject({
      aggregationType: 'DAILY',
      metricType: 'user_authentication_success',
      appType: 'jans_auth',
      start_date: '2026-12-08T00:00:00',
      end_date: '2026-12-15T23:59:59',
      sortBy: 'jansStartDate',
      sortOrder: 'ascending',
    })
  })

  it('reads raw rows from an hour before the last aggregated period ends', async () => {
    const aggregations = aggregationsFetcher([dayRow(8, 5), dayRow(9, 7), dayRow(14, 22)])
    const entries = entriesFetcher([rawRow('2026-12-15T00:05:00', 1)])

    const result = await loadSeries({
      aggregationsFetcher: aggregations.fetcher,
      entriesFetcher: entries.fetcher,
    })

    expect(entries.calls).toHaveLength(1)
    expect(entries.calls[0]).toMatchObject({
      start_date: '2026-12-14T23:00:00',
      end_date: '2026-12-15T23:59:59',
    })
    expect(result.aggregations).toHaveLength(3)
    expect(result.entries).toHaveLength(1)
  })

  it('does not count a raw row again when the last aggregated period already holds it', async () => {
    const result = await loadSeries({
      aggregationsFetcher: aggregationsFetcher([
        { ...dayRow(14, 22), endDate: '2026-12-14T23:59:59.999' },
      ]).fetcher,
      entriesFetcher: rowsInside([
        spanRow('2026-12-14T23:54:59.998', '2026-12-14T23:59:59.998', 4),
        spanRow('2026-12-14T23:55:00.000', '2026-12-15T00:00:00.000', 3),
      ]),
    })

    expect(result.entries.map((row) => row.startDate)).toEqual(['2026-12-14T23:55:00.000'])
  })

  it('reads raw rows for the whole range when nothing has been aggregated', async () => {
    const aggregations = aggregationsFetcher([])
    const entries = entriesFetcher([rawRow('2026-12-09T10:00:00', 3)])

    const result = await loadSeries({
      aggregationsFetcher: aggregations.fetcher,
      entriesFetcher: entries.fetcher,
    })

    expect(entries.calls).toHaveLength(1)
    expect(entries.calls[0]).toMatchObject({
      start_date: '2026-12-07T23:00:00',
      end_date: '2026-12-15T23:59:59',
    })
    expect(result.aggregations).toEqual([])
    expect(result.entries).toHaveLength(1)
  })

  it('reads raw rows for the time before the first aggregated period', async () => {
    const aggregations = aggregationsFetcher([dayRow(11, 4), dayRow(12, 6)])
    const entries = entriesFetcher([])

    await loadSeries({
      aggregationsFetcher: aggregations.fetcher,
      entriesFetcher: entries.fetcher,
    })

    expect(entries.calls).toHaveLength(2)
    expect(entries.calls[0]).toMatchObject({
      start_date: '2026-12-07T23:00:00',
      end_date: '2026-12-10T23:59:59',
    })
    expect(entries.calls[1]).toMatchObject({
      start_date: '2026-12-12T23:00:00',
      end_date: '2026-12-15T23:59:59',
    })
  })

  it('skips the raw read when the aggregates reach the end of the range', async () => {
    const aggregations = aggregationsFetcher([dayRow(8, 5), dayRow(14, 22), dayRow(15, 9)])
    const entries = entriesFetcher([])

    await loadSeries({
      aggregationsFetcher: aggregations.fetcher,
      entriesFetcher: entries.fetcher,
    })

    expect(entries.calls).toHaveLength(0)
  })

  it('reports truncation when either source runs short', async () => {
    const shortAggregations = (): Promise<MetricAggregationPagedResult> =>
      Promise.resolve({ totalEntriesCount: 500, entries: [dayRow(8, 5)] })
    const entries = entriesFetcher([])

    const result = await loadSeries({
      aggregationsFetcher: shortAggregations,
      entriesFetcher: entries.fetcher,
    })

    expect(result.isTruncated).toBe(true)
  })

  it('keeps a raw row that starts before the last aggregated period ends and finishes after it', async () => {
    const result = await loadSeries({
      aggregationsFetcher: aggregationsFetcher([dayRow(8, 5), dayRow(14, 22)]).fetcher,
      entriesFetcher: rowsInside([
        spanRow('2026-12-14T23:51:58.989', '2026-12-14T23:56:58.988', 4),
        spanRow('2026-12-14T23:56:58.989', '2026-12-15T00:01:58.994', 2),
        spanRow('2026-12-15T00:01:58.995', '2026-12-15T00:06:58.994', 3),
      ]),
    })

    expect(result.entries.map((row) => row.startDate)).toEqual([
      '2026-12-14T23:56:58.989',
      '2026-12-15T00:01:58.995',
    ])
  })

  it('keeps a raw row that finishes just after the range starts', async () => {
    const result = await loadSeries({
      aggregationsFetcher: aggregationsFetcher([]).fetcher,
      entriesFetcher: rowsInside([
        spanRow('2026-12-07T23:51:58.989', '2026-12-07T23:56:58.988', 4),
        spanRow('2026-12-07T23:56:58.989', '2026-12-08T00:01:58.994', 2),
      ]),
    })

    expect(result.entries.map((row) => row.startDate)).toEqual(['2026-12-07T23:56:58.989'])
  })
})

const hourRow = (hour: number, count: number, day = 15): MetricAggregationEntry => {
  const start = `2026-12-${day}T${String(hour).padStart(2, '0')}`
  return { startDate: `${start}:00:00`, endDate: `${start}:59:59.999`, data: { count } }
}

describe('hourly totals for the current day', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: Date.UTC(2026, 11, 15, 14, 9) })
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  const loadWithHours = async (
    days: MetricAggregationEntry[],
    hours: MetricAggregationEntry[],
    rows: MetricDataEntry[] = [],
  ) => {
    const daily = aggregationsFetcher(days)
    const hourly = aggregationsFetcher(hours)
    const entryCalls: GetMetricEntriesParams[] = []
    const result = await loadSeries({
      aggregationsFetcher: (params) =>
        (params.aggregationType === AGGREGATION_TYPES.HOURLY ? hourly : daily).fetcher(params),
      entriesFetcher: (params) => {
        entryCalls.push(params)
        return rowsInside(rows)(params)
      },
    })
    return { result, hourlyCalls: hourly.calls, entryCalls }
  }

  it('reads hourly totals for today and raw rows only after the last one', async () => {
    const { result, hourlyCalls, entryCalls } = await loadWithHours(
      [dayRow(8, 5), dayRow(14, 22)],
      [hourRow(0, 1), hourRow(1, 2), hourRow(2, 3)],
      [
        spanRow('2026-12-15T02:50:00.000', '2026-12-15T02:55:00.000', 9),
        spanRow('2026-12-15T02:58:00.000', '2026-12-15T03:03:00.000', 4),
      ],
    )

    expect(hourlyCalls).toHaveLength(1)
    expect(hourlyCalls[0]).toMatchObject({
      start_date: '2026-12-15T00:00:00',
      end_date: '2026-12-15T23:59:59',
    })
    expect(entryCalls).toHaveLength(1)
    expect(entryCalls[0]).toMatchObject({
      start_date: '2026-12-15T02:00:00',
      end_date: '2026-12-15T23:59:59',
    })
    expect(result.aggregations.map(({ data }) => data?.count)).toEqual([5, 22, 1, 2, 3])
    expect(result.entries.map((entry) => entry.data?.intervalCount)).toEqual([4])
  })

  it('reads raw rows for an hour that has no total', async () => {
    const { result, entryCalls } = await loadWithHours(
      [dayRow(8, 5), dayRow(14, 22)],
      [hourRow(0, 1), hourRow(2, 3)],
      [
        spanRow('2026-12-15T01:10:00.000', '2026-12-15T01:15:00.000', 6),
        spanRow('2026-12-15T02:10:00.000', '2026-12-15T02:15:00.000', 7),
      ],
    )

    expect(entryCalls.map(({ start_date, end_date }) => [start_date, end_date])).toEqual([
      ['2026-12-15T00:00:00', '2026-12-15T01:59:59'],
      ['2026-12-15T02:00:00', '2026-12-15T23:59:59'],
    ])
    expect(result.entries.map((entry) => entry.data?.intervalCount)).toEqual([6])
  })

  it('reads raw rows for yesterday while it has no daily total yet', async () => {
    const { result, entryCalls } = await loadWithHours(
      [dayRow(8, 5), dayRow(13, 22)],
      [hourRow(0, 1)],
      [spanRow('2026-12-14T10:00:00.000', '2026-12-14T10:05:00.000', 8)],
    )

    expect(entryCalls.map(({ start_date, end_date }) => [start_date, end_date])).toEqual([
      ['2026-12-13T23:00:00', '2026-12-14T23:59:59'],
      ['2026-12-15T00:00:00', '2026-12-15T23:59:59'],
    ])
    expect(result.entries.map((entry) => entry.data?.intervalCount)).toEqual([8])
  })

  it('does not count an hour again when a daily total already holds it', async () => {
    const { result, entryCalls } = await loadWithHours(
      [dayRow(8, 5), dayRow(15, 22)],
      [hourRow(0, 1), hourRow(1, 2)],
    )

    expect(entryCalls).toHaveLength(0)
    expect(result.aggregations.map(({ data }) => data?.count)).toEqual([5, 22])
  })

  it('reads raw rows for today when the hourly totals fail to load', async () => {
    const daily = aggregationsFetcher([dayRow(8, 5), dayRow(14, 22)])

    const result = await loadSeries({
      aggregationsFetcher: (params) =>
        params.aggregationType === AGGREGATION_TYPES.HOURLY
          ? Promise.reject(new Error('Request failed with status code 500'))
          : daily.fetcher(params),
      entriesFetcher: rowsInside([
        spanRow('2026-12-15T01:10:00.000', '2026-12-15T01:15:00.000', 6),
      ]),
    })

    expect(result.aggregations.map(({ data }) => data?.count)).toEqual([5, 22])
    expect(result.entries.map((entry) => entry.data?.intervalCount)).toEqual([6])
    expect(result.isTruncated).toBe(false)
  })

  it('does not ask for hourly totals when the range ended before today', async () => {
    jest.setSystemTime(Date.UTC(2026, 11, 20, 9, 0))

    const { hourlyCalls } = await loadWithHours([dayRow(8, 5), dayRow(14, 22)], [])

    expect(hourlyCalls).toHaveLength(0)
  })
})

const FIRST_ROW_MS = Date.UTC(2026, 11, 9, 6, 0)

const row = (index: number): MetricDataEntry => ({
  id: `row-${index}`,
  startDate: new Date(FIRST_ROW_MS + index * 60_000).toISOString().slice(0, 19),
  data: { intervalCount: 1 },
})

const pagedFetcher = (total: number, serverMaxCount: number = PAGE_SIZE) => {
  const calls: GetMetricEntriesParams[] = []

  const fetcher = (params: GetMetricEntriesParams): Promise<MetricEntryPagedResult> => {
    calls.push(params)
    const first = Math.max(0, (Date.parse(`${params.start_date}Z`) - FIRST_ROW_MS) / 60_000)
    const remaining = Math.max(0, total - first)
    const limit = Math.min(params.limit ?? PAGE_SIZE, serverMaxCount, remaining)
    const entries = Array.from({ length: limit }, (_, offset) => row(first + offset))
    return Promise.resolve({
      start: 0,
      totalEntriesCount: remaining,
      entriesCount: entries.length,
      entries,
    })
  }

  return { fetcher, calls }
}

const sharedStartFetcher = (rows: MetricDataEntry[], serverMaxCount: number) => {
  const calls: GetMetricEntriesParams[] = []

  const fetcher = (params: GetMetricEntriesParams): Promise<MetricEntryPagedResult> => {
    calls.push(params)
    const tieOrder = calls.length % 2 === 0 ? -1 : 1
    const matching = rows
      .filter((entry) => (entry.startDate ?? '') >= params.start_date)
      .sort(
        (a, b) =>
          (a.startDate ?? '').localeCompare(b.startDate ?? '') ||
          tieOrder * (a.id ?? '').localeCompare(b.id ?? ''),
      )
    const entries = matching.slice(0, Math.min(params.limit ?? PAGE_SIZE, serverMaxCount))
    return Promise.resolve({
      start: 0,
      totalEntriesCount: matching.length,
      entriesCount: entries.length,
      entries,
    })
  }

  return { fetcher, calls }
}

const sharedStartRow = (id: string, startDate: string): MetricDataEntry => ({
  id,
  startDate,
  data: { intervalCount: 1 },
})

describe('reading every page', () => {
  it('returns a single page whole when it already covers the total', async () => {
    const { fetcher, calls } = pagedFetcher(12)

    const result = await loadEntries(fetcher)

    expect(result.entries).toHaveLength(12)
    expect(result.isTruncated).toBe(false)
    expect(calls).toHaveLength(1)
  })

  it('walks every page so a multi-page window is counted in full', async () => {
    const total = PAGE_SIZE * 3 + 17
    const { fetcher, calls } = pagedFetcher(total)

    const result = await loadEntries(fetcher)

    expect(result.entries).toHaveLength(total)
    expect(new Set(result.entries.map((entry) => entry.id)).size).toBe(total)
    expect(result.isTruncated).toBe(false)
    expect(calls).toHaveLength(4)
  })

  it('asks for each next page from the last start time it read, oldest first', async () => {
    const { fetcher, calls } = pagedFetcher(PAGE_SIZE + 5)

    await loadEntries(fetcher)

    expect(calls.map((call) => call.start_date)).toEqual([
      '2026-12-07T23:00:00',
      row(PAGE_SIZE - 1).startDate,
    ])
    expect(calls[1]).toMatchObject({ sortBy: 'jansStartDate', sortOrder: 'ascending' })
    expect(calls[1]).not.toHaveProperty('startIndex')
  })

  it('reads every row once when rows that share a start time come back in another order', async () => {
    const rows = [
      sharedStartRow('a', '2026-12-09T06:00:00'),
      sharedStartRow('b', '2026-12-09T06:00:00'),
      sharedStartRow('c', '2026-12-09T06:00:00'),
      sharedStartRow('d', '2026-12-09T06:05:00'),
      sharedStartRow('e', '2026-12-09T06:05:00'),
      sharedStartRow('f', '2026-12-09T06:10:00'),
      sharedStartRow('g', '2026-12-09T06:15:00'),
    ]
    const { fetcher, calls } = sharedStartFetcher(rows, 4)

    const result = await loadEntries(fetcher)

    expect(calls.map((call) => call.start_date)).toEqual([
      '2026-12-07T23:00:00',
      '2026-12-09T06:05:00',
    ])
    expect(result.entries.map((entry) => entry.id).sort()).toEqual([
      'a',
      'b',
      'c',
      'd',
      'e',
      'f',
      'g',
    ])
    expect(result.isTruncated).toBe(false)
  })

  it('reports truncation when more rows share one start time than a page holds', async () => {
    const rows = ['a', 'b', 'c', 'd', 'e'].map((id) => sharedStartRow(id, '2026-12-09T06:00:00'))
    const { fetcher, calls } = sharedStartFetcher(rows, 3)

    const result = await loadEntries(fetcher)

    expect(calls).toHaveLength(2)
    expect(result.isTruncated).toBe(true)
  })

  it('reports truncation instead of silently returning a short series', async () => {
    const total = PAGE_SIZE * (MAX_ENTRY_PAGES + 5)
    const { fetcher, calls } = pagedFetcher(total)

    const result = await loadEntries(fetcher)

    expect(calls).toHaveLength(MAX_ENTRY_PAGES)
    expect(result.isTruncated).toBe(true)
  })

  it('keeps walking when the server caps the page size below the requested limit', async () => {
    const serverMaxCount = 200
    const total = serverMaxCount * 2 + 50
    const { fetcher, calls } = pagedFetcher(total, serverMaxCount)

    const result = await loadEntries(fetcher)

    expect(result.entries).toHaveLength(total)
    expect(result.isTruncated).toBe(false)
    expect(calls).toHaveLength(3)
  })

  it('reports truncation when the rows run out before the reported total', async () => {
    const calls: GetMetricEntriesParams[] = []
    const fetcher = (params: GetMetricEntriesParams): Promise<MetricEntryPagedResult> => {
      calls.push(params)
      const entries = calls.length === 1 ? [row(0)] : []
      return Promise.resolve({
        start: 0,
        totalEntriesCount: 9999,
        entriesCount: entries.length,
        entries,
      })
    }

    const result = await loadEntries(fetcher)

    expect(calls).toHaveLength(2)
    expect(result.entries).toHaveLength(1)
    expect(result.isTruncated).toBe(true)
  })

  it('treats a response with no entries array as the end of the walk', async () => {
    const fetcher = () => Promise.resolve({} as MetricEntryPagedResult)

    const result = await loadEntries(fetcher)

    expect(result.entries).toEqual([])
    expect(result.isTruncated).toBe(false)
  })
})
