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
  AGGREGATION_TYPES,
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

const walkPages = async <Entry extends { id?: string; startDate?: string }>(
  startDate: string,
  fetchPage: (
    page: Pick<GetMetricEntriesParams, 'start_date' | 'limit' | 'sortBy' | 'sortOrder'>,
  ) => Promise<{ entries?: Entry[]; totalEntriesCount?: number }>,
): Promise<PagedWalk<Entry>> => {
  const collected: Entry[] = []
  const seenIds = new Set<string>()
  let cursor = startDate

  for (let page = 0; page < MAX_ENTRY_PAGES; page += 1) {
    const result = await fetchPage({
      start_date: cursor,
      limit: PAGE_SIZE,
      sortBy: 'jansStartDate',
      sortOrder: 'ascending',
    })

    const batch = result?.entries ?? []
    batch.forEach((entry) => {
      if (entry.id && seenIds.has(entry.id)) return
      if (entry.id) seenIds.add(entry.id)
      collected.push(entry)
    })

    if (batch.length >= (result?.totalEntriesCount ?? batch.length)) {
      return { entries: collected, isTruncated: false }
    }

    const nextCursor = batch.reduce((latest, entry) => {
      const start = entry.startDate ? toApiDatetime(createUtcDate(entry.startDate)) : latest
      return start > latest ? start : latest
    }, cursor)

    if (nextCursor === cursor) break
    cursor = nextCursor
  }

  return { entries: collected, isTruncated: true }
}

const fetchMetricSeries = async (
  baseParams: GetMetricEntriesParams,
  aggregationType: AggregationType,
  signal?: AbortSignal,
): Promise<MetricSeriesResult> => {
  const rangeStartMs = createUtcDate(baseParams.start_date).valueOf()
  const rangeEndMs = createUtcDate(baseParams.end_date).valueOf()
  const today = createUtcDate().startOf('day')
  const includesToday = today.valueOf() >= rangeStartMs && today.valueOf() <= rangeEndMs

  const fetchTotals = (type: AggregationType, startDate: string) =>
    walkPages<MetricAggregationEntry>(startDate, (page) =>
      getMetricAggregations({ ...baseParams, ...page, aggregationType: type }, undefined, signal),
    )

  const [totals, todayHours] = await Promise.all([
    fetchTotals(aggregationType, baseParams.start_date),
    aggregationType === AGGREGATION_TYPES.DAILY && includesToday
      ? fetchTotals(AGGREGATION_TYPES.HOURLY, toApiDatetime(today)).catch(() => undefined)
      : undefined,
  ])

  const segments: { fromMs: number; end_date: string }[] = []
  let fromMs = rangeStartMs

  const coverPeriod = (startMs: number, endMs: number) => {
    if (startMs > fromMs) {
      segments.push({ fromMs, end_date: toApiEndDatetime(createUtcDate(startMs - 1)) })
    }
    fromMs = Math.max(fromMs, Math.floor(endMs / 1000) * 1000 + 1000)
  }

  if (totals.entries.length > 0) {
    coverPeriod(
      Math.min(...totals.entries.map(({ startDate }) => createUtcDate(startDate).valueOf())),
      Math.max(...totals.entries.map(({ endDate }) => createUtcDate(endDate).valueOf())),
    )
  }

  const totalsEndMs = fromMs
  const hours = (todayHours?.entries ?? []).filter(
    ({ startDate }) => createUtcDate(startDate).valueOf() >= totalsEndMs,
  )
  hours.forEach(({ startDate, endDate }) =>
    coverPeriod(createUtcDate(startDate).valueOf(), createUtcDate(endDate).valueOf()),
  )

  if (fromMs <= rangeEndMs) {
    segments.push({ fromMs, end_date: baseParams.end_date })
  }

  const walks = await Promise.all(
    segments.map(async ({ fromMs: segmentStartMs, end_date }) => {
      const start_date = toApiDatetime(createUtcDate(segmentStartMs - RAW_LOOKBACK_MS))
      const walk = await walkPages<MetricDataEntry>(start_date, (page) =>
        getMetricEntries({ ...baseParams, ...page, end_date }, undefined, signal),
      )

      return {
        ...walk,
        entries: walk.entries.filter(
          (entry) => createUtcDate(finishTime(entry)).valueOf() >= segmentStartMs,
        ),
      }
    }),
  )

  return {
    aggregations: [...totals.entries, ...hours],
    entries: walks.flatMap((walk) => walk.entries),
    isTruncated: [totals, todayHours, ...walks].some((walk) => walk?.isTruncated),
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
