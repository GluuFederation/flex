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
import { FAILURE_LINE, SUCCESS_LINE, useAuthMetricsStyles } from '../AuthMetricsPage.style'
import type { MetricChartRow } from '../types'

type AuthActivityChartProps = {
  rows: MetricChartRow[]
}

const AuthActivityChart: React.FC<AuthActivityChartProps> = ({ rows }) => {
  const { t } = useTranslation()
  const { themeColors, isDark, gridProps, axisTick, renderTooltip } = useChartTheme()
  const { classes } = useSecurityStyles({ isDark, themeColors })
  const { classes: pageClasses } = useAuthMetricsStyles({ isDark, themeColors })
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

  const layout = useTimeChartLayout(rows, countAxis.domain[1])
  const tick = useMemo(
    () => ({ ...axisTick, fontSize: layout.fontSize }),
    [axisTick, layout.fontSize],
  )
  const countTick = useMemo(() => <AxisStartTick {...tick} />, [tick])

  const isEmpty = rows.length === 0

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
                <Line
                  type="monotone"
                  dataKey={SERIES_KEYS.SUCCESS}
                  name={t('fields.auth_success')}
                  stroke={palette.success}
                  strokeWidth={SUCCESS_LINE.strokeWidth}
                  dot={
                    layout.hasDots && {
                      r: SUCCESS_LINE.dotRadius * layout.dotScale,
                      strokeWidth: 1,
                    }
                  }
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey={SERIES_KEYS.FAILURE}
                  name={t('fields.auth_failure')}
                  stroke={palette.failure}
                  strokeWidth={FAILURE_LINE.strokeWidth}
                  dot={layout.hasDots && { r: FAILURE_LINE.dotRadius * layout.dotScale }}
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
