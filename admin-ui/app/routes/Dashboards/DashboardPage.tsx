import { useState, useMemo, useCallback, use } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppSelector } from '@/redux/hooks'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Dayjs } from 'dayjs'
import Grid from '@mui/material/Grid'
import Paper from '@mui/material/Paper'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import { usePermission } from '@/cedarling/hooks/usePermission'
import customColors, { hexToRgb } from '@/customColors'
import getThemeColor from '@/context/theme/config'
import { ThemeContext } from 'Context/theme/themeContext'
import { THEME_DARK, DEFAULT_THEME } from '@/context/theme/constants'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'
import GluuLoadError from 'Routes/Apps/Gluu/GluuLoadError'
import { isFourZeroThreeError } from 'Utils/TokenController'
import { formatDate } from 'Utils/Util'
import { useSettledDateRange } from 'Utils/hooks'
import SetTitle from 'Utils/SetTitle'
import { useMauStats } from '@/hooks/useMauStats'
import { useHealthStatus } from '@/hooks/useHealthStatus'
import { DEFAULT_STATUS, JANS_SERVICES } from '@/constants'
import type { MauDateRange } from '@/utils/mau/types'
import type { GenericResponse } from 'JansConfigApi'
import DashboardChart from './Chart/DashboardChart'
import { CHART_LEGEND_CONFIG, STATUS_DETAILS } from './constants'
import { ChartLegend } from '@/components/GluuChart'
import { GluuDatePicker } from '@/components/GluuDatePicker'
import { GluuDateRangeError } from '@/components/GluuDateRangeSelector'
import { useLicenseDetails } from '@/routes/License/hooks/useLicenseDetails'
import { useClients } from '@/hooks/useClients'
import { useDashboardLockStats } from './hooks'
import {
  AuthActivityCharts,
  METRIC_TYPES,
  rangeForWindow,
  toMetricRange,
  useAuthMetricsCharts,
} from '@/components/GluuAuthMetrics'
import { DEFAULT_STALE_TIME } from '@/utils/queryUtils'
import { TABLET_MAX_MEDIA_QUERY } from '@/constants'
import { useStyles, MOBILE_MEDIA_QUERY } from './DashboardPage.style'
import { GluuPageContent } from '@/components'
import { GluuSummaryCard } from '@/components/GluuSummaryCard'
import { StatusIndicator, UserInfoItem } from './components'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { usePageTitle } from 'Routes/Apps/Gluu/hooks/usePageTitle'
import {
  createDate,
  subtractDate,
  formatDate as formatDayjsDate,
  DATE_FORMATS,
} from '@/utils/dayjsUtils'

const DASHBOARD_RESOURCE_ID = ADMIN_UI_RESOURCES.Dashboard
const LOCK_RESOURCE_ID = ADMIN_UI_RESOURCES.Lock
const AUTH_METRICS_RESOURCE_ID = ADMIN_UI_RESOURCES.AuthenticationServerConfiguration
const AUTH_ACTIVITY_DAYS = 30
const AUTH_ACTIVITY_METRICS = [METRIC_TYPES.AUTH_SUCCESS, METRIC_TYPES.AUTH_FAILURE] as const

const isLoadFailure = (error: Error | GenericResponse | null | void): boolean =>
  error instanceof Error && !isFourZeroThreeError(error)

