import React, { useCallback, useMemo, useState } from 'react'
import { GluuPageContent } from 'Components'
import { useTranslation } from 'react-i18next'
import SetTitle from 'Utils/SetTitle'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import GluuLoadError from 'Routes/Apps/Gluu/GluuLoadError'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import { useChartTheme } from '@/hooks/useChartTheme'
import { GluuDropdown } from '@/components/GluuDropdown'
import { GluuDateRangeSelector } from '@/components/GluuDateRangeSelector'
import { GluuSummaryCard } from '@/components/GluuSummaryCard'
import type { Dayjs } from '@/utils/dayjsUtils'
import { useAuthMetricsCharts } from './hooks'
import {
  acrColorAt,
  capSuccessRate,
  getSeriesColors,
  isSameRange,
  rangeForWindow,
  wholeDayRange,
} from './utils'
import { MetricsChart } from './components'
import {
  DATE_PRESETS,
  DEFAULT_SELECTED_RANGE_DAYS,
  RATE_FORMAT,
  SERIES_KEYS,
  TIME_WINDOW_LABEL_KEYS,
} from './constants'
import { OPTION_PADDING, SUCCESS_LINE, useAuthMetricsStyles } from './AuthMetricsPage.style'
import type { ChartSeries, MetricRange, PickedRange } from './types'

const AUTH_METRICS_RESOURCE_ID = ADMIN_UI_RESOURCES.AuthenticationServerConfiguration

const toMetricRange = ({ startDate, endDate }: PickedRange): MetricRange => ({
  startDate: startDate.toDate(),
  endDate: endDate.toDate(),
})

