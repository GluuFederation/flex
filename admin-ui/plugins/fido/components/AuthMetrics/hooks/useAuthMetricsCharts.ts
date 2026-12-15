import { useMemo, useState } from 'react'
import useMediaQuery from '@mui/material/useMediaQuery'
import { MEDIA_QUERY_OPTIONS, MOBILE_MEDIA_QUERY } from '@/constants'
import { METRIC_TYPES } from '../constants'
import {
  aggregationTypeForRange,
  buildChartRows,
  drawnEndMs,
  groupBySubType,
  plainPoints,
  sumCounts,
  timeChartLayout,
  toUtcWallClockMs,
} from '../utils'
import { useMetricSeries } from './useMetricSeries'
import type {
  AuthMetricsView,
  LoadedMetrics,
  MetricChartRow,
  MetricRange,
  NamedSeries,
  TimeChartLayout,
} from '../types'

const SERIES_KEYS = {
  SUCCESS: 'success',
  FAILURE: 'failure',
  ACCESS_TOKEN: 'accessToken',
  ID_TOKEN: 'idToken',
  REFRESH_TOKEN: 'refreshToken',
  AUTHORIZATION_CODE: 'authorizationCode',
} as const

const TOKEN_METRICS = [
  { key: SERIES_KEYS.ACCESS_TOKEN, metricType: METRIC_TYPES.ACCESS_TOKEN },
  { key: SERIES_KEYS.ID_TOKEN, metricType: METRIC_TYPES.ID_TOKEN },
  { key: SERIES_KEYS.REFRESH_TOKEN, metricType: METRIC_TYPES.REFRESH_TOKEN },
  { key: SERIES_KEYS.AUTHORIZATION_CODE, metricType: METRIC_TYPES.AUTHORIZATION_CODE },
]

const ACR_KEY_PREFIX = 'acr__'

const EMPTY_VIEW: AuthMetricsView = {
  authRows: [],
  acrRows: [],
  acrSeries: [],
  tokenRows: [],
  totals: { success: 0, failure: 0, attempts: 0, successRate: null, acrCount: 0 },
}

const buildView = (range: MetricRange, points: LoadedMetrics['points']): AuthMetricsView => {
  const aggregationType = aggregationTypeForRange(range.startDate, range.endDate)
  const anchorMs = toUtcWallClockMs(range.startDate)
  const endMs = drawnEndMs(range.endDate)
  const toRows = (series: NamedSeries[]) => buildChartRows(series, aggregationType, anchorMs, endMs)

  const success = plainPoints(points[METRIC_TYPES.AUTH_SUCCESS])
  const failure = plainPoints(points[METRIC_TYPES.AUTH_FAILURE])
  const successCount = sumCounts(success)
  const failureCount = sumCounts(failure)
  const attempts = successCount + failureCount

  const acrSeries = groupBySubType(points[METRIC_TYPES.AUTH_SUCCESS]).map((series) => ({
    ...series,
    key: `${ACR_KEY_PREFIX}${series.key}`,
    label: series.key,
  }))

  return {
    authRows: toRows([
      { key: SERIES_KEYS.SUCCESS, points: success },
      { key: SERIES_KEYS.FAILURE, points: failure },
    ]),
    acrRows: toRows(acrSeries),
    acrSeries,
    tokenRows: toRows(
      TOKEN_METRICS.map(({ key, metricType }) => ({
        key,
        points: plainPoints(points[metricType]),
      })),
    ),
    totals: {
      success: successCount,
      failure: failureCount,
      attempts,
      successRate: attempts > 0 ? (successCount / attempts) * 100 : null,
      acrCount: acrSeries.length,
    },
  }
}

const useLastLoaded = <T>(current: T | null): T | null => {
  const [last, setLast] = useState(current)
  if (current && current !== last) setLast(current)
  return current ?? last
}

export const useAuthMetricsCharts = ({ range }: { range: MetricRange }) => {
  const { isBusy, loaded } = useMetricSeries(range)

  const shown = useLastLoaded(
    useMemo(
      () => (loaded ? { ...loaded, view: buildView(range, loaded.points) } : null),
      [range, loaded],
    ),
  )

  return {
    ...(shown?.view ?? EMPTY_VIEW),
    isBusy,
    isError: shown?.isError ?? false,
    isPartial: shown?.isPartial ?? false,
    isTruncated: shown?.isTruncated ?? false,
  }
}

const useTimeChartLayout = (rows: readonly MetricChartRow[], topCount: number): TimeChartLayout => {
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY, MEDIA_QUERY_OPTIONS)

  return useMemo(() => timeChartLayout(rows, isMobile, topCount), [rows, isMobile, topCount])
}

export { SERIES_KEYS, useTimeChartLayout }
