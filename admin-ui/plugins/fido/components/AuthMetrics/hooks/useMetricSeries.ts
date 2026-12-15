import { useMemo } from 'react'
import { useQueries, type UseQueryResult } from '@tanstack/react-query'
import { useAppSelector } from '@/redux/hooks'
import { createUtcDate, toApiDatetime, toApiEndDatetime } from '@/utils/dayjsUtils'
import {
  getMetricAggregations,
  getMetricEntries,
  type GetMetricAggregationsParams,
  type GetMetricEntriesParams,
  type MetricAggregationEntry,
  type MetricDataEntry,
} from 'JansConfigApi'
import {
  AUTH_METRICS_CACHE_CONFIG,
  AUTH_SERVER_APP_TYPE,
  MAX_ENTRY_PAGES,
  METRIC_TYPES,
  PAGE_SIZE,
  POINT_LABEL_FORMAT,
  RAW_LOOKBACK_MS,
} from '../constants'
import {
  aggregationTypeForRange,
  finishTime,
  formatDateForApi,
  formatEndDateForApi,
  toSeriesPoints,
} from '../utils'
import type {
  AggregationsFetcher,
  AggregationType,
  EntriesFetcher,
  MetricRange,
  MetricSeries,
  MetricSeriesResult,
  MetricSeriesState,
  PagedWalk,
} from '../types'

const defaultEntriesFetcher: EntriesFetcher = (params, signal) =>
  getMetricEntries(params, undefined, signal)

const defaultAggregationsFetcher: AggregationsFetcher = (params, signal) =>
  getMetricAggregations(params, undefined, signal)

const walkPages = async <Entry>(
  fetchPage: (startIndex: number) => Promise<{ entries?: Entry[]; totalEntriesCount?: number }>,
): Promise<PagedWalk<Entry>> => {
  const collected: Entry[] = []
  let totalCount = 0

  for (let page = 0; page < MAX_ENTRY_PAGES; page += 1) {
    const result = await fetchPage(collected.length)

    const batch = result?.entries ?? []
    collected.push(...batch)
    totalCount = result?.totalEntriesCount ?? collected.length

    if (batch.length === 0 || collected.length >= totalCount) break
  }

  return { entries: collected, totalCount, isTruncated: collected.length < totalCount }
}

const fetchAllMetricEntries = (
  baseParams: GetMetricEntriesParams,
  {
    fetcher = defaultEntriesFetcher,
    signal,
  }: { fetcher?: EntriesFetcher; signal?: AbortSignal } = {},
): Promise<PagedWalk<MetricDataEntry>> =>
  walkPages((startIndex) =>
    fetcher(
      {
        ...baseParams,
        startIndex,
        limit: PAGE_SIZE.SERIES,
        sortBy: 'jansStartDate',
        sortOrder: 'ascending',
      },
      signal,
    ),
  )

const fetchAllMetricAggregations = (
  baseParams: GetMetricAggregationsParams,
  {
    fetcher = defaultAggregationsFetcher,
    signal,
  }: { fetcher?: AggregationsFetcher; signal?: AbortSignal } = {},
): Promise<PagedWalk<MetricAggregationEntry>> =>
  walkPages((startIndex) =>
    fetcher(
      {
        ...baseParams,
        startIndex,
        limit: PAGE_SIZE.SERIES,
        sortBy: 'jansStartDate',
        sortOrder: 'ascending',
      },
      signal,
    ),
  )