const AuthMetricsPage: React.FC = () => {
  const { t, i18n } = useTranslation()
  SetTitle(t('titles.auth_metrics'))

  const { themeColors, isDark } = useChartTheme()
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
  const lastUtcDay = rangeForWindow('day', 1).endDate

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

  const {
    authRows,
    acrRows,
    acrSeries,
    successRateRows,
    tokenRows,
    registrationRows,
    durationRows,
    totals,
    failedCharts,
    isBusy,
    isError,
    isPartial,
    isTruncated,
    refetch,
  } = useAuthMetricsCharts({ range: appliedRange })

  const handleApply = useCallback(() => {
    const range = preset ? rangeForWindow(preset.unit, selectedWindow) : pickedRange
    const next = toMetricRange(range)
    setPickedRange(range)
    if (isSameRange(next, appliedRange)) refetch()
    else setAppliedRange(next)
  }, [preset, selectedWindow, pickedRange, appliedRange, refetch])

  const palette = useMemo(() => getSeriesColors(themeColors), [themeColors])

  const summaryCards = useMemo(() => {
    const { format } = new Intl.NumberFormat(i18n.resolvedLanguage)
    const { format: formatRate } = new Intl.NumberFormat(i18n.resolvedLanguage, RATE_FORMAT)
    const { successRate, failure } = totals
    const formatCount = (count: number | null) => (count === null ? null : format(count))

    return [
      { text: t('fields.auth_attempts'), value: formatCount(totals.attempts) },
      {
        text: t('fields.auth_success'),
        value: formatCount(totals.success),
        valueColor: palette.success,
      },
      {
        text: t('fields.auth_failure'),
        value: formatCount(failure),
        valueColor: failure ? palette.failure : undefined,
      },
      {
        text: t('fields.auth_success_rate'),
        value: successRate === null ? null : formatRate(capSuccessRate(successRate, failure) / 100),
      },
      { text: t('fields.acr_in_use'), value: formatCount(totals.acrCount) },
    ]
  }, [t, i18n.resolvedLanguage, totals, palette])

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

  const rateSeries = useMemo<ChartSeries[]>(
    () => [
      {
        key: SERIES_KEYS.SUCCESS_RATE,
        label: t('fields.auth_success_rate'),
        color: palette.success,
      },
    ],
    [t, palette],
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

  const registrationSeries = useMemo<ChartSeries[]>(
    () => [
      {
        key: SERIES_KEYS.REGISTRATIONS,
        label: t('fields.client_registrations'),
        color: palette.registrations,
      },
    ],
    [t, palette],
  )

  const durationSeries = useMemo<ChartSeries[]>(
    () => [
      {
        key: SERIES_KEYS.DURATION,
        label: t('fields.average_time'),
        color: palette.duration,
      },
    ],
    [t, palette],
  )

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

  return (
    <GluuLoader blocking={isBusy}>
      <GluuViewWrapper canShow={canView}>
        <GluuPageContent>
          <GluuText variant="h1" className={classes.mobilePageTitle}>
            {t('titles.auth_metrics')}
          </GluuText>
          <div className={classes.filterRow}>
            <GluuDateRangeSelector
              headingKey="titles.auth_token_activity"
              presets={DATE_PRESETS}
              startDate={pickedRange.startDate}
              endDate={pickedRange.endDate}
              maxDate={lastUtcDay}
              selectedPreset={selectedPreset}
              onStartDateChange={handleStartDateChange}
              onEndDateChange={handleEndDateChange}
              onPresetSelect={handlePresetSelect}
              onApply={handleApply}
              isLoading={isBusy}
              presetMenuAnchor={isWindowMenuOpen ? selectedPreset : null}
              presetMenu={
                <GluuDropdown
                  controlled
                  isOpen={isWindowMenuOpen}
                  onOpenChange={setIsWindowMenuOpen}
                  options={windowOptions}
                  selectedValue={selectedWindow}
                  onSelect={handleWindowSelect}
                  optionPadding={OPTION_PADDING}
                  ariaLabel={t('fields.select_time_window')}
                />
              }
            />
          </div>

          {isError || isPartial ? (
            <div className={classes.fullWidthRow}>
              <GluuLoadError
                message={t(
                  isError ? 'fields.auth_metrics_unavailable' : 'fields.auth_metrics_partial',
                )}
                onRetry={refetch}
              />
            </div>
          ) : null}

          {!isError && isTruncated ? (
            <GluuText variant="p" className={classes.notice}>
              {t('fields.auth_metrics_truncated')}
            </GluuText>
          ) : null}

          {isError ? null : (
            <>
              <div className={classes.summaryGrid}>
                {summaryCards.map((card) => (
                  <GluuSummaryCard key={card.text} {...card} classes={classes} />
                ))}
              </div>

              <div className={classes.fullWidthRow}>
                <MetricsChart
                  title={t('titles.auth_activity')}
                  subtitle={t('fields.auth_activity_subtitle')}
                  rows={authRows}
                  series={authSeries}
                  isFailed={failedCharts.auth}
                />
              </div>
              <div className={classes.fullWidthRow}>
                <MetricsChart
                  title={t('titles.success_rate_trend')}
                  subtitle={t('fields.success_rate_trend_subtitle')}
                  rows={successRateRows}
                  series={rateSeries}
                  isPercent
                  isFailed={failedCharts.rate}
                />
              </div>
              <div className={classes.fullWidthRow}>
                <MetricsChart
                  title={t('titles.sign_in_time')}
                  subtitle={t('fields.sign_in_time_subtitle')}
                  rows={durationRows}
                  series={durationSeries}
                  isDuration
                  isFailed={failedCharts.timing}
                />
              </div>
              <div className={classes.fullWidthRow}>
                <MetricsChart
                  title={t('titles.auth_by_acr')}
                  subtitle={t('fields.auth_by_acr_subtitle')}
                  rows={acrRows}
                  series={acrChartSeries}
                  isStacked
                  isFailed={failedCharts.acr}
                />
              </div>
              <div className={classes.fullWidthRow}>
                <MetricsChart
                  title={t('titles.token_issuance')}
                  subtitle={t('fields.token_issuance_subtitle')}
                  rows={tokenRows}
                  series={tokenSeries}
                  isFailed={failedCharts.tokens}
                />
              </div>
              <div className={classes.fullWidthRow}>
                <MetricsChart
                  title={t('titles.client_registrations')}
                  subtitle={t('fields.client_registrations_subtitle')}
                  rows={registrationRows}
                  series={registrationSeries}
                  isFailed={failedCharts.registrations}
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
