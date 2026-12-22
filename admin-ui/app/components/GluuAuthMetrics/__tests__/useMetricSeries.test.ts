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
    const start = params.startIndex ?? 0
    const page = entries.slice(start, start + (params.limit ?? entries.length))
    return Promise.resolve({
      start,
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
    const start = params.startIndex ?? 0
    const page = entries.slice(start, start + (params.limit ?? entries.length))
    return Promise.resolve({
      start,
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
  it('asks for aggregates of the requested period type without a server sort', async () => {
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
    })
    expect(aggregations.calls[0]).not.toHaveProperty('sortBy')
    expect(aggregations.calls[0]).not.toHaveProperty('sortOrder')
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
      aggregationsFetcher: (params) =>
        (params.startIndex ?? 0) === 0
          ? shortAggregations()
          : Promise.resolve({ totalEntriesCount: 500, entries: [] }),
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

const row = (index: number): MetricDataEntry => ({
  id: `row-${index}`,
  startDate: '2026-12-09T06:00:00',
  data: { intervalCount: 1 },
})

const pagedFetcher = (total: number, serverMaxCount: number = PAGE_SIZE) => {
  const calls: GetMetricEntriesParams[] = []

  const fetcher = (params: GetMetricEntriesParams): Promise<MetricEntryPagedResult> => {
    calls.push(params)
    const start = params.startIndex ?? 0
    const limit = Math.min(params.limit ?? PAGE_SIZE, serverMaxCount)
    const entries = Array.from(
      { length: Math.max(0, Math.min(limit, total - start)) },
      (_, offset) => row(start + offset),
    )
    return Promise.resolve({
      start,
      totalEntriesCount: total,
      entriesCount: entries.length,
      entries,
    })
  }

  return { fetcher, calls }
}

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
    expect(result.isTruncated).toBe(false)
    expect(calls).toHaveLength(4)
    expect(calls.map((call) => call.startIndex)).toEqual([
      0,
      PAGE_SIZE,
      PAGE_SIZE * 2,
      PAGE_SIZE * 3,
    ])
  })

  it('pages without a server sort, since start dates are shared and would shift rows', async () => {
    const { fetcher, calls } = pagedFetcher(5)

    await loadEntries(fetcher)

    expect(calls[0]).not.toHaveProperty('sortBy')
    expect(calls[0]).not.toHaveProperty('sortOrder')
  })

  it('keeps one copy of a row the server sends on two pages', async () => {
    const pages = [
      [row(0), row(1)],
      [row(1), row(2)],
    ]
    const calls: GetMetricEntriesParams[] = []
    const fetcher = (params: GetMetricEntriesParams): Promise<MetricEntryPagedResult> => {
      calls.push(params)
      const entries = pages[calls.length - 1] ?? []
      return Promise.resolve({
        start: params.startIndex ?? 0,
        totalEntriesCount: 4,
        entriesCount: entries.length,
        entries,
      })
    }

    const result = await loadEntries(fetcher)

    expect(calls.map((call) => call.startIndex)).toEqual([0, 2])
    expect(result.entries.map((entry) => entry.id)).toEqual(['row-0', 'row-1', 'row-2'])
    expect(result.isTruncated).toBe(false)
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
    expect(calls.map((call) => call.startIndex)).toEqual([0, 200, 400])
  })

  it('reports truncation when the rows run out before the reported total', async () => {
    const calls: GetMetricEntriesParams[] = []
    const fetcher = (params: GetMetricEntriesParams): Promise<MetricEntryPagedResult> => {
      calls.push(params)
      const entries = (params.startIndex ?? 0) === 0 ? [row(0)] : []
      return Promise.resolve({
        start: params.startIndex ?? 0,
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
