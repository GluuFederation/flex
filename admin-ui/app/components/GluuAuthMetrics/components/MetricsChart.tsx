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
import type { JsonValue } from '@/routes/Apps/Gluu/types/common'
import {
  AxisStartTick,
  ChartCard,
  ChartLegend,
  RECHARTS_INITIAL_DIMENSION,
  buildCountAxis,
  getFullscreenCanvasStyle,
  useChartShellStyles,
} from '@/components/GluuChart'
import { GluuSpinner } from '@/components/GluuSpinner'
import { useTimeChartLayout } from '../hooks'
import {
  AXIS_KEYS,
  DURATION_AXIS_WIDTH_SPACE,
  DURATION_FORMAT,
  PERCENT_AXIS,
  PERCENT_AXIS_WIDTH_SAMPLE,
  RATE_FORMAT,
} from '../constants'
import {
  AREA_FILL_OPACITY,
  DOT_RADIUS,
  LOADING_SPINNER_SIZE,
  useMetricsChartStyles,
} from '../MetricsChart.style'
import type { MetricsChartProps } from '../types'

const MetricsChart: React.FC<MetricsChartProps> = ({
  title,
  subtitle,
  rows,
  series: allSeries,
  isStacked = false,
  isPercent = false,
  isDuration = false,
  isFailed = false,
  isLoading = false,
}) => {
  const { t, i18n } = useTranslation()
  const percent = useMemo(() => {
    const axis = new Intl.NumberFormat(i18n.resolvedLanguage, { style: 'percent' })
    const value = new Intl.NumberFormat(i18n.resolvedLanguage, RATE_FORMAT)
    return {
      tick: (count: number) => axis.format(count / 100),
      value: (count: JsonValue) => value.format(Number(count) / 100),
    }
  }, [i18n.resolvedLanguage])
  const duration = useMemo(() => {
    const format = new Intl.NumberFormat(i18n.resolvedLanguage, DURATION_FORMAT)
    return {
      tick: (count: number) => format.format(count),
      value: (count: JsonValue) => format.format(Number(count)),
    }
  }, [i18n.resolvedLanguage])
  const unit = isPercent ? percent : isDuration ? duration : undefined
  const { themeColors, isDark, gridProps, axisTick, renderTooltip } = useChartTheme()
  const { classes } = useChartShellStyles({ isDark, themeColors })
  const { classes: chartClasses } = useMetricsChartStyles()

  const series = useMemo(
    () => (rows.length ? allSeries.filter(({ key }) => key in rows[0]) : allSeries),
    [rows, allSeries],
  )

  const countAxis = useMemo(
    () =>
      isPercent
        ? { domain: [...PERCENT_AXIS.domain], ticks: [...PERCENT_AXIS.ticks] }
        : buildCountAxis(
            rows.reduce((max, row) => {
              const counts = series.map(({ key }) => Number(row[key] ?? 0))
              const top = isStacked
                ? counts.reduce((total, count) => total + count, 0)
                : Math.max(0, ...counts)
              return Math.max(max, top)
            }, 0),
          ),
    [rows, series, isStacked, isPercent],
  )

  const layout = useTimeChartLayout(
    rows,
    isPercent
      ? PERCENT_AXIS_WIDTH_SAMPLE
      : countAxis.domain[1] * (isDuration ? DURATION_AXIS_WIDTH_SPACE : 1),
  )
  const tick = useMemo(
    () => ({ ...axisTick, fontSize: layout.fontSize }),
    [axisTick, layout.fontSize],
  )
  const countTick = useMemo(() => <AxisStartTick {...tick} />, [tick])

  const legendItems = useMemo(
    () => series.map(({ key, label, color }) => ({ key, label, color, labelColor: color })),
    [series],
  )

  const isEmpty = rows.every((row) => series.every(({ key }) => row[key] == null))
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
                className={chartClasses.chartCanvas}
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
                      tickFormatter={unit?.tick}
                      allowDecimals={false}
                      domain={countAxis.domain}
                      ticks={countAxis.ticks}
                    />
                    {isEmpty ? null : (
                      <Tooltip
                        content={(props) =>
                          renderTooltip(props, unit?.value, String(props.label ?? ''))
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
                            connectNulls={isPercent || isDuration}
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
                {isLoading ? (
                  <GluuSpinner size={LOADING_SPINNER_SIZE} aria-label={t('messages.loading')} />
                ) : (
                  t(isFailed ? 'messages.load_failed_title' : 'fields.no_data')
                )}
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
