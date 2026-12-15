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
import DateRangeSelector from 'Plugins/admin/components/MAU/components/DateRangeSelector'
import { useSecurityTheme } from '../SecurityMonitor/hooks'
import { useAuthMetricsCharts } from './hooks'
import { rangeForWindow, wholeDayRange } from './utils'
import {
  AcrBreakdownChart,
  AuthActivityChart,
  AuthMetricsKpiStrip,
  TimeWindowMenu,
  TokenIssuanceChart,
} from './components'
import { DATE_PRESETS, DEFAULT_SELECTED_RANGE_DAYS, TIME_WINDOW_LABEL_KEYS } from './constants'
import { useAuthMetricsStyles } from './AuthMetricsPage.style'
import type { MetricRange, PickedRange } from './types'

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
                <AuthActivityChart rows={authRows} />
              </div>
              <div className={classes.fullWidthRow}>
                <AcrBreakdownChart rows={acrRows} series={acrSeries} />
              </div>
              <div className={classes.fullWidthRow}>
                <TokenIssuanceChart rows={tokenRows} />
              </div>
            </>
          )}
        </GluuPageContent>
      </GluuViewWrapper>
    </GluuLoader>
  )
}

export default AuthMetricsPage