const DashboardPage = () => {
  const { t } = useTranslation()
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
  const isTabletDown = useMediaQuery(TABLET_MAX_MEDIA_QUERY)
  const pageTitle = usePageTitle()

  const themeContext = use(ThemeContext)
  const currentTheme = useMemo(
    () => themeContext?.state?.theme || DEFAULT_THEME,
    [themeContext?.state?.theme],
  )
  const isDark = currentTheme === THEME_DARK
  const dashboardThemeColors = useMemo(() => {
    const theme = getThemeColor(currentTheme)
    const baseColors = isDark
      ? {
          cardBg: customColors.darkCardBg,
          cardBorder: `rgba(${hexToRgb(customColors.darkBorderGradientBase)}, 0.2)`,
          text: customColors.white,
          textSecondary: customColors.textMutedDark,
        }
      : {
          cardBg: customColors.white,
          cardBorder: customColors.lightBorder,
          text: customColors.primaryDark,
          textSecondary: customColors.textSecondary,
        }

    return {
      ...baseColors,
      statusCardBg: baseColors.cardBg,
      statusCardBorder: baseColors.cardBorder,
      statusActive: theme.badges.statusActive,
      statusDegraded: theme.warningColor,
      statusUnknown: theme.textMuted,
    }
  }, [isDark, currentTheme])

  const { classes } = useStyles({
    themeColors: dashboardThemeColors,
    isDark,
  })

  const [startDate, setStartDate] = useState<Dayjs>(() => subtractDate(createDate(), 3, 'months'))
  const [endDate, setEndDate] = useState<Dayjs>(() => createDate())

  const pickedRange: MauDateRange = useMemo(() => ({ startDate, endDate }), [startDate, endDate])
  const dateRange = useSettledDateRange(pickedRange)

  const accessTokenLegendItems = useMemo(
    () =>
      CHART_LEGEND_CONFIG.map(({ dataKey, color, translationKey }) => ({
        key: dataKey,
        label: t(translationKey),
        color,
      })),
    [t],
  )

  const { hasSession } = useAppSelector((state) => state.authReducer)

  const { canRead: canViewDashboard } = usePermission(DASHBOARD_RESOURCE_ID)
  const { canRead: canReadLock } = usePermission(LOCK_RESOURCE_ID)
  const { canRead: canViewAuthMetrics } = usePermission(AUTH_METRICS_RESOURCE_ID)
  const cedarInitialized = useAppSelector((state) => state.cedarPermissions?.initialized)
  const cedarIsInitializing = useAppSelector((state) => state.cedarPermissions?.isInitializing)

  const hasViewPermissions = useMemo(() => {
    if (!cedarInitialized || cedarIsInitializing) {
      return false
    }
    return canViewDashboard
  }, [cedarInitialized, cedarIsInitializing, canViewDashboard])

  SetTitle(t('menus.dashboard'))

  const {
    item: license,
    loading: licenseLoading,
    error: licenseError,
    refetch: refetchLicense,
  } = useLicenseDetails()
  const {
    totalCount: totalClientsEntries,
    isLoading: clientsLoading,
    error: clientsError,
    refetch: refetchClients,
  } = useClients()
  const {
    allServices,
    isLoading: healthLoading,
    error: healthError,
    refetch: refetchHealth,
  } = useHealthStatus()

  const isLockServiceAvailable = useMemo(() => {
    const lockService = allServices.find((s) => s.name === JANS_SERVICES.LOCK)
    return lockService?.status === 'up'
  }, [allServices])

  const {
    maxStats: lockStats,
    isLoading: lockLoading,
    data: lockData,
  } = useDashboardLockStats({
    enabled: isLockServiceAvailable && canReadLock,
  })

  const {
    data: mauData,
    isLoading: mauLoading,
    error: mauError,
    refetch: refetchMau,
  } = useMauStats(dateRange, {
    enabled: hasViewPermissions && hasSession,
  })

  const authActivityRange = useMemo(
    () => toMetricRange(rangeForWindow('day', AUTH_ACTIVITY_DAYS)),
    [],
  )
  const {
    authRows,
    acrRows,
    acrSeries,
    failedCharts,
    isLoading: authActivityLoading,
    isError: authActivityError,
    isPartial: authActivityPartial,
    refetch: refetchAuthActivity,
  } = useAuthMetricsCharts({
    range: authActivityRange,
    metricTypes: AUTH_ACTIVITY_METRICS,
    enabled: canViewAuthMetrics,
    staleTime: DEFAULT_STALE_TIME,
  })

  const licenseFailed = isLoadFailure(licenseError)
  const clientsFailed = isLoadFailure(clientsError)
  const healthFailed = isLoadFailure(healthError)
  const mauFailed = isLoadFailure(mauError)
  const authActivityFailed = authActivityError || authActivityPartial
  const hasLoadFailure =
    licenseFailed || clientsFailed || healthFailed || mauFailed || authActivityFailed

  const handleRetry = useCallback(() => {
    if (licenseFailed) void refetchLicense()
    if (clientsFailed) void refetchClients()
    if (healthFailed) void refetchHealth()
    if (mauFailed) void refetchMau()
    if (authActivityFailed) refetchAuthActivity()
  }, [
    licenseFailed,
    clientsFailed,
    healthFailed,
    mauFailed,
    authActivityFailed,
    refetchLicense,
    refetchClients,
    refetchHealth,
    refetchMau,
    refetchAuthActivity,
  ])

  const { mauCount, tokenCount } = useMemo(() => {
    if (!mauData || mauData.length === 0) {
      return { mauCount: null, tokenCount: null }
    }

    const selectedYear = dateRange.endDate.year()
    const selectedMonth = dateRange.endDate.month() + 1
    const yearMonth = selectedYear * 100 + selectedMonth

    const selectedMonthData = mauData.find((item) => item.month === yearMonth)

    const mau = selectedMonthData?.mau
    const token =
      (selectedMonthData?.authz_code_access_token_count || 0) +
      (selectedMonthData?.client_credentials_access_token_count || 0)

    return { mauCount: mau || null, tokenCount: token || null }
  }, [mauData, dateRange.endDate])

  const summaryData = useMemo(() => {
    const baseData = [
      {
        text: t('dashboard.oidc_clients_count'),
        tooltip: t('dashboard.oidc_clients_count_hint'),
        value: clientsFailed ? null : totalClientsEntries,
      },
      {
        text: t('dashboard.active_users_count'),
        tooltip: t('dashboard.active_users_count_hint'),
        value: mauFailed ? null : (mauCount ?? 0),
      },
      {
        text: t('dashboard.token_issued_count'),
        tooltip: t('dashboard.token_issued_count_hint'),
        value: mauFailed ? null : (tokenCount ?? 0),
      },
    ]

    if (lockData && lockData.length > 0 && lockStats) {
      baseData.push(
        {
          text: t('dashboard.mau_users'),
          tooltip: t('dashboard.mau_users_hint'),
          value: lockStats.monthly_active_users,
        },
        {
          text: t('dashboard.mau_clients'),
          tooltip: t('dashboard.mau_clients_hint'),
          value: lockStats.monthly_active_clients,
        },
      )
    }

    return baseData
  }, [t, clientsFailed, totalClientsEntries, mauFailed, mauCount, tokenCount, lockData, lockStats])

  const userInfo = useMemo(
    () => [
      {
        text: t('dashboard.product_name'),
        value: license?.productName,
        isStatus: false,
      },
      {
        text: t('dashboard.license_type'),
        value: license?.licenseType,
        isStatus: false,
      },
      {
        text: t('fields.validityPeriod'),
        value: formatDate(license?.validityPeriod),
        isStatus: false,
      },
      {
        text: t('dashboard.license_status'),
        value:
          license?.licenseActive !== undefined
            ? license.licenseActive
              ? 'active'
              : 'inactive'
            : undefined,
        isStatus: license?.licenseActive !== undefined,
      },
    ],
    [t, license],
  )

  const getServiceStatus = useCallback(
    (key: string) => {
      const service = allServices.find((s) => s.name === key)
      return service?.status ?? DEFAULT_STATUS
    },
    [allServices],
  )

  const visibleStatusDetails = useMemo(() => {
    if (healthFailed) {
      return []
    }
    if (healthLoading) {
      return [...STATUS_DETAILS]
    }
    return STATUS_DETAILS.filter(({ key }) => {
      const service = allServices.find((s) => s.name === key)
      return service?.status != null
    })
  }, [allServices, healthLoading, healthFailed])

  const hasAnyDashboardData = useMemo(
    () => Boolean(mauData?.length) || totalClientsEntries > 0 || Boolean(lockData?.length),
    [mauData, totalClientsEntries, lockData],
  )

  const isBlocking = useMemo(() => {
    if (cedarIsInitializing || !cedarInitialized) {
      return true
    }
    return (
      authActivityLoading ||
      ((licenseLoading || clientsLoading || mauLoading || lockLoading) && !hasAnyDashboardData)
    )
  }, [
    cedarIsInitializing,
    cedarInitialized,
    authActivityLoading,
    licenseLoading,
    clientsLoading,
    mauLoading,
    lockLoading,
    hasAnyDashboardData,
  ])

  const handleStartDateChange = useCallback((date: Dayjs | null) => {
    if (date) setStartDate(date)
  }, [])

  const handleEndDateChange = useCallback((date: Dayjs | null) => {
    if (date) setEndDate(date)
  }, [])

  const dateMonths = useMemo(
    () => ({
      start: formatDayjsDate(dateRange.startDate, DATE_FORMATS.MONTH_KEY),
      end: formatDayjsDate(dateRange.endDate, DATE_FORMATS.MONTH_KEY),
    }),
    [dateRange],
  )

  return (
    <GluuLoader blocking={isBlocking}>
      <GluuViewWrapper canShow={canViewDashboard}>
        <GluuPageContent>
          <div className={classes.mobileContentPad}>
            {isMobile && (
              <GluuText variant="h1" className={classes.mobilePageTitle}>
                {pageTitle}
              </GluuText>
            )}
            <Grid container className={classes.topGridNoMargin}>
              <Grid size={12}>
                <div className={classes.statusSection}>
                  <div className={classes.statusContainer}>
                    <GluuText
                      variant="span"
                      className={`${classes.statusTitle} ${classes.statusHeading}`}
                    >
                      {t('dashboard.system_status')}:
                    </GluuText>
                    <div className={classes.statusItems}>
                      {visibleStatusDetails.length === 0 ? (
                        <GluuText variant="span" className={classes.statusTitle}>
                          {t('dashboard.status_unavailable')}
                        </GluuText>
                      ) : (
                        visibleStatusDetails.map(({ label, key }) => (
                          <StatusIndicator
                            key={label}
                            label={label}
                            status={getServiceStatus(key)}
                            classes={classes}
                            t={t}
                          />
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </Grid>
            </Grid>

            {hasLoadFailure && !isBlocking && (
              <div className={classes.loadError}>
                <GluuLoadError message={t('dashboard.load_failed')} onRetry={handleRetry} />
              </div>
            )}

            {isTabletDown && (
              <GluuText variant="div" className={classes.summarySectionTitle}>
                {t('dashboard.summary_title')}:
              </GluuText>
            )}

            <div className={classes.dashboardSections}>
              <div className={classes.summaryCards}>
                {summaryData.map((data) => (
                  <GluuSummaryCard
                    key={data.text}
                    text={data.text}
                    tooltip={data.tooltip}
                    value={data.value}
                    classes={classes}
                  />
                ))}
              </div>

              <div className={classes.userInfoChartRow}>
                <div className={classes.userInfoChartCol}>
                  {isTabletDown && (
                    <GluuText variant="div" className={classes.summarySectionTitle}>
                      {t('dashboard.user_info')}:
                    </GluuText>
                  )}
                  <Paper
                    className={`${classes.dashboardCard} ${classes.dashboardCardCentered}`}
                    elevation={0}
                  >
                    <Grid className={classes.flex} container>
                      <Grid size={12}>
                        <div className={classes.userInfo}>
                          {!isTabletDown && (
                            <GluuText variant="div" className={classes.userInfoTitle}>
                              {t('dashboard.user_info')}
                            </GluuText>
                          )}
                          <div className={classes.userInfoContent}>
                            {userInfo.map((item) => (
                              <UserInfoItem
                                key={item.text}
                                item={item}
                                classes={classes}
                                isStatus={item.isStatus}
                                isDark={isDark}
                                t={t}
                              />
                            ))}
                          </div>
                        </div>
                      </Grid>
                    </Grid>
                  </Paper>
                </div>
                <div className={classes.userInfoChartCol}>
                  {isTabletDown && (
                    <GluuText variant="div" className={classes.summarySectionTitle}>
                      {t('dashboard.access_tokens_graph')}:
                    </GluuText>
                  )}
                  <Paper elevation={0} className={classes.dashboardCard}>
                    <div className={classes.whiteBg}>
                      {!isTabletDown && (
                        <GluuText variant="h3" className={classes.chartTitle}>
                          {t('dashboard.access_tokens_graph')}
                        </GluuText>
                      )}
                      <div className={classes.chartDatePickers}>
                        <GluuDatePicker
                          mode="range"
                          layout={isMobile ? 'row' : undefined}
                          dateFormat={DATE_FORMATS.DATE_PICKER_DISPLAY}
                          startDate={startDate}
                          endDate={endDate}
                          onStartDateChange={handleStartDateChange}
                          onEndDateChange={handleEndDateChange}
                          onStartDateAccept={handleStartDateChange}
                          onEndDateAccept={handleEndDateChange}
                          textColor={dashboardThemeColors.text}
                          backgroundColor={dashboardThemeColors.cardBg}
                        />
                      </div>
                      <GluuDateRangeError startDate={startDate} endDate={endDate} />
                      <div className={classes.desktopChartStyle}>
                        <div className={classes.chartBackground} />
                        <DashboardChart
                          statData={mauData ?? []}
                          startMonth={dateMonths.start}
                          endMonth={dateMonths.end}
                          textColor={dashboardThemeColors.text}
                          gridColor={dashboardThemeColors.textSecondary}
                          tooltipBackgroundColor={dashboardThemeColors.cardBg}
                          tooltipTextColor={dashboardThemeColors.text}
                          isDark={isDark}
                        />
                      </div>
                      <ChartLegend marker="dash" items={accessTokenLegendItems} />
                    </div>
                  </Paper>
                </div>
              </div>

              {canViewAuthMetrics ? (
                <AuthActivityCharts
                  authRows={authRows}
                  acrRows={acrRows}
                  acrSeries={acrSeries}
                  failedCharts={failedCharts}
                />
              ) : null}
            </div>
          </div>
        </GluuPageContent>
      </GluuViewWrapper>
    </GluuLoader>
  )
}

export default DashboardPage
