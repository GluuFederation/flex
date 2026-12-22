import { useCallback, useMemo } from 'react'
import { useQueries, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { useAppSelector } from '@/redux/hooks'
import { createUtcDate, toApiDatetime, toApiEndDatetime } from '@/utils/dayjsUtils'
import {
  getMetricAggregations,
  getMetricEntries,
  type GetMetricEntriesParams,
  type MetricAggregationEntry,
  type MetricDataEntry,
} from 'JansConfigApi'
import {
  AUTH_SERVER_APP_TYPE,
  MAX_ENTRY_PAGES,
  METRIC_TYPES,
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
import type {
  AggregationType,
  MetricRange,
  MetricSeries,
  MetricSeriesOptions,
  MetricSeriesResult,
  MetricSeriesState,
  MetricType,
  PagedWalk,
} from '../types'

const QUERY_KEY = 'metric-series'

const walkPages = async <Entry extends { id?: string }>(
  fetchPage: (
    page: Pick<GetMetricEntriesParams, 'startIndex' | 'limit'>,
  ) => Promise<{ entries?: Entry[]; totalEntriesCount?: number }>,
): Promise<PagedWalk<Entry>> => {
  const collected: Entry[] = []
  const seenIds = new Set<string>()
  let fetchedCount = 0
  let totalCount = 0

  for (let page = 0; page < MAX_ENTRY_PAGES; page += 1) {
    const result = await fetchPage({ startIndex: fetchedCount, limit: PAGE_SIZE })

    const batch = result?.entries ?? []
    fetchedCount += batch.length
    totalCount = result?.totalEntriesCount ?? fetchedCount
    batch.forEach((entry) => {
      if (entry.id && seenIds.has(entry.id)) return
      if (entry.id) seenIds.add(entry.id)
      collected.push(entry)
    })

    if (batch.length === 0 || fetchedCount >= totalCount) break
  }

  return { entries: collected, isTruncated: fetchedCount < totalCount }
}

const fetchMetricSeries = async (
  baseParams: GetMetricEntriesParams,
  aggregationType: AggregationType,
  signal?: AbortSignal,
): Promise<MetricSeriesResult> => {
  const aggregated = await walkPages<MetricAggregationEntry>((page) =>
    getMetricAggregations({ ...baseParams, ...page, aggregationType }, undefined, signal),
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
      const start_date = toApiDatetime(createUtcDate(fromMs - RAW_LOOKBACK_MS))
      const walk = await walkPages<MetricDataEntry>((page) =>
        getMetricEntries({ ...baseParams, ...page, start_date, end_date }, undefined, signal),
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
    isTruncated: aggregated.isTruncated || walks.some((walk) => walk.isTruncated),
  }
}

const CHART_METRICS: readonly MetricType[] = [
  METRIC_TYPES.AUTH_SUCCESS,
  METRIC_TYPES.AUTH_FAILURE,
  METRIC_TYPES.ACCESS_TOKEN,
  METRIC_TYPES.ID_TOKEN,
  METRIC_TYPES.REFRESH_TOKEN,
  METRIC_TYPES.AUTHORIZATION_CODE,
  METRIC_TYPES.CLIENT_REGISTRATION,
  METRIC_TYPES.AUTH_TIME,
]

const toMetricSeries = ({ aggregations, entries, isTruncated }: MetricSeriesResult) => ({
  points: toSeriesPoints(aggregations, entries),
  isTruncated,
})

const latestData = ({ data, isError }: UseQueryResult<MetricSeries>) => (isError ? undefined : data)

const hasNothingToShow = (result: UseQueryResult<MetricSeries>) => !latestData(result)

const combineSeries =
  (metricTypes: readonly MetricType[]) =>
  (results: UseQueryResult<MetricSeries>[]): Omit<MetricSeriesState, 'refetch'> => ({
    isBusy: results.some(({ isFetching }) => isFetching),
    loaded: results.some(({ isPending, isFetching }) => isPending || isFetching)
      ? null
      : {
          points: Object.fromEntries(
            metricTypes.flatMap((metricType, index) => {
              const data = latestData(results[index])
              return data ? [[metricType, data.points]] : []
            }),
          ),
          loadedAt: Math.max(...results.map(({ dataUpdatedAt }) => dataUpdatedAt)),
          isError: results.every(hasNothingToShow),
          isPartial: results.some(({ isError }) => isError) && !results.every(hasNothingToShow),
          isTruncated: results.some((result) => latestData(result)?.isTruncated),
        },
  })

const useMetricSeries = (
  range: MetricRange,
  { metricTypes = CHART_METRICS, enabled = true, staleTime = 0 }: MetricSeriesOptions = {},
): MetricSeriesState => {
  const hasSession = useAppSelector((state) => state.authReducer?.hasSession)
  const queryClient = useQueryClient()

  const queries = useMemo(() => {
    const aggregationType = aggregationTypeForRange(range.startDate, range.endDate)

    return metricTypes.map((metricType) => {
      const params: GetMetricEntriesParams = {
        metricType,
        start_date: formatDateForApi(range.startDate),
        end_date: formatEndDateForApi(range.endDate),
        appType: AUTH_SERVER_APP_TYPE,
      }

      return {
        queryKey: [QUERY_KEY, params, aggregationType],
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          fetchMetricSeries(params, aggregationType, signal),
        select: toMetricSeries,
        enabled: enabled && hasSession === true,
        // Intentional: by default always reload, both on View and when the page opens. The auth
        // server writes new sign-ins every few minutes, so cached numbers would hide recent activity.
        staleTime,
      }
    })
  }, [range, metricTypes, enabled, staleTime, hasSession])

  const combine = useMemo(() => combineSeries(metricTypes), [metricTypes])

  const refetch = useCallback(() => {
    queryClient.refetchQueries({ queryKey: [QUERY_KEY], type: 'active' })
  }, [queryClient])

  return { ...useQueries({ queries, combine }), refetch }
}

export { fetchMetricSeries, useMetricSeries }
