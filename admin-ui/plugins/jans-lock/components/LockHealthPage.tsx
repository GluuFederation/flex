import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import {
  getRequestLockHealthRecordsEventRangeQueryKey,
  requestLockHealthRecordsEventRange,
} from 'JansConfigApi'
import { GluuHealthBoard, GluuHealthCard } from '@/components/GluuHealthBoard'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'
import SetTitle from 'Utils/SetTitle'
import { HEALTH_REPORT_LIMIT, getRecentReportParams, toNodeHealth } from '../helper'
import { useLockListStyles } from '../hooks/useLockListStyles'
import { StatusBadge } from './LockBadges'

const LockHealthPage: React.FC = () => {
  const { t } = useTranslation()
  const { canRead } = usePermission(ADMIN_UI_RESOURCES.Lock)
  const { classes } = useLockListStyles()
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: getRequestLockHealthRecordsEventRangeQueryKey(),
    queryFn: ({ signal }) =>
      requestLockHealthRecordsEventRange(getRecentReportParams(), undefined, signal),
    enabled: canRead,
    refetchOnMount: 'always',
  })
  const nodes = useMemo(() => toNodeHealth(isError ? undefined : data), [isError, data])

  SetTitle(t('titles.lock_health'))

  const getSummary = () => {
    if (isError || !data) return undefined
    if (nodes.length === 0) return t('messages.lock_health_no_nodes')
    return t('messages.lock_nodes_healthy_count', {
      healthyCount: nodes.filter(({ status }) => status === 'up').length,
      totalCount: nodes.length,
    })
  }

  const getInfo = () => {
    if (isError || !data) return undefined
    if (data.length >= HEALTH_REPORT_LIMIT) return t('messages.lock_health_incomplete')
    return data.length === 0 ? t('messages.lock_health_no_reports') : undefined
  }

  return (
    <GluuViewWrapper canShow={canRead}>
      <GluuHealthBoard
        title={t('titles.lock_health')}
        summary={getSummary()}
        loading={isFetching}
        onRefresh={() => void refetch()}
        error={isError ? t('messages.error_fetching_health_status') : undefined}
        info={getInfo()}
        className={classes.healthBoard}
      >
        {nodes.length > 0 &&
          nodes.map(({ id, name, nodeName, status, lastReport, engineStatus }) => (
            <GluuHealthCard key={id} id={id} name={name} status={status}>
              <div className={classes.nodeReport}>
                {nodeName && <span>{nodeName}</span>}
                <span>{t('messages.lock_last_report', { time: lastReport })}</span>
              </div>
              <div className={classes.nodeComponents}>
                {engineStatus.map(([component, state]) => (
                  <StatusBadge key={component} value={state} label={`${component}: ${state}`} />
                ))}
              </div>
            </GluuHealthCard>
          ))}
      </GluuHealthBoard>
    </GluuViewWrapper>
  )
}

export default LockHealthPage
