import React, { useCallback, useMemo } from 'react'
import { Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import type { PieLabelRenderProps } from 'recharts'
import { useTranslation } from 'react-i18next'
import { useChartTheme } from '@/hooks/useChartTheme'
import {
  ChartCard,
  ChartLegend,
  RECHARTS_INITIAL_DIMENSION,
  getFullscreenCanvasStyle,
  useChartShellStyles,
} from 'Plugins/fido/shared/charts'
import { RADIAN, RATE_FORMAT } from '../constants'
import { DONUT, useAuthMetricsStyles } from '../AuthMetricsPage.style'
import type { AcrShareChartProps } from '../types'

const AcrShareChart: React.FC<AcrShareChartProps> = ({
  title,
  subtitle,
  slices,
  isFailed = false,
}) => {
  const { t, i18n } = useTranslation()
  const { themeColors, isDark, renderTooltip } = useChartTheme()
  const { classes } = useChartShellStyles({ isDark, themeColors })
  const { classes: pageClasses } = useAuthMetricsStyles({ isDark, themeColors })

  const { data, legendItems } = useMemo(() => {
    const { format } = new Intl.NumberFormat(i18n.resolvedLanguage)
    const { format: formatShare } = new Intl.NumberFormat(i18n.resolvedLanguage, RATE_FORMAT)
    const sum = slices.reduce((count, { value }) => count + value, 0)

    return {
      data: slices.map(({ label, value, color }) => ({ name: label, value, fill: color })),
      legendItems: slices.map(({ key, label, value, color }) => ({
        key,
        color,
        labelColor: color,
        label: `${label}: ${format(value)} (${formatShare(value / sum)})`,
      })),
    }
  }, [slices, i18n.resolvedLanguage])

  const renderShare = useCallback(
    ({
      cx = 0,
      cy = 0,
      midAngle = 0,
      innerRadius = 0,
      outerRadius = 0,
      percent = 0,
    }: PieLabelRenderProps) => {
      const radius = (Number(innerRadius) + Number(outerRadius)) / 2
      return (
        <text
          x={Number(cx) + radius * Math.cos(-midAngle * RADIAN)}
          y={Number(cy) + radius * Math.sin(-midAngle * RADIAN)}
          textAnchor="middle"
          dominantBaseline="central"
          className={pageClasses.donutShare}
        >
          {new Intl.NumberFormat(i18n.resolvedLanguage, {
            style: 'percent',
            maximumFractionDigits: 0,
          }).format(percent)}
        </text>
      )
    },
    [i18n.resolvedLanguage, pageClasses],
  )

  const isEmpty = slices.length === 0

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
                {isEmpty ? null : (
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                    initialDimension={RECHARTS_INITIAL_DIMENSION}
                  >
                    <PieChart>
                      <Pie
                        data={data}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={DONUT.INNER_RADIUS}
                        outerRadius={DONUT.OUTER_RADIUS}
                        paddingAngle={DONUT.PADDING_ANGLE}
                        stroke="none"
                        label={renderShare}
                        labelLine={false}
                        isAnimationActive={false}
                      />
                      <Tooltip content={(props) => renderTooltip(props)} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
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

export default React.memo(AcrShareChart)
