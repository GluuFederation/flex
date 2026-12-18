import { useMemo, memo } from 'react'
import { useTranslation } from 'react-i18next'
import { GlobalStyles } from '@mui/material'
import useMediaQuery from '@mui/material/useMediaQuery'
import { MOBILE_MEDIA_QUERY } from '@/constants'
import {
  createDate,
  formatDate,
  addDate,
  isAfterDate,
  isSameOrBeforeDate,
  DATE_FORMATS,
} from '@/utils/dayjsUtils'
import {
  XAxis,
  YAxis,
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import customColors from '@/customColors'
import { fontFamily, fontSizes } from '@/styles/fonts'
import {
  AxisStartTick,
  TIME_CHART_LAYOUTS,
  TooltipDesign,
  labelAxisLayout,
} from '@/components/GluuChart'
import {
  chartGlobalStyles,
  CHART_CONSTANTS,
  RECHARTS_INITIAL_DIMENSION,
  Y_AXIS_LABEL_STYLE,
  getXAxisLabelStyle,
} from './DashboardChart.style'
import type { DashboardChartProps, MauStatEntry } from '../types'
import { CHART_LEGEND_CONFIG } from '../constants'

const NICE_FACTORS = [1, 2, 5, 10] as const

const roundUpToNiceNumber = (value: number): number => {
  if (value <= 1) return 1
  const magnitude = 10 ** Math.floor(Math.log10(value))
  return (NICE_FACTORS.find((factor) => factor * magnitude >= value) ?? 10) * magnitude
}

const DashboardChart = memo(
  ({
    statData,
    startMonth,
    endMonth,
    textColor,
    gridColor,
    tooltipBackgroundColor,
    tooltipTextColor,
    isDark = false,
  }: DashboardChartProps) => {
    const { t } = useTranslation()

    const augmentedData = useMemo(() => {
      if (!statData) {
        return []
      }

      const dateStart = createDate(startMonth, DATE_FORMATS.MONTH_KEY)
      const dateEnd = createDate(endMonth, DATE_FORMATS.MONTH_KEY)

      if (isAfterDate(dateStart, dateEnd, 'month')) {
        return []
      }

      let current = dateStart
      const byMonth = new Map<number, MauStatEntry>()
      statData.forEach((entry) => byMonth.set(entry.month, entry))
      const prepareStat: Array<MauStatEntry & { monthLabel: string }> = []

      while (isSameOrBeforeDate(current, dateEnd, 'month')) {
        const monthNum = parseInt(formatDate(current, DATE_FORMATS.MONTH_KEY), 10)
        const available = byMonth.get(monthNum)

        if (available) {
          prepareStat.push({
            ...available,
            monthLabel: formatDate(current, 'YYYY MM'),
          })
        } else {
          prepareStat.push({
            month: monthNum,
            mau: 0,
            client_credentials_access_token_count: 0,
            authz_code_access_token_count: 0,
            authz_code_idtoken_count: 0,
            monthLabel: formatDate(current, 'YYYY MM'),
          })
        }
        current = addDate(current, 1, 'month')
      }

      return prepareStat
    }, [statData, startMonth, endMonth])

    const { maxValue, yAxisTicks } = useMemo(() => {
      const top = augmentedData.reduce((acc, entry) => {
        const total =
          (entry.authz_code_idtoken_count || 0) +
          (entry.authz_code_access_token_count || 0) +
          (entry.client_credentials_access_token_count || 0)
        return Math.max(acc, total)
      }, 0)
      const shownTop = Math.max(top, CHART_CONSTANTS.MIN_MAX)
      const step =
        CHART_CONSTANTS.TICK_INTERVAL *
        roundUpToNiceNumber(
          shownTop / (CHART_CONSTANTS.TICK_INTERVAL * CHART_CONSTANTS.MAX_TICK_INTERVALS),
        )
      const max = Math.ceil(shownTop / step) * step

      return {
        maxValue: max,
        yAxisTicks: Array.from({ length: max / step + 1 }, (_, index) => index * step),
      }
    }, [augmentedData])

    const axisTickStyle = useMemo(
      () => ({
        fill: textColor || customColors.primaryDark,
        fontSize: parseFloat(fontSizes.chartAxis),
        fontFamily,
      }),
      [textColor],
    )

    const countTick = useMemo(() => <AxisStartTick {...axisTickStyle} />, [axisTickStyle])

    const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
    const monthAxis = useMemo(
      () =>
        labelAxisLayout(
          augmentedData.map(({ monthLabel }) => monthLabel),
          {
            ...(isMobile ? TIME_CHART_LAYOUTS.MOBILE : TIME_CHART_LAYOUTS.DESKTOP),
            fontSize: axisTickStyle.fontSize,
            fontFamily,
          },
        ),
      [augmentedData, isMobile, axisTickStyle.fontSize],
    )

    return (
      <>
        <GlobalStyles styles={chartGlobalStyles} />
        <ResponsiveContainer
          debounce={1}
          width="100%"
          height="100%"
          minHeight={200}
          initialDimension={RECHARTS_INITIAL_DIMENSION}
        >
          <AreaChart data={augmentedData} margin={CHART_CONSTANTS.MARGIN}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor || customColors.textMutedDark} />
            <XAxis
              dataKey="monthLabel"
              tick={axisTickStyle}
              style={getXAxisLabelStyle(textColor || customColors.primaryDark)}
              {...monthAxis.xAxis}
            />
            <YAxis
              width={Math.max(CHART_CONSTANTS.Y_AXIS_WIDTH, monthAxis.labelSpan)}
              tick={countTick}
              style={Y_AXIS_LABEL_STYLE}
              domain={[0, maxValue]}
              ticks={yAxisTicks}
              interval={0}
            />
            <Tooltip
              content={
                <TooltipDesign
                  backgroundColor={tooltipBackgroundColor}
                  textColor={tooltipTextColor}
                  isDark={isDark}
                />
              }
            />
            {CHART_LEGEND_CONFIG.map((config) => (
              <Area
                key={config.dataKey}
                type="monotone"
                dataKey={config.dataKey}
                name={t(config.translationKey)}
                stackId="1"
                stroke={config.color}
                fill={config.color}
                fillOpacity={CHART_CONSTANTS.FILL_OPACITY}
                dot={{ fill: config.color, r: CHART_CONSTANTS.DOT_RADIUS }}
                activeDot={{ r: CHART_CONSTANTS.ACTIVE_DOT_RADIUS }}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </>
    )
  },
)

DashboardChart.displayName = 'DashboardChart'

export default DashboardChart
