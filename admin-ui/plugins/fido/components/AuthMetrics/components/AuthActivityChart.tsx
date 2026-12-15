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
import { RECHARTS_INITIAL_DIMENSION, getFullscreenCanvasStyle } from 'Plugins/fido/shared/charts'
import { buildCountAxis } from '../../SecurityMonitor/utils'
import SecurityChartCard from '../../SecurityMonitor/components/SecurityChartCard'
import { SERIES_KEYS } from '../hooks'
import { AXIS_KEYS, FAILURE_LINE, SPARSE_SERIES_MAX_POINTS, SUCCESS_LINE } from '../constants'
import { getSeriesColors, timeAxisProps } from '../utils'
import { useSecurityStyles } from '../../SecurityMonitor/SecurityMonitorPage.style'
import type { MetricChartRow } from '../types'

type AuthActivityChartProps = {
  rows: MetricChartRow[]
}

const AuthActivityChart: React.FC<AuthActivityChartProps> = ({ rows }) => {
  const { t } = useTranslation()
  const { themeColors, isDark, gridProps, axisTick, renderTooltip } = useChartTheme()
  const { classes } = useSecurityStyles({ isDark, themeColors })
  const palette = useMemo(() => getSeriesColors(themeColors), [themeColors])

  const legend = useMemo(
    () => [
      { label: t('fields.auth_success'), color: palette.success },
      { label: t('fields.auth_failure'), color: palette.failure },
    ],
    [t, palette],
  )

  const countAxis = useMemo(
    () =>
      buildCountAxis(
        rows.reduce(
          (max, row) =>
            Math.max(max, Number(row[SERIES_KEYS.SUCCESS]), Number(row[SERIES_KEYS.FAILURE])),
          0,
        ),
      ),
    [rows],
  )

  const isEmpty = rows.length === 0

  const hasDots = rows.length <= SPARSE_SERIES_MAX_POINTS

  return (
    <SecurityChartCard
      title={t('titles.auth_activity')}
      subtitle={t('fields.auth_activity_subtitle')}
      legend={legend}
      isEmpty={isEmpty}
      emptyLabel={t('fields.no_data')}
    >
      {(isFullscreen, zoom) => (
        <div
          className={isFullscreen ? classes.chartFullscreenFrame : undefined}
          data-chart-frame={isFullscreen ? true : undefined}
        >
          <div className={classes.chartCanvas} style={getFullscreenCanvasStyle(isFullscreen, zoom)}>
            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={RECHARTS_INITIAL_DIMENSION}
            >
              <LineChart data={rows} margin={{ top: 12, right: 16, bottom: 8, left: 0 }}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey={AXIS_KEYS.LABEL} tick={axisTick} {...timeAxisProps(rows.length)} />
                <YAxis
                  tick={axisTick}
                  allowDecimals={false}
                  domain={countAxis.domain}
                  ticks={countAxis.ticks}
                />
                {isEmpty ? null : (
                  <Tooltip
                    content={(props) => renderTooltip(props, undefined, String(props.label ?? ''))}
                  />
                )}
                <Line
                  type="monotone"
                  dataKey={SERIES_KEYS.SUCCESS}
                  name={t('fields.auth_success')}
                  stroke={palette.success}
                  strokeWidth={SUCCESS_LINE.strokeWidth}
                  dot={hasDots && { r: SUCCESS_LINE.dotRadius, strokeWidth: 1 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey={SERIES_KEYS.FAILURE}
                  name={t('fields.auth_failure')}
                  stroke={palette.failure}
                  strokeWidth={FAILURE_LINE.strokeWidth}
                  dot={hasDots && { r: FAILURE_LINE.dotRadius }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </SecurityChartCard>
  )
}

export default React.memo(AuthActivityChart)
