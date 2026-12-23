import React, { useMemo } from 'react'
import useMediaQuery from '@mui/material/useMediaQuery'
import { Card, CardBody } from 'Components'
import { OPACITY, MOBILE_MEDIA_QUERY } from '@/constants'
import {
  XAxis,
  YAxis,
  Tooltip,
  AreaChart,
  Area,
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
  ChartLegend,
  RECHARTS_INITIAL_DIMENSION,
  TIME_CHART_LAYOUTS,
  TooltipDesign,
  labelAxisLayout,
} from '@/components/GluuChart'
import { getChartColors, CHART_MARGIN, COUNT_AXIS, MOBILE_CHART_MARGIN } from '../constants'
import { formatMonth, formatNumber } from '@/utils/mau'

const TokenTrendChart: React.FC<MauChartProps> = ({ data }) => {
  const { t, i18n } = useTranslation()
  const { state } = useTheme()
  const themeColors = getThemeColor(state.theme)
  const isDark = state.theme === THEME_DARK
  const { classes } = useMauStyles({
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
    monthLabel: formatMonth(entry.month, i18n.language),
    clientCredentials: entry.client_credentials_access_token_count,
    authzCodeAccess: entry.authz_code_access_token_count,
    authzCodeId: entry.authz_code_idtoken_count,
  }))

  const series = useMemo(
    () => [
      {
        key: 'clientCredentials',
        label: t('fields.cc_tokens'),
        color: chartColors.trendClientCredentials,
      },
      {
        key: 'authzCodeAccess',
        label: t('dashboard.authorization_code_access_token'),
        color: chartColors.trendAuthCodeAccess,
      },
      {
        key: 'authzCodeId',
        label: t('dashboard.authorization_code_id_token'),
        color: chartColors.trendAuthCodeId,
      },
    ],
    [t, chartColors],
  )
  const legendItems = useMemo(
    () =>
      series.map(({ key, label, color }) => ({ key, label, color, labelColor: color })).reverse(),
    [series],
  )

  const axisLayout = isMobile ? TIME_CHART_LAYOUTS.MOBILE : TIME_CHART_LAYOUTS.DESKTOP
  const monthAxis = labelAxisLayout(
    chartData.map(({ monthLabel }) => monthLabel),
    axisLayout,
  )

  return (
    <Card className={classes.trendCard}>
      <CardBody className={classes.tokenCardBody}>
        <GluuText variant="div" className={classes.trendTitle}>
          {t('titles.token_trends')}
        </GluuText>
        {data.length ? (
          <>
            <div className={classes.tokenChartArea}>
              <ResponsiveContainer
                className={classes.tokenChart}
                width="100%"
                height="100%"
                initialDimension={RECHARTS_INITIAL_DIMENSION}
              >
                <AreaChart data={chartData} margin={isMobile ? MOBILE_CHART_MARGIN : CHART_MARGIN}>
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
                      />
                    )}
                  />
                  {series.map(({ key, label, color }) => (
                    <Area
                      key={key}
                      type="monotone"
                      dataKey={key}
                      name={label}
                      stackId="1"
                      stroke={color}
                      fill={color}
                      fillOpacity={OPACITY.PLACEHOLDER}
                    />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className={classes.tokenLegend}>
              <ChartLegend items={legendItems} />
            </div>
          </>
        ) : (
          <div className={classes.distributionEmptyState}>
            <GluuText variant="span" secondary>
              {t('messages.no_mau_data')}
            </GluuText>
          </div>
        )}
      </CardBody>
    </Card>
  )
}

export default React.memo(TokenTrendChart)