const fetchMetricSeries = async (
  baseParams: GetMetricEntriesParams,
  aggregationType: AggregationType,
  {
    entriesFetcher,
    aggregationsFetcher,
    signal,
  }: {
    entriesFetcher?: EntriesFetcher
    aggregationsFetcher?: AggregationsFetcher
    signal?: AbortSignal
  } = {},
): Promise<MetricSeriesResult> => {
  const aggregated = await fetchAllMetricAggregations(
    { ...baseParams, aggregationType },
    { fetcher: aggregationsFetcher, signal },
  )

  const rangeStartMs = createUtcDate(baseParams.start_date).valueOf()
  const rangeEndMs = createUtcDate(baseParams.end_date).valueOf()
  const segments: { fromMs: number; end_date: string }[] = []

  if (aggregated.entries.length === 0) {
    segments.push({ fromMs: rangeStartMs, end_date: baseParams.end_date })
  } else {
    const firstStartMs = aggregated.entries.reduce(
      (earliest, entry) => Math.min(earliest, createUtcDate(entry.startDate).valueOf()),
      Number.POSITIVE_INFINITY,
    )
    const lastEndMs = aggregated.entries.reduce(
      (latest, entry) => Math.max(latest, createUtcDate(entry.endDate).valueOf()),
      Number.NEGATIVE_INFINITY,
    )

    if (firstStartMs > rangeStartMs) {
      segments.push({
        fromMs: rangeStartMs,
        end_date: toApiEndDatetime(createUtcDate(firstStartMs - 1)),
      })
    }

    const nextStartMs = Math.floor(lastEndMs / 1000) * 1000 + 1000

    if (nextStartMs <= rangeEndMs) {
      segments.push({ fromMs: nextStartMs, end_date: baseParams.end_date })
    }
  }

  const walks = await Promise.all(
    segments.map(async ({ fromMs, end_date }) => {
      const walk = await fetchAllMetricEntries(
        {
          ...baseParams,
          start_date: toApiDatetime(createUtcDate(fromMs - RAW_LOOKBACK_MS)),
          end_date,
        },
        { fetcher: entriesFetcher, signal },
      )

      return {
        ...walk,
        entries: walk.entries.filter(
          (entry) => createUtcDate(finishTime(entry)).valueOf() >= fromMs,
        ),
      }
    }),
  )

  return {
    aggregations: aggregated.entries,
    entries: walks.flatMap((walk) => walk.entries),
    totalCount: walks.reduce((total, walk) => total + walk.totalCount, aggregated.totalCount),
    isTruncated: aggregated.isTruncated || walks.some((walk) => walk.isTruncated),
  }
}

const CHART_METRICS = [
  METRIC_TYPES.AUTH_SUCCESS,
  METRIC_TYPES.AUTH_FAILURE,
  METRIC_TYPES.ACCESS_TOKEN,
  METRIC_TYPES.ID_TOKEN,
  METRIC_TYPES.REFRESH_TOKEN,
  METRIC_TYPES.AUTHORIZATION_CODE,
]

const toMetricSeries = ({ aggregations, entries, isTruncated }: MetricSeriesResult) => ({
  points: toSeriesPoints(aggregations, entries, POINT_LABEL_FORMAT),
  isTruncated,
})

const combineSeries = (results: UseQueryResult<MetricSeries>[]): MetricSeriesState => ({
  isBusy: results.some(({ isFetching }) => isFetching),
  loaded: results.some(({ isPending }) => isPending)
    ? null
    : {
        points: Object.fromEntries(
          CHART_METRICS.map((metricType, index) => [metricType, results[index].data?.points ?? []]),
        ),
        isError: results.every(({ isError }) => isError),
        isPartial:
          results.some(({ isError }) => isError) && !results.every(({ isError }) => isError),
        isTruncated: results.some(({ data }) => data?.isTruncated),
      },
})

const useMetricSeries = (range: MetricRange): MetricSeriesState => {
  const hasSession = useAppSelector((state) => state.authReducer?.hasSession)

  const queries = useMemo(() => {
    const aggregationType = aggregationTypeForRange(range.startDate, range.endDate)

    return CHART_METRICS.map((metricType) => {
      const params: GetMetricEntriesParams = {
        metricType,
        start_date: formatDateForApi(range.startDate),
        end_date: formatEndDateForApi(range.endDate),
        appType: AUTH_SERVER_APP_TYPE,
      }

      return {
        queryKey: ['metric-series', params, aggregationType],
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          fetchMetricSeries(params, aggregationType, { signal }),
        select: toMetricSeries,
        enabled: hasSession === true,
        staleTime: AUTH_METRICS_CACHE_CONFIG.STALE_TIME,
        gcTime: AUTH_METRICS_CACHE_CONFIG.GC_TIME,
      }
    })
  }, [range, hasSession])

  return useQueries({ queries, combine: combineSeries })
}

export { fetchAllMetricEntries, fetchMetricSeries, useMetricSeries }
