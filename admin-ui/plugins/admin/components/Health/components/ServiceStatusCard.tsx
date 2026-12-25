import React, { memo } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { GluuHealthCard } from '@/components/GluuHealthBoard'
import { REGEX_TRAILING_PERIOD } from '@/utils/regex'
import type { ServiceHealth } from '@/hooks/types'
import type { ServiceStatusCardProps } from '../types'
import { formatServiceName } from '../utils'
import { STATUS_LABEL_KEYS } from '../constants'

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

const ServiceStatusCard: React.FC<ServiceStatusCardProps> = memo(({ service }) => {
  const { t } = useTranslation()

  return (
    <GluuHealthCard
      id={service.name}
      name={formatServiceName(service.name)}
      message={getStatusMessage(service, t).replace(REGEX_TRAILING_PERIOD, '')}
      status={t(STATUS_LABEL_KEYS[service.status])}
      healthy={service.status === 'up'}
    />
  )
})

ServiceStatusCard.displayName = 'ServiceStatusCard'

export default ServiceStatusCard
