import React, { useMemo, memo } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { GluuBadge } from 'Components'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { DEFAULT_THEME } from '@/context/theme/constants'
import { REGEX_TRAILING_PERIOD } from '@/utils/regex'
import type { ServiceHealth } from '@/hooks/types'
import type { ServiceStatusCardProps } from '../types'
import { formatServiceName } from '../utils'
import { STATUS_LABEL_KEYS } from '../constants'
import { UNKNOWN_STATUS } from '@/constants'
import { useStyles } from './ServiceStatusCard.style'

const getStatusMessage = (service: ServiceHealth, t: TFunction): string => {
  if (service.error) {
    return service.error
  }
  switch (service.status) {
    case 'up':
      return t('messages.service_status_up')
    case 'down':
      return t('messages.service_status_down')
    case 'degraded':
      return t('messages.service_status_degraded')
    default:
      return t('messages.service_status_unknown')
  }
}

const ServiceStatusCard: React.FC<ServiceStatusCardProps> = memo(({ service, isDark }) => {
  const { t } = useTranslation()
  const theme = useTheme()
  const themeColors = useMemo(
    () => getThemeColor(theme?.state?.theme ?? DEFAULT_THEME),
    [theme?.state?.theme],
  )
  const { classes } = useStyles({ isDark })
  const displayName = useMemo(() => formatServiceName(service.name), [service.name])
  const statusMessage = useMemo(
    () => getStatusMessage(service, t).replace(REGEX_TRAILING_PERIOD, ''),
    [service, t],
  )

  const badgeColors = useMemo(() => {
    switch (service.status) {
      case 'up':
        return {
          bg: isDark ? themeColors.badges.filledBadgeBg : themeColors.badges.statusActiveBg,
          text: isDark ? themeColors.badges.filledBadgeText : themeColors.badges.statusActive,
        }
      case 'down':
        return {
          bg: isDark ? themeColors.badges.statusInactive : themeColors.badges.statusInactiveBg,
          text: isDark ? themeColors.badges.filledBadgeText : themeColors.badges.statusInactive,
        }
      case 'degraded':
        return {
          bg: themeColors.badges.statusDegradedBg,
          text: themeColors.badges.statusDegraded,
        }
      case UNKNOWN_STATUS:
      default:
        return {
          bg: themeColors.badges.statusUnknownBg,
          text: themeColors.badges.statusUnknown,
        }
    }
  }, [service.status, isDark, themeColors])

  return (
    <div className={classes.card} data-testid={`service-card-${service.name}`}>
      <div className={classes.content}>
        <div className={classes.textContainer}>
          <GluuText
            variant="div"
            className={classes.serviceName}
            data-testid={`service-name-${service.name}`}
          >
            {displayName}
          </GluuText>
          <GluuText variant="div" className={classes.serviceMessage}>
            {statusMessage}
          </GluuText>
        </div>
        <div className={classes.statusBadge} data-testid={`service-status-${service.name}`}>
          <GluuBadge
            size="md"
            className={classes.badge}
            backgroundColor={badgeColors.bg}
            textColor={badgeColors.text}
            borderColor={badgeColors.bg}
          >
            {t(STATUS_LABEL_KEYS[service.status])}
          </GluuBadge>
        </div>
      </div>
    </div>
  )
})

ServiceStatusCard.displayName = 'ServiceStatusCard'

export default ServiceStatusCard
