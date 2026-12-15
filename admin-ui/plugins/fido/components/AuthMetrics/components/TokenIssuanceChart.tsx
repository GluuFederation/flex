import React, { useMemo } from 'react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useTranslation } from 'react-i18next'
import { useChartTheme } from '@/hooks/useChartTheme'
import {
  AxisStartTick,
  RECHARTS_INITIAL_DIMENSION,
  getFullscreenCanvasStyle,
} from 'Plugins/fido/shared/charts'
import { buildCountAxis } from '../../SecurityMonitor/utils'
import { SecurityChartCard } from '../../SecurityMonitor/components'
import { SERIES_KEYS, useTimeChartLayout } from '../hooks'
import { AXIS_KEYS } from '../constants'
import { getSeriesColors } from '../utils'
import { useSecurityStyles } from '../../SecurityMonitor/SecurityMonitorPage.style'
import { DOT_RADIUS, useAuthMetricsStyles } from '../AuthMetricsPage.style'
import type { MetricChartRow } from '../types'

type TokenIssuanceChartProps = {
  rows: MetricChartRow[]
}

const TokenIssuanceChart: React.FC<TokenIssuanceChartProps> = ({ rows }) => {
  const { t } = useTranslation()
  const { themeColors, isDark, gridProps, axisTick, renderTooltip } = useChartTheme()
  const { classes } = useSecurityStyles({ isDark, themeColors })
  const { classes: pageClasses } = useAuthMetricsStyles({ isDark, themeColors })
  const palette = useMemo(() => getSeriesColors(themeColors), [themeColors])

  const series = useMemo(
    () => [
      {
        key: SERIES_KEYS.ACCESS_TOKEN,
        label: t('fields.access_tokens'),
        color: palette.accessToken,
      },
      { key: SERIES_KEYS.ID_TOKEN, label: t('fields.id_tokens'), color: palette.idToken },
      {
        key: SERIES_KEYS.REFRESH_TOKEN,
        label: t('fields.refresh_tokens'),
        color: palette.refreshToken,
      },
      {
        key: SERIES_KEYS.AUTHORIZATION_CODE,
        label: t('fields.authorization_codes'),
        color: palette.authorizationCode,
      },
    ],
    [t, palette],
  )

  const countAxis = useMemo(
    () =>
      buildCountAxis(
        rows.reduce(
          (max, row) => Math.max(max, ...series.map((entry) => Number(row[entry.key] ?? 0))),
          0,
        ),
      ),
    [rows, series],
  )

  const layout = useTimeChartLayout(rows, countAxis.domain[1])
  const tick = useMemo(
    () => ({ ...axisTick, fontSize: layout.fontSize }),
    [axisTick, layout.fontSize],
  )
  const countTick = useMemo(() => <AxisStartTick {...tick} />, [tick])

  const isEmpty = rows.length === 0

  const dot = layout.hasDots && { r: DOT_RADIUS * layout.dotScale }

  return (
    <SecurityChartCard
      title={t('titles.token_issuance')}
      subtitle={t('fields.token_issuance_subtitle')}
      legend={series}
      isEmpty={isEmpty}
      emptyLabel={t('fields.no_data')}
    >
      {(isFullscreen, zoom) => (
        <div
          className={isFullscreen ? classes.chartFullscreenFrame : undefined}
          data-chart-frame={isFullscreen ? true : undefined}
        >
          <div
            className={pageClasses.chartCanvas}
            style={getFullscreenCanvasStyle(isFullscreen, zoom)}
          >
            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={RECHARTS_INITIAL_DIMENSION}
            >
              <LineChart data={rows} margin={layout.margin}>
                <CartesianGrid {...gridProps} />
                <XAxis
                  key={layout.fontSize}
                  dataKey={AXIS_KEYS.LABEL}
                  tick={tick}
                  {...layout.xAxis}
                />
                <YAxis
                  width={layout.yAxisWidth}
                  tick={countTick}
                  allowDecimals={false}
                  domain={countAxis.domain}
                  ticks={countAxis.ticks}
                />
                {isEmpty ? null : (
                  <Tooltip
                    content={(props) => renderTooltip(props, undefined, String(props.label ?? ''))}
                  />
                )}
                {series.map((entry) => (
                  <Line
                    key={entry.key}
                    type="monotone"
                    dataKey={entry.key}
                    name={entry.label}
                    stroke={entry.color}
                    dot={dot}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </SecurityChartCard>
  )
}

export default React.memo(TokenIssuanceChart)
