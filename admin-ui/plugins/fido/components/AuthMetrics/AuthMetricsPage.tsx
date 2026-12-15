import React, { useCallback, useMemo, useState } from 'react'
import { GluuPageContent } from 'Components'
import { useTranslation } from 'react-i18next'
import SetTitle from 'Utils/SetTitle'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import type { Dayjs } from '@/utils/dayjsUtils'
import { DateRangeSelector } from 'Plugins/admin/components/MAU/components'
import { useSecurityTheme } from '../SecurityMonitor/hooks'
import { SERIES_KEYS, useAuthMetricsCharts } from './hooks'
import { acrColorAt, getSeriesColors, rangeForWindow, wholeDayRange } from './utils'
import { AuthMetricsKpiStrip, MetricsChart, TimeWindowMenu } from './components'
import { DATE_PRESETS, DEFAULT_SELECTED_RANGE_DAYS, TIME_WINDOW_LABEL_KEYS } from './constants'
import { SUCCESS_LINE, useAuthMetricsStyles } from './AuthMetricsPage.style'
import type { ChartSeries, MetricRange, PickedRange } from './types'

const AUTH_METRICS_RESOURCE_ID = ADMIN_UI_RESOURCES.FIDO

const toMetricRange = ({ startDate, endDate }: PickedRange): MetricRange => ({
  startDate: startDate.toDate(),
  endDate: endDate.toDate(),
})

const AuthMetricsPage: React.FC = () => {
  const { t } = useTranslation()
  SetTitle(t('titles.auth_metrics'))

  const { themeColors, isDark } = useSecurityTheme()
  const { classes } = useAuthMetricsStyles({ isDark, themeColors })
  const { canRead: canView } = usePermission(AUTH_METRICS_RESOURCE_ID)

  const [pickedRange, setPickedRange] = useState<PickedRange>(() =>
    rangeForWindow('day', DEFAULT_SELECTED_RANGE_DAYS),
  )
  const [selectedPreset, setSelectedPreset] = useState<number | null>(DEFAULT_SELECTED_RANGE_DAYS)
  const [selectedWindow, setSelectedWindow] = useState(DEFAULT_SELECTED_RANGE_DAYS)
  const [isWindowMenuOpen, setIsWindowMenuOpen] = useState(false)

  const [appliedRange, setAppliedRange] = useState<MetricRange>(() => toMetricRange(pickedRange))

  const preset = DATE_PRESETS.find(({ value }) => value === selectedPreset)

  const handleStartDateChange = useCallback((date: Dayjs | null) => {
    if (!date) return
    setPickedRange(({ endDate }) => wholeDayRange(date, endDate))
    setSelectedPreset(null)
  }, [])

  const handleEndDateChange = useCallback((date: Dayjs | null) => {
    if (!date) return
    setPickedRange(({ startDate }) => wholeDayRange(startDate, date))
    setSelectedPreset(null)
  }, [])

  const handlePresetSelect = useCallback((value: number) => {
    const next = DATE_PRESETS.find((candidate) => candidate.value === value)
    if (!next) return
    const fullWindow = Math.max(...next.windows)
    setSelectedPreset(value)
    setSelectedWindow(fullWindow)
    setPickedRange(rangeForWindow(next.unit, fullWindow))
    setIsWindowMenuOpen(true)
  }, [])

  const handleWindowSelect = useCallback(
    (amount: number) => {
      if (!preset) return
      setSelectedWindow(amount)
      setPickedRange(rangeForWindow(preset.unit, amount))
    },
    [preset],
  )

  const handleApply = useCallback(() => {
    const range = preset ? rangeForWindow(preset.unit, selectedWindow) : pickedRange
    setPickedRange(range)
    setAppliedRange(toMetricRange(range))
  }, [preset, selectedWindow, pickedRange])

  const {
    authRows,
    acrRows,
    acrSeries,
    tokenRows,
    totals,
    isBusy,
    isError,
    isPartial,
    isTruncated,
  } = useAuthMetricsCharts({ range: appliedRange })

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
      })),
    [acrSeries, themeColors],
  )

  const tokenSeries = useMemo<ChartSeries[]>(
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

  const windowMenuAria = t('fields.select_time_window')

  const windowOptions = useMemo(
    () =>
      preset
        ? preset.windows.map((amount) => ({
            value: amount,
            label: t(TIME_WINDOW_LABEL_KEYS[preset.unit], { amount }),
          }))
        : [],
    [preset, t],
  )

  const closeWindowMenu = useCallback(() => setIsWindowMenuOpen(false), [])

  return (
    <GluuLoader blocking={isBusy}>
      <GluuViewWrapper canShow={canView}>
        <GluuPageContent>
          <GluuText variant="h1" className={classes.mobilePageTitle}>
            {t('titles.auth_metrics')}
          </GluuText>
          <div className={classes.filterRow}>
            <DateRangeSelector
              headingKey="titles.auth_token_activity"
              presets={DATE_PRESETS}
              startDate={pickedRange.startDate}
              endDate={pickedRange.endDate}
              selectedPreset={selectedPreset}
              onStartDateChange={handleStartDateChange}
              onEndDateChange={handleEndDateChange}
              onPresetSelect={handlePresetSelect}
              onApply={handleApply}
              isLoading={isBusy}
              presetMenuAnchor={isWindowMenuOpen ? selectedPreset : null}
              presetMenu={
                <TimeWindowMenu
                  options={windowOptions}
                  value={selectedWindow}
                  onSelect={handleWindowSelect}
                  onDismiss={closeWindowMenu}
                  ariaLabel={windowMenuAria}
                />
              }
            />
          </div>

          {isError ? (
            <GluuText variant="p" className={classes.notice}>
              {t('fields.auth_metrics_unavailable')}
            </GluuText>
          ) : null}

          {!isError && isPartial ? (
            <GluuText variant="p" className={classes.notice}>
              {t('fields.auth_metrics_partial')}
            </GluuText>
          ) : null}

          {!isError && isTruncated ? (
            <GluuText variant="p" className={classes.notice}>
              {t('fields.auth_metrics_truncated')}
            </GluuText>
          ) : null}

          {isError ? null : (
            <>
              <AuthMetricsKpiStrip totals={totals} />

              <div className={classes.fullWidthRow}>
                <MetricsChart
                  title={t('titles.auth_activity')}
                  subtitle={t('fields.auth_activity_subtitle')}
                  rows={authRows}
                  series={authSeries}
                />
              </div>
              <div className={classes.fullWidthRow}>
                <MetricsChart
                  title={t('titles.auth_by_acr')}
                  subtitle={t('fields.auth_by_acr_subtitle')}
                  rows={acrRows}
                  series={acrChartSeries}
                  isStacked
                />
              </div>
              <div className={classes.fullWidthRow}>
                <MetricsChart
                  title={t('titles.token_issuance')}
                  subtitle={t('fields.token_issuance_subtitle')}
                  rows={tokenRows}
                  series={tokenSeries}
                />
              </div>
            </>
          )}
        </GluuPageContent>
      </GluuViewWrapper>
    </GluuLoader>
  )
}

export default AuthMetricsPage
