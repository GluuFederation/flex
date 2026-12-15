import { useMemo } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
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
  POINT_LABEL_FORMAT,
  MAX_ENTRY_PAGES,
  PAGE_SIZE,
  RAW_LOOKBACK_MS,
} from '../constants'
import {
  aggregationTypeForRange,
  finishTime,
  formatDateForApi,
  formatEndDateForApi,
  toSeriesPoints,
} from '../utils'
import { AUTH_SERVER_APP_TYPE } from '../constants'
import type {
  AggregationsFetcher,
  AggregationType,
  EntriesFetcher,
  MetricPoint,
  MetricQueryOptions,
  MetricRange,
  MetricSeriesResult,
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

const useIsEnabled = (range: MetricRange, options?: MetricQueryOptions) => {
  const hasSession = useAppSelector((state) => state.authReducer?.hasSession)
  return (options?.enabled ?? true) && hasSession === true && !!range.startDate && !!range.endDate
}

const sharedQueryConfig = {
  staleTime: AUTH_METRICS_CACHE_CONFIG.STALE_TIME,
  gcTime: AUTH_METRICS_CACHE_CONFIG.GC_TIME,
  placeholderData: keepPreviousData,
}

const useAllMetricEntries = (
  args: {
    range: MetricRange
    metricType: string
    appType?: string
    subType?: string
  },
  options?: MetricQueryOptions,
) => {
  const { range, metricType, appType = AUTH_SERVER_APP_TYPE, subType } = args
  const isEnabled = useIsEnabled(range, options) && !!metricType

  const params: GetMetricEntriesParams = useMemo(
    () => ({
      metricType,
      start_date: formatDateForApi(range.startDate),
      end_date: formatEndDateForApi(range.endDate),
      ...(appType ? { appType } : {}),
      ...(subType ? { subType } : {}),
    }),
    [metricType, range.startDate, range.endDate, appType, subType],
  )

  const aggregationType = useMemo(
    () => aggregationTypeForRange(range.startDate, range.endDate),
    [range.startDate, range.endDate],
  )

  const query = useQuery({
    queryKey: ['metric-series', params, aggregationType],
    queryFn: ({ signal }) => fetchMetricSeries(params, aggregationType, { signal }),
    enabled: isEnabled,
    ...sharedQueryConfig,
  })

  const points: MetricPoint[] = useMemo(
    () => toSeriesPoints(query.data?.aggregations, query.data?.entries, POINT_LABEL_FORMAT),
    [query.data],
  )

  return {
    ...query,
    points,
    totalCount: query.data?.totalCount ?? 0,
    isTruncated: query.data?.isTruncated ?? false,
  }
}

export { fetchAllMetricEntries, fetchMetricSeries, useAllMetricEntries }
