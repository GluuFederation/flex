import { useMemo, useState } from 'react'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTranslation } from 'react-i18next'
import { MEDIA_QUERY_OPTIONS, MOBILE_MEDIA_QUERY } from '@/constants'
import { METRIC_TYPES, SERIES_KEYS } from '../constants'
import {
  aggregationTypeForRange,
  buildChartRows,
  drawnEndMs,
  groupBySubType,
  plainPoints,
  sumCounts,
  timeChartLayout,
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

const AUTH_METRICS = [
  { key: SERIES_KEYS.SUCCESS, metricType: METRIC_TYPES.AUTH_SUCCESS },
  { key: SERIES_KEYS.FAILURE, metricType: METRIC_TYPES.AUTH_FAILURE },
]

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
  failedCharts: { auth: false, acr: false, tokens: false },
}

const loadedSeries = (
  metrics: readonly { key: string; metricType: string }[],
  points: LoadedMetrics['points'],
): NamedSeries[] =>
  metrics.flatMap(({ key, metricType }) => {
    const loaded = points[metricType]
    return loaded ? [{ key, points: plainPoints(loaded) }] : []
  })

const totalOf = (series: readonly NamedSeries[], key: string): number | null => {
  const found = series.find((candidate) => candidate.key === key)
  return found ? sumCounts(found.points) : null
}

const buildView = (
  range: MetricRange,
  { points, loadedAt }: LoadedMetrics,
  language?: string,
): AuthMetricsView => {
  const aggregationType = aggregationTypeForRange(range.startDate, range.endDate)
  const anchorMs = range.startDate.getTime()
  const endMs = drawnEndMs(range.endDate, loadedAt)
  const toRows = (series: NamedSeries[]) =>
    buildChartRows(series, aggregationType, anchorMs, endMs, language)

  const authSeries = loadedSeries(AUTH_METRICS, points)
  const success = totalOf(authSeries, SERIES_KEYS.SUCCESS)
  const failure = totalOf(authSeries, SERIES_KEYS.FAILURE)
  const attempts = success === null || failure === null ? null : success + failure

  const acrPoints = points[METRIC_TYPES.AUTH_SUCCESS]
  const acrSeries = groupBySubType(acrPoints ?? [])
    .filter((series) => sumCounts(series.points) > 0)
    .map((series) => ({
      ...series,
      key: `${ACR_KEY_PREFIX}${series.key}`,
      label: series.key,
    }))

  const tokenSeries = loadedSeries(TOKEN_METRICS, points)

  return {
    authRows: toRows(authSeries),
    acrRows: toRows(acrSeries),
    acrSeries,
    tokenRows: toRows(tokenSeries),
    failedCharts: {
      auth: authSeries.length === 0,
      acr: !acrPoints,
      tokens: tokenSeries.length === 0,
    },
    totals: {
      success,
      failure,
      attempts,
      successRate: success !== null && attempts ? (success / attempts) * 100 : null,
      acrCount: acrPoints ? acrSeries.length : null,
    },
  }
}

const useLastLoaded = <T>(current: T | null): T | null => {
  const [last, setLast] = useState(current)
  if (current && current !== last) setLast(current)
  return current ?? last
}

const useAuthMetricsCharts = ({ range }: { range: MetricRange }) => {
  const { i18n } = useTranslation()
  const language = i18n.resolvedLanguage
  const { isBusy, loaded, refetch } = useMetricSeries(range)

  const shown = useLastLoaded(
    useMemo(
      () => (loaded ? { ...loaded, view: buildView(range, loaded, language) } : null),
      [range, loaded, language],
    ),
  )

  return {
    ...(shown?.view ?? EMPTY_VIEW),
    isBusy,
    refetch,
    isError: shown?.isError ?? false,
    isPartial: shown?.isPartial ?? false,
    isTruncated: shown?.isTruncated ?? false,
  }
}

const useTimeChartLayout = (rows: readonly MetricChartRow[], topCount: number): TimeChartLayout => {
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY, MEDIA_QUERY_OPTIONS)

  return useMemo(() => timeChartLayout(rows, isMobile, topCount), [rows, isMobile, topCount])
}

export { useAuthMetricsCharts, useTimeChartLayout }
