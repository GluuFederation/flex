import React, { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { keepPreviousData } from '@tanstack/react-query'
import { useGetExecution } from 'JansConfigApi'
import { GluuButton } from '@/components/GluuButton'
import { ChevronIcon } from '@/components/SVG'
import { ICON_SIZE } from '@/constants'
import { ROUTES, useAppNavigation } from '@/helpers/navigation'
import { usePaginationState } from '@/utils/pagingUtils'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import {
  TRACE_ERROR_CONTEXTS,
  formatDateTime,
  getTraceErrorMessage,
  isTraceNotFound,
  toRecordRows,
} from '../helper'
import { useExecutionFields } from '../hooks/useExecutionFields'
import { useLockListStyles } from '../hooks/useLockListStyles'
import { useTracePaging } from '../hooks/useTracePaging'
import type { TraceExecutionDetailProps } from '../types'
import { StatusBadge } from './LockBadges'
import LockDetailGrid from './LockDetailGrid'
import TraceRecordResults from './TraceRecordResults'

const TraceExecutionDetail = ({
  canRead,
  executionId,
  authority,
  execution,
  parentTitle,
}: TraceExecutionDetailProps) => {
  const { t } = useTranslation()
  const { classes, themeColors } = useLockListStyles()
  const { navigateBack } = useAppNavigation()
  const getExecutionFields = useExecutionFields()
  const { onPagingSizeSync, ...paging } = usePaginationState()
  const { limit, offsetPage, getPagination } = useTracePaging(paging)

  const { data, error, isFetching, isPlaceholderData, refetch } = useGetExecution(
    encodeURIComponent(executionId),
    { execution_authority: authority, ...offsetPage },
    {
      query: { enabled: canRead, placeholderData: keepPreviousData, refetchOnMount: 'always' },
    },
  )
  const records = error ? undefined : data?.records
  const rows = useMemo(() => toRecordRows(records?.slice(0, limit)), [records, limit])
  const hasMore = !isPlaceholderData && (records?.length ?? 0) > limit

  const fields = useMemo(
    () => [
      { label: 'fields.lock_execution_id', value: executionId, doc_entry: 'trace.executionId' },
      {
        label: 'fields.lock_execution_authority',
        value: data?.execution_authority ?? authority,
        doc_entry: 'trace.executionAuthority',
      },
      {
        label: 'fields.lock_started_at',
        value: formatDateTime(execution?.started_at),
        doc_entry: 'trace.startedAt',
      },
      {
        label: 'fields.lock_workload',
        value: execution?.workload_id,
        doc_entry: 'trace.workload',
      },
      ...getExecutionFields(execution),
      { label: 'fields.lock_ordering', value: data?.ordering, doc_entry: 'trace.ordering' },
      {
        label: 'fields.lock_completeness',
        valueNode: data?.completeness ? <StatusBadge value={data.completeness} /> : null,
        doc_entry: 'trace.completeness',
      },
    ],
    [executionId, authority, execution, data, getExecutionFields],
  )

  return (
    <GluuLoader blocking={isFetching}>
      <nav className={classes.breadcrumb}>
        <Link to={ROUTES.JANS_LOCK_TRACE} className={classes.link}>
          {parentTitle}
        </Link>
        {` / ${executionId}`}
      </nav>
      <div className={classes.detailCard}>
        <div className={classes.detailFields}>
          <LockDetailGrid fields={fields} />
        </div>
        <GluuButton
          type="button"
          outlined
          onClick={() => navigateBack(ROUTES.JANS_LOCK_TRACE)}
          textColor={themeColors.fontColor}
          borderColor={themeColors.formFooter.cancel.borderColor}
        >
          <ChevronIcon width={ICON_SIZE.SM} height={ICON_SIZE.SM} direction="left" />
          {t('actions.lock_back_to_results')}
        </GluuButton>
      </div>
      <TraceRecordResults
        title={t('titles.lock_direct_records')}
        rows={rows}
        pagination={getPagination(rows.length, hasMore)}
        onPagingSizeSync={onPagingSizeSync}
        emptyMessage={t('messages.lock_trace_no_execution')}
        errorMessage={
          error && !isTraceNotFound(error)
            ? getTraceErrorMessage(error, t, TRACE_ERROR_CONTEXTS.execution)
            : undefined
        }
        onRetry={() => void refetch()}
      />
    </GluuLoader>
  )
}

export default TraceExecutionDetail
