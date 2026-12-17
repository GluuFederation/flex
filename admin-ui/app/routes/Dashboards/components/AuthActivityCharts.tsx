import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import GluuLoadError from 'Routes/Apps/Gluu/GluuLoadError'
import { useChartTheme } from '@/hooks/useChartTheme'
import {
  METRIC_TYPES,
  MetricsChart,
  SERIES_KEYS,
  SUCCESS_LINE,
  acrColorAt,
  getSeriesColors,
  rangeForWindow,
  toMetricRange,
  useAuthMetricsCharts,
} from '@/components/GluuAuthMetrics'
import type { ChartSeries } from '@/components/GluuAuthMetrics'

type AuthActivityChartsProps = {
  classes: Record<string, string>
}

const RANGE_DAYS = 30
const DASHBOARD_METRICS = [METRIC_TYPES.AUTH_SUCCESS, METRIC_TYPES.AUTH_FAILURE] as const

export const AuthActivityCharts = memo<AuthActivityChartsProps>(({ classes }) => {
  const { t } = useTranslation()
  const { themeColors } = useChartTheme()
  const range = useMemo(() => toMetricRange(rangeForWindow('day', RANGE_DAYS)), [])
  const { authRows, acrRows, acrSeries, failedCharts, isBusy, isError, isPartial, refetch } =
    useAuthMetricsCharts({ range, metricTypes: DASHBOARD_METRICS })

  const palette = useMemo(() => getSeriesColors(themeColors), [themeColors])

  const authSeries = useMemo<ChartSeries[]>(
    () => [
      {
        key: SERIES_KEYS.SUCCESS,
        label: t('fields.auth_success'),
        color: palette.success,
        ...SUCCESS_LINE,
      },
      { key: SERIES_KEYS.FAILURE, label: t('fields.auth_failure'), color: palette.failure },
    ],
    [t, palette],
  )

  const acrChartSeries = useMemo<ChartSeries[]>(
    () =>
      acrSeries.map(({ key, label }, index) => ({
        key,
        label: label ?? key,
        color: acrColorAt(themeColors, index),
      })),
    [acrSeries, themeColors],
  )

  return (
    <div className={classes.authActivitySection}>
      {isError || isPartial ? (
        <GluuLoadError
          message={t(isError ? 'fields.auth_metrics_unavailable' : 'fields.auth_metrics_partial')}
          onRetry={refetch}
        />
      ) : null}

      {isError ? null : (
        <div className={classes.authActivityRow}>
          <div className={classes.authActivityCol}>
            <MetricsChart
              title={t('titles.auth_activity')}
              subtitle={t('fields.auth_activity_subtitle')}
              rows={authRows}
              series={authSeries}
              isLoading={isBusy}
              isFailed={failedCharts.auth}
            />
          </div>
          <div className={classes.authActivityCol}>
            <MetricsChart
              title={t('titles.auth_by_acr')}
              subtitle={t('fields.auth_by_acr_subtitle')}
              rows={acrRows}
              series={acrChartSeries}
              isStacked
              isLoading={isBusy}
              isFailed={failedCharts.acr}
            />
          </div>
        </div>
      )}
    </div>
  )
})

AuthActivityCharts.displayName = 'AuthActivityCharts'
