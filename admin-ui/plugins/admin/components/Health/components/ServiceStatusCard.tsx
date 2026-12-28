import React, { memo } from 'react'
import { GluuHealthCard } from '@/components/GluuHealthBoard'
import type { ServiceStatusCardProps } from '../types'
import { formatServiceName } from '../utils'

const ServiceStatusCard: React.FC<ServiceStatusCardProps> = memo(({ service }) => (
  <GluuHealthCard
    id={service.name}
    name={formatServiceName(service.name)}
    status={service.status}
    message={service.error}
  />
))

ServiceStatusCard.displayName = 'ServiceStatusCard'

export default ServiceStatusCard
