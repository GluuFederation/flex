import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { keepPreviousData } from '@tanstack/react-query'
import { useInvestigateInvocations } from 'JansConfigApi'
import { EMPTY_CELL_PLACEHOLDER } from '@/components/GluuTable'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import {
  TRACE_COLUMN_MIN_WIDTH,
  TRACE_ERROR_CONTEXTS,
  getLinksTone,
  getNoMatchMessage,
  getTraceErrorMessage,
  getUnresolvedLinks,
  isLastDays,
  toInvocationRows,
} from '../helper'
import type {
  LockSearchField,
  TraceColumn,
  TraceInvocationRow,
  TraceInvocationsTabProps,
  TraceLinkRow,
  TraceResultsProps,
} from '../types'
import { CodeBadge, DateTimeCell, LockBadge, TextCell } from './LockBadges'
import LockSearchCard from './LockSearchCard'
import TraceExecutionLink from './TraceExecutionLink'
import TraceInvocationDetail from './TraceInvocationDetail'
import TraceResults from './TraceResults'

const SEARCH_FIELDS: LockSearchField[] = [
  { name: 'resourceType', label: 'fields.lock_resource_type', required: true },
  { name: 'resourceId', label: 'fields.lock_resource_id', required: true },
]

const LinksBadge = ({ links }: { links: TraceLinkRow[] }) => {
  const { t } = useTranslation()
  if (links.length === 0) return EMPTY_CELL_PLACEHOLDER
  const count = getUnresolvedLinks(links).length
  return (
    <LockBadge tone={getLinksTone(links)}>
      {count > 0
        ? t('messages.lock_links_unresolved', { count })
        : t('messages.lock_links_resolved')}
    </LockBadge>
  )
}

const COLUMNS: TraceColumn<TraceInvocationRow>[] = [
  {
    key: 'date',
    label: 'fields.lock_invoked_at',
    width: TRACE_COLUMN_MIN_WIDTH,
    render: (_value, { date, time }) => <DateTimeCell date={date} time={time} />,
  },
  {
    key: 'action',
    label: 'fields.lock_action',
    width: 60,
    render: (_value, { action }) => <TextCell value={action} />,
  },
  {
    key: 'outcome',
    label: 'fields.lock_outcome',
    fromTableWidth: 280,
    doc_entry: 'trace.outcome',
    render: (_value, { outcome }) => <CodeBadge code={outcome} />,
  },
  {
    key: 'workload',
    label: 'fields.lock_workload',
    fromTableWidth: 815,
    render: (_value, { workload }) => <TextCell value={workload} />,
  },
  {
    key: 'executionId',
    label: 'fields.lock_execution',
    fromTableWidth: 655,
    doc_entry: 'trace.executionId',
    render: (_value, { executionId, invocation }) => (
      <TraceExecutionLink executionId={executionId} authority={invocation.execution_authority} />
    ),
  },
  {
    key: 'initiator',
    label: 'fields.lock_initiator',
    fromTableWidth: 730,
    doc_entry: 'trace.startedBy',
    render: (_value, { initiator }) => <TextCell value={initiator} />,
  },
  {
    key: 'links',
    label: 'fields.lock_links',
    fromTableWidth: 400,
    render: (_value, { links }) => <LinksBadge links={links} />,
  },
]

const renderInvocation: TraceResultsProps<TraceInvocationRow>['renderExpandedRow'] = (
  { invocation, links },
  hiddenFields,
) => <TraceInvocationDetail invocation={invocation} links={links} hiddenFields={hiddenFields} />

const TraceInvocationsTab = ({ canRead, search }: TraceInvocationsTabProps) => {
  const { t } = useTranslation()
  const { form, params, searched, cursorPage, getPagination } = search

  const { data, error, isFetching, isPlaceholderData, refetch } = useInvestigateInvocations(
    { ...params, ...cursorPage },
    { query: { enabled: canRead && searched, placeholderData: keepPreviousData } },
  )
  const rows = useMemo(() => toInvocationRows(data?.items), [data])
  const nextCursor = isPlaceholderData ? undefined : data?.next_cursor
  const pagination = useMemo(
    () => getPagination(rows.length, Boolean(nextCursor), nextCursor),
    [getPagination, rows.length, nextCursor],
  )

  return (
    <GluuLoader blocking={isFetching}>
      <LockSearchCard
        form={form}
        fields={SEARCH_FIELDS}
        isDefaultRange={isLastDays}
        startDateLabel={t('fields.lock_from')}
        endDateLabel={t('fields.lock_to')}
        onRefresh={search.refresh}
        refreshDisabled={!searched}
        loading={isFetching}
      />
      <TraceResults<TraceInvocationRow>
        columns={COLUMNS}
        rows={rows}
        renderExpandedRow={renderInvocation}
        pagination={pagination}
        onPagingSizeSync={search.onPagingSizeSync}
        emptyMessage={
          searched ? getNoMatchMessage(t, params.from, params.to) : t('messages.lock_trace_start')
        }
        errorMessage={
          error ? getTraceErrorMessage(error, t, TRACE_ERROR_CONTEXTS.investigation) : undefined
        }
        onRetry={refetch}
      />
    </GluuLoader>
  )
}

export default TraceInvocationsTab
