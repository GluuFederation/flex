import React, { useMemo } from 'react'
import useMediaQuery from '@mui/material/useMediaQuery'
import { MOBILE_MEDIA_QUERY } from '@/constants'
import { Card, CardBody } from 'Components'
import {
  XAxis,
  YAxis,
  Tooltip,
  LineChart,
  Line,
  CartesianGrid,
  ResponsiveContainer,
} from 'recharts'
import type { TooltipContentProps } from 'recharts'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK } from '@/context/theme/constants'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { useMauStyles } from '../MauPage.style'
import type { MauChartProps } from '../types'
import {
  AxisStartTick,
  TIME_CHART_LAYOUTS,
  TooltipDesign,
  labelAxisLayout,
} from '@/components/GluuChart'
import type { JsonValue } from '@/routes/Apps/Gluu/types/common'
import { getChartColors, CHART_MARGIN, COUNT_AXIS, MOBILE_CHART_MARGIN } from '../constants'
import { formatMonth, formatNumber } from '@/utils/mau'

const MauTrendChart: React.FC<MauChartProps> = ({ data }) => {
  const { t, i18n } = useTranslation()
  const { state } = useTheme()
  const themeColors = getThemeColor(state.theme)
  const isDark = state.theme === THEME_DARK
  const { classes, cx } = useMauStyles({
    themeColors: {
      cardBg: themeColors.dashboard.supportCard ?? themeColors.menu.background,
      text: themeColors.fontColor,
    },
    isDark,
  })
  const chartColors = useMemo(() => getChartColors(state.theme), [state.theme])
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
  const countAxis = isMobile ? COUNT_AXIS.MOBILE : COUNT_AXIS.DESKTOP

  const chartData = data.map((entry) => ({
    ...entry,
    monthLabel: formatMonth(entry.month, i18n.language),
  }))

  const axisLayout = isMobile ? TIME_CHART_LAYOUTS.MOBILE : TIME_CHART_LAYOUTS.DESKTOP
  const monthAxis = labelAxisLayout(
    chartData.map(({ monthLabel }) => monthLabel),
    axisLayout,
  )

  return (
    <Card className={cx(classes.trendCard, classes.trendCardWithSpacing)}>
      <CardBody>
        <GluuText variant="div" className={classes.trendTitle}>
          {t('titles.mau_trend')}
        </GluuText>
        {data.length ? (
          <ResponsiveContainer width="100%" height={300} minHeight={300}>
            <LineChart data={chartData} margin={isMobile ? MOBILE_CHART_MARGIN : CHART_MARGIN}>
              <CartesianGrid strokeDasharray="3 3" stroke={themeColors.borderColor} />
              <XAxis
                dataKey="monthLabel"
                tick={{ fill: themeColors.fontColor, fontSize: axisLayout.fontSize }}
                {...monthAxis.xAxis}
              />
              <YAxis
                width={Math.max(countAxis.width, monthAxis.labelSpan)}
                tick={
                  <AxisStartTick
                    fill={themeColors.fontColor}
                    fontSize={countAxis.fontSize}
                    inset={countAxis.inset}
                  />
                }
                tickFormatter={formatNumber}
              />
              <Tooltip
                content={(props: TooltipContentProps) => (
                  <TooltipDesign
                    payload={props.payload}
                    active={props.active}
                    backgroundColor={
                      themeColors.dashboard.supportCard ?? themeColors.menu.background
                    }
                    textColor={themeColors.fontColor}
                    isDark={isDark}
                    formatter={(value: JsonValue) =>
                      formatNumber(typeof value === 'number' && !Number.isNaN(value) ? value : 0)
                    }
                  />
                )}
              />
              <Line
                type="monotone"
                dataKey="mau"
                stroke={chartColors.mau}
                strokeWidth={2}
                dot={{ fill: chartColors.mau, strokeWidth: 2 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className={classes.trendEmptyState}>
            <GluuText variant="span" secondary>
              {t('messages.no_mau_data')}
            </GluuText>
          </div>
        )}
      </CardBody>
    </Card>
  )
}

export default React.memo(MauTrendChart)
