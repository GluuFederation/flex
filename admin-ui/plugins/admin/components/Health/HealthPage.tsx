import React, { useCallback, useMemo } from 'react'
import { isAxiosError } from 'axios'
import { useTranslation } from 'react-i18next'
import SetTitle from 'Utils/SetTitle'
import { GluuHealthBoard } from '@/components/GluuHealthBoard'
import { useHealthStatus } from '@/hooks/useHealthStatus'
import { useFido2HealthStatus } from './hooks'
import ServiceStatusCard from './components/ServiceStatusCard'
import type { ServiceHealth } from '@/hooks/types'

const FIDO2_FALLBACK_DOWN: ServiceHealth = { name: 'fido2-metrics', status: 'down' }
const FIDO2_FALLBACK_UNKNOWN: ServiceHealth = { name: 'fido2-metrics', status: 'unknown' }

const HealthPage: React.FC = () => {
  const { t } = useTranslation()
  SetTitle(t('titles.services_health'))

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

  return (
    <GluuHealthBoard
      title={t('titles.services_health_heading')}
      summary={
        !isLoading && !isError && totalCount > 0
          ? t('messages.services_healthy_count', {
              healthyCount: healthyCount + (fido2HealthCard?.status === 'up' ? 1 : 0),
              totalCount: totalCount + (fido2HealthCard ? 1 : 0),
            })
          : undefined
      }
      loading={loading}
      onRefresh={handleRefresh}
      error={isError ? t('messages.error_fetching_health_status') : undefined}
      info={
        !isLoading && !isError && services.length === 0
          ? t('messages.no_services_found')
          : undefined
      }
    >
      {!isLoading && !isError && (services.length > 0 || !fido2Health.isLoading) && (
        <>
          {services.map((service) => (
            <ServiceStatusCard key={service.name} service={service} />
          ))}
          {fido2HealthCard && <ServiceStatusCard service={fido2HealthCard} />}
        </>
      )}
    </GluuHealthBoard>
  )
}

export default HealthPage
