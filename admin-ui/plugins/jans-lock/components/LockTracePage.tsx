import React, { useRef } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  getGetRecordQueryKey,
  getInvestigateExecutionsQueryKey,
  getInvestigateInvocationsQueryKey,
  getSearchRecordsQueryKey,
} from 'JansConfigApi'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import { ROUTES, useAppNavigation } from '@/helpers/navigation'
import GluuTabs from 'Routes/Apps/Gluu/GluuTabs'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'
import SetTitle from 'Utils/SetTitle'
import {
  TRACE_URL_PARAMS,
  getExecutionSearchDefaults,
  getExecutionSearchRoute,
  getExecutionSearchSchema,
  getInvocationSearchDefaults,
  getInvocationSearchSchema,
  getRecordSearchDefaults,
  getRecordSearchSchema,
  isRecordLookup,
  toExecutionSearchParams,
  toInvocationSearchParams,
  toRecordSearchParams,
} from '../helper'
import { useLockListStyles } from '../hooks/useLockListStyles'
import { useTraceSearch } from '../hooks/useTraceSearch'
import type { RecordSearchParams, TraceExecutionState, TraceRecordLookup } from '../types'
import TraceExecutionDetail from './TraceExecutionDetail'
import TraceExecutionsTab from './TraceExecutionsTab'
import TraceInvocationsTab from './TraceInvocationsTab'
import TraceRecordsTab from './TraceRecordsTab'

const TABS = [
  { id: 'records', label: 'titles.lock_trace_records' },
  { id: 'executions', label: 'titles.lock_trace_executions' },
  { id: 'invocations', label: 'titles.lock_trace_invocations' },
]

const getRecordsQueryKey = (params: RecordSearchParams | TraceRecordLookup) =>
  isRecordLookup(params)
    ? getGetRecordQueryKey(encodeURIComponent(params.recordId), { producer_id: params.producerId })
    : getSearchRecordsQueryKey(params)

const LockTracePage: React.FC = () => {
  const { t } = useTranslation()
  const { classes } = useLockListStyles()
  const { canRead } = usePermission(ADMIN_UI_RESOURCES.Lock)
  const { navigateToRoute } = useAppNavigation()
  const { state }: { state: TraceExecutionState | null } = useLocation()
  const [searchParams] = useSearchParams()
  const executionId = searchParams.get(TRACE_URL_PARAMS.EXECUTION)
  const authority = searchParams.get(TRACE_URL_PARAMS.AUTHORITY) ?? undefined
  const activeTab = useRef<number | null>(null)

  const records = useTraceSearch({
    getDefaults: getRecordSearchDefaults,
    getSchema: getRecordSearchSchema,
    toParams: toRecordSearchParams,
    getQueryKey: getRecordsQueryKey,
  })
  const executions = useTraceSearch({
    getDefaults: getExecutionSearchDefaults,
    getSchema: getExecutionSearchSchema,
    toParams: toExecutionSearchParams,
    getQueryKey: getInvestigateExecutionsQueryKey,
    getRoute: getExecutionSearchRoute,
  })
  const invocations = useTraceSearch({
    getDefaults: getInvocationSearchDefaults,
    getSchema: getInvocationSearchSchema,
    toParams: toInvocationSearchParams,
    getQueryKey: getInvestigateInvocationsQueryKey,
  })
  SetTitle(t('titles.lock_trace_page'))

  const handleTabChange = (tab: number) => {
    if (activeTab.current !== null && executionId) {
      navigateToRoute(ROUTES.JANS_LOCK_TRACE, { replace: true })
    }
    activeTab.current = tab
  }

  const renderTab = (tabId: string) => {
    if (executionId) {
      return (
        <TraceExecutionDetail
          key={`${authority ?? ''}/${executionId}`}
          canRead={canRead}
          executionId={executionId}
          authority={authority}
          execution={state?.execution}
          parentTitle={t(TABS.find(({ id }) => id === tabId)?.label ?? '')}
        />
      )
    }
    if (tabId === 'executions') {
      return <TraceExecutionsTab canRead={canRead} search={executions} />
    }
    if (tabId === 'invocations') {
      return <TraceInvocationsTab canRead={canRead} search={invocations} />
    }
    return <TraceRecordsTab canRead={canRead} search={records} />
  }

  return (
    <div className={classes.page}>
      <GluuViewWrapper canShow={canRead}>
        <GluuText variant="h1" className={classes.mobilePageTitle}>
          {t('titles.lock_trace_page')}
        </GluuText>
        <GluuTabs
          idPrefix="lock-trace"
          tabNames={TABS.map(({ id, label }) => ({ id, name: t(label) }))}
          tabToShow={renderTab}
          onTabChange={handleTabChange}
        />
      </GluuViewWrapper>
    </div>
  )
}

export default LockTracePage
