import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useChartTheme } from '@/hooks/useChartTheme'
import { SERIES_KEYS } from '../constants'
import { ACR_LINE, SUCCESS_LINE } from '../MetricsChart.style'
import { acrColorAt, getSeriesColors } from '../utils'
import type { AuthMetricsView, ChartSeries } from '../types'
import MetricsChart from './MetricsChart'

type AuthActivityChartsProps = Pick<
  AuthMetricsView,
  'authRows' | 'acrRows' | 'acrSeries' | 'failedCharts'
>

export const AuthActivityCharts = memo<AuthActivityChartsProps>(
  ({ authRows, acrRows, acrSeries, failedCharts }) => {
    const { t } = useTranslation()
    const { themeColors } = useChartTheme()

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
          ...ACR_LINE,
        })),
      [acrSeries, themeColors],
    )

    return (
      <>
        <MetricsChart
          title={t('titles.auth_activity')}
          subtitle={t('fields.auth_activity_subtitle')}
          rows={authRows}
          series={authSeries}
          isFailed={failedCharts.auth}
        />
        <MetricsChart
          title={t('titles.auth_by_acr')}
          subtitle={t('fields.auth_by_acr_subtitle')}
          rows={acrRows}
          series={acrChartSeries}
          isFailed={failedCharts.acr}
        />
      </>
    )
  },
)

AuthActivityCharts.displayName = 'AuthActivityCharts'
