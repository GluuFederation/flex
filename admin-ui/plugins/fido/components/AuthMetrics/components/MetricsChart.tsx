import React, { useMemo } from 'react'
import {
  Area,
  AreaChart,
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
  ChartCard,
  ChartLegend,
  RECHARTS_INITIAL_DIMENSION,
  buildCountAxis,
  getFullscreenCanvasStyle,
  useChartShellStyles,
} from 'Plugins/fido/shared/charts'
import { useTimeChartLayout } from '../hooks'
import { AXIS_KEYS } from '../constants'
import { AREA_FILL_OPACITY, DOT_RADIUS, useAuthMetricsStyles } from '../AuthMetricsPage.style'
import type { MetricsChartProps } from '../types'

const MetricsChart: React.FC<MetricsChartProps> = ({
  title,
  subtitle,
  rows,
  series: allSeries,
  isStacked = false,
  isFailed = false,
}) => {
  const { t } = useTranslation()
  const { themeColors, isDark, gridProps, axisTick, renderTooltip } = useChartTheme()
  const { classes } = useChartShellStyles({ isDark, themeColors })
  const { classes: pageClasses } = useAuthMetricsStyles({ isDark, themeColors })

  const series = useMemo(
    () => (rows.length ? allSeries.filter(({ key }) => key in rows[0]) : allSeries),
    [rows, allSeries],
  )

  const countAxis = useMemo(
    () =>
      buildCountAxis(
        rows.reduce((max, row) => {
          const counts = series.map(({ key }) => Number(row[key] ?? 0))
          const top = isStacked
            ? counts.reduce((total, count) => total + count, 0)
            : Math.max(0, ...counts)
          return Math.max(max, top)
        }, 0),
      ),
    [rows, series, isStacked],
  )

  const layout = useTimeChartLayout(rows, countAxis.domain[1])
  const tick = useMemo(
    () => ({ ...axisTick, fontSize: layout.fontSize }),
    [axisTick, layout.fontSize],
  )
  const countTick = useMemo(() => <AxisStartTick {...tick} />, [tick])

  const legendItems = useMemo(
    () => series.map(({ key, label, color }) => ({ key, label, color, labelColor: color })),
    [series],
  )

  const isEmpty = rows.length === 0 || series.length === 0
  const Chart = isStacked ? AreaChart : LineChart

  return (
    <ChartCard
      title={title}
      caption={subtitle}
      cardClassName="h-100"
      bodyClassName={classes.chartCardBody}
      zoomable
      isEmpty={isEmpty}
    >
      {(isFullscreen, zoom) => (
        <>
          <div className={classes.chartBody}>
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
                  <Chart data={rows} margin={layout.margin}>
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
                        content={(props) =>
                          renderTooltip(props, undefined, String(props.label ?? ''))
                        }
                      />
                    )}
                    {series.map(
                      ({ key, label, color, strokeWidth = 1, dotRadius = DOT_RADIUS }) => {
                        const dot = layout.hasDots && {
                          r: dotRadius * layout.dotScale,
                          strokeWidth: 1,
                        }
                        return isStacked ? (
                          <Area
                            key={key}
                            type="monotone"
                            dataKey={key}
                            name={label}
                            stackId="stack"
                            stroke={color}
                            strokeWidth={strokeWidth}
                            fill={color}
                            fillOpacity={AREA_FILL_OPACITY}
                            dot={dot}
                            isAnimationActive={false}
                          />
                        ) : (
                          <Line
                            key={key}
                            type="monotone"
                            dataKey={key}
                            name={label}
                            stroke={color}
                            strokeWidth={strokeWidth}
                            dot={dot}
                            isAnimationActive={false}
                          />
                        )
                      },
                    )}
                  </Chart>
                </ResponsiveContainer>
              </div>
            </div>
            {isEmpty ? (
              <div className={classes.emptyState}>
                {t(isFailed ? 'messages.load_failed_title' : 'fields.no_data')}
              </div>
            ) : null}
          </div>
          {legendItems.length ? <ChartLegend items={legendItems} /> : null}
        </>
      )}
    </ChartCard>
  )
}

export default React.memo(MetricsChart)
