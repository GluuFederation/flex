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
  isSameRange,
  plainPoints,
  sumCounts,
  timeChartLayout,
  toDurationRows,
  toSuccessRateRows,
} from '../utils'
import { useMetricSeries } from './useMetricSeries'
import type {
  AuthMetricsChartsOptions,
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

const REGISTRATION_METRICS = [
  { key: SERIES_KEYS.REGISTRATIONS, metricType: METRIC_TYPES.CLIENT_REGISTRATION },
]

const ACR_KEY_PREFIX = 'acr__'

const EMPTY_VIEW: AuthMetricsView = {
  authRows: [],
  acrRows: [],
  acrSeries: [],
  successRateRows: [],
  tokenRows: [],
  registrationRows: [],
  durationRows: [],
  totals: { success: 0, failure: 0, attempts: 0, successRate: null, acrCount: 0 },
  failedCharts: {
    auth: false,
    rate: false,
    acr: false,
    tokens: false,
    registrations: false,
    timing: false,
  },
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
  const registrationSeries = loadedSeries(REGISTRATION_METRICS, points)
  const timePoints = points[METRIC_TYPES.AUTH_TIME]
  const authRows = toRows(authSeries)

  return {
    authRows,
    successRateRows: toSuccessRateRows(authRows),
    acrRows: toRows(acrSeries),
    acrSeries,
    tokenRows: toRows(tokenSeries),
    registrationRows: toRows(registrationSeries),
    durationRows: toDurationRows(timePoints ?? [], toRows),
    failedCharts: {
      auth: authSeries.length === 0,
      rate: authSeries.length < AUTH_METRICS.length,
      acr: !acrPoints,
      tokens: tokenSeries.length === 0,
      registrations: registrationSeries.length === 0,
      timing: !timePoints,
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

const losesShownMetric = (shown: LoadedMetrics, next: LoadedMetrics): boolean =>
  Object.keys(shown.points).some((metricType) => !next.points[metricType])

const useAuthMetricsCharts = ({
  range,
  metricTypes,
  enabled,
  staleTime,
}: AuthMetricsChartsOptions) => {
  const { i18n } = useTranslation()
  const language = i18n.resolvedLanguage
  const { isBusy, loaded, refetch } = useMetricSeries(range, { metricTypes, enabled, staleTime })

  const [last, setLast] = useState({ range, loaded })
  const keepsLast =
    loaded !== null &&
    last.loaded !== null &&
    isSameRange(last.range, range) &&
    losesShownMetric(last.loaded, loaded)

  if (loaded && loaded !== last.loaded && !keepsLast) setLast({ range, loaded })

  const shown = loaded && !keepsLast ? { range, loaded } : last
  const view = useMemo(
    () => (shown.loaded ? buildView(shown.range, shown.loaded, language) : EMPTY_VIEW),
    [shown.range, shown.loaded, language],
  )

  return {
    ...view,
    isBusy,
    isLoading: isBusy && !shown.loaded,
    refetch,
    isError: !keepsLast && (shown.loaded?.isError ?? false),
    isPartial: keepsLast || (shown.loaded?.isPartial ?? false),
    isTruncated: shown.loaded?.isTruncated ?? false,
  }
}

const useTimeChartLayout = (rows: readonly MetricChartRow[], topCount: number): TimeChartLayout => {
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY, MEDIA_QUERY_OPTIONS)

  return useMemo(() => timeChartLayout(rows, isMobile, topCount), [rows, isMobile, topCount])
}

export { useAuthMetricsCharts, useTimeChartLayout }
