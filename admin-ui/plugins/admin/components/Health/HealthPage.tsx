import React, { useCallback, useMemo } from 'react'
import { isAxiosError } from 'axios'
import { useTranslation } from 'react-i18next'
import Paper from '@mui/material/Paper'
import { InfoOutlined, ErrorOutlineOutlined } from '@/components/icons'
import SetTitle from 'Utils/SetTitle'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK, DEFAULT_THEME } from '@/context/theme/constants'
import { GluuPageContent } from '@/components'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { GluuRefreshButton } from '@/components/GluuSearchToolbar'
import { RefreshIcon } from '@/components/SVG'
import { useHealthStatus } from '@/hooks/useHealthStatus'
import { useFido2HealthStatus } from './hooks'
import ServiceStatusCard from './components/ServiceStatusCard'
import { useStyles } from './HealthPage.style'
import type { ServiceHealth } from '@/hooks/types'

const FIDO2_FALLBACK_DOWN: ServiceHealth = { name: 'fido2-metrics', status: 'down' }
const FIDO2_FALLBACK_UNKNOWN: ServiceHealth = { name: 'fido2-metrics', status: 'unknown' }

const HealthPage: React.FC = () => {
  const { t } = useTranslation()
  SetTitle(t('titles.services_health'))

  const { state: themeState } = useTheme()
  const currentTheme = themeState?.theme || DEFAULT_THEME
  const themeColors = useMemo(() => getThemeColor(currentTheme), [currentTheme])

  const { services, healthyCount, totalCount, isLoading, isFetching, isError, refetch } =
    useHealthStatus()

  const fido2Health = useFido2HealthStatus()
  const isFido2Unauthorized =
    isAxiosError(fido2Health.error) && fido2Health.error.response?.status === 401

  const fido2HealthCard: ServiceHealth | null = useMemo(() => {
    if (isFido2Unauthorized) return null
    if (fido2Health.isError) return FIDO2_FALLBACK_DOWN
    if (fido2Health.isLoading || fido2Health.isFetching || !fido2Health.data)
      return FIDO2_FALLBACK_UNKNOWN
    return fido2Health.data
  }, [
    isFido2Unauthorized,
    fido2Health.isError,
    fido2Health.isLoading,
    fido2Health.isFetching,
    fido2Health.data,
  ])

  const handleRefresh = useCallback(() => {
    refetch()
    fido2Health.refetch()
  }, [refetch, fido2Health])

  const loading = isLoading || isFetching || fido2Health.isLoading || fido2Health.isFetching

  const healthThemeColors = useMemo(
    () => ({
      cardBg: themeColors.settings?.cardBackground ?? themeColors.card.background,
      navbarBorder: themeColors.navbar?.border ?? themeColors.borderColor,
      text: themeColors.fontColor,
      errorColor: themeColors.errorColor,
      infoMessageColor: themeColors.textMuted,
    }),
    [themeColors],
  )

  const isDark = currentTheme === THEME_DARK
  const { classes } = useStyles({ themeColors: healthThemeColors, isDark })

  return (
    <GluuLoader blocking={loading}>
      <GluuPageContent>
        <div className={classes.mobileContentPad}>
          <GluuText variant="h1" className={classes.mobilePageTitle}>
            {t('titles.services_health_heading')}
          </GluuText>
          <Paper elevation={0} className={classes.healthCard}>
            <div className={classes.header}>
              {!isLoading && !isError && totalCount > 0 && (
                <GluuText variant="div" className={classes.headerTitle}>
                  {t('messages.services_healthy_count', {
                    healthyCount: healthyCount + (fido2HealthCard?.status === 'up' ? 1 : 0),
                    totalCount: totalCount + (fido2HealthCard ? 1 : 0),
                  })}
                </GluuText>
              )}
              <div className={classes.refreshButtonWrapper}>
                <GluuRefreshButton
                  className={classes.refreshButton}
                  onClick={handleRefresh}
                  loading={loading}
                  icon={<RefreshIcon width={22} height={22} className={classes.refreshIcon} />}
                />
              </div>
              <div className={classes.headerDivider} />
            </div>

            {isError && (
              <div className={`${classes.messageBlock} ${classes.errorMessage}`}>
                <ErrorOutlineOutlined className={classes.errorIcon} />
                <GluuText variant="span">{t('messages.error_fetching_health_status')}</GluuText>
              </div>
            )}

            {!isLoading && !isError && services.length === 0 && (
              <div className={`${classes.messageBlock} ${classes.infoMessage}`}>
                <InfoOutlined className={classes.infoIcon} />
                <GluuText variant="span" secondary>
                  {t('messages.no_services_found')}
                </GluuText>
              </div>
            )}

            {!isLoading && !isError && (services.length > 0 || !fido2Health.isLoading) && (
              <div className={classes.servicesGrid}>
                {services.map((service) => (
                  <div key={service.name} className={classes.serviceCardWrapper}>
                    <ServiceStatusCard service={service} isDark={isDark} />
                  </div>
                ))}
                {fido2HealthCard && (
                  <div className={classes.serviceCardWrapper}>
                    <ServiceStatusCard service={fido2HealthCard} isDark={isDark} />
                  </div>
                )}
              </div>
            )}
          </Paper>
        </div>
      </GluuPageContent>
    </GluuLoader>
  )
}

export default HealthPage
