import React, { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { keepPreviousData } from '@tanstack/react-query'
import { useInvestigateExecutions } from 'JansConfigApi'
import type { GluuDetailGridField } from '@/components/GluuDetailGrid'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import {
  TRACE_COLUMN_MIN_WIDTH,
  TRACE_ERROR_CONTEXTS,
  TRACE_ID_MAX_LENGTH,
  getNoMatchMessage,
  getTraceErrorMessage,
  isLastDays,
  toExecutionRows,
} from '../helper'
import { useExecutionFields } from '../hooks/useExecutionFields'
import type {
  ExecutionSearchBy,
  LockSearchField,
  TraceColumn,
  TraceExecutionRow,
  TraceExecutionsTabProps,
} from '../types'
import { CodeBadge, DateTimeCell, TextCell } from './LockBadges'
import LockDetailGrid from './LockDetailGrid'
import LockSearchCard from './LockSearchCard'
import TraceExecutionLink from './TraceExecutionLink'
import TraceResults from './TraceResults'

const SEARCH_BY: { value: ExecutionSearchBy; label: string }[] = [
  { value: 'person', label: 'options.lock_person' },
  { value: 'executionId', label: 'fields.lock_execution_id' },
]

const SEARCH_FIELDS: Record<ExecutionSearchBy, LockSearchField[]> = {
  person: [
    { name: 'personIssuer', label: 'fields.lock_person_issuer', required: true },
    { name: 'personSub', label: 'fields.lock_person_subject', required: true },
  ],
  executionId: [
    {
      name: 'executionId',
      label: 'fields.lock_execution_id',
      maxLength: TRACE_ID_MAX_LENGTH,
      required: true,
    },
    {
      name: 'executionAuthority',
      label: 'fields.lock_execution_authority',
      placeholder: 'placeholders.lock_only_if_id_not_unique',
      maxLength: TRACE_ID_MAX_LENGTH,
    },
  ],
}

const COLUMNS: TraceColumn<TraceExecutionRow>[] = [
  {
    key: 'date',
    label: 'fields.lock_started_at',
    width: TRACE_COLUMN_MIN_WIDTH,
    render: (_value, { date, time }) => <DateTimeCell date={date} time={time} />,
  },
  {
    key: 'executionId',
    label: 'fields.lock_execution',
    width: TRACE_COLUMN_MIN_WIDTH,
    render: (_value, { executionId, authority, execution }) => (
      <TraceExecutionLink executionId={executionId} authority={authority} execution={execution} />
    ),
  },
  {
    key: 'authority',
    label: 'fields.lock_authority',
    fromTableWidth: 975,
    doc_entry: 'trace.executionAuthority',
    render: (_value, { authority }) => <TextCell value={authority} />,
  },
  {
    key: 'workload',
    label: 'fields.lock_workload',
    fromTableWidth: 750,
    doc_entry: 'trace.workload',
    render: (_value, { workload }) => <TextCell value={workload} />,
  },
  {
    key: 'authentication',
    label: 'fields.authentication',
    fromTableWidth: 480,
    render: (_value, { authentication }) => <CodeBadge code={authentication} />,
  },
]

const TraceExecutionsTab = ({ canRead, search }: TraceExecutionsTabProps) => {
  const { t } = useTranslation()
  const { form, params, searched, cursorPage, getPagination } = search
  const { searchBy } = form.values
  const getExecutionFields = useExecutionFields()

  const { data, error, isFetching, isPlaceholderData, refetch } = useInvestigateExecutions(
    { ...params, ...cursorPage },
    { query: { enabled: canRead && searched, placeholderData: keepPreviousData } },
  )
  const rows = useMemo(() => toExecutionRows(data?.items), [data])
  const nextCursor = isPlaceholderData ? undefined : data?.next_cursor
  const pagination = useMemo(
    () => getPagination(rows.length, Boolean(nextCursor), nextCursor),
    [getPagination, rows.length, nextCursor],
  )

  const renderExpandedRow = useCallback(
    ({ execution }: TraceExecutionRow, hiddenFields: GluuDetailGridField[]) => (
      <LockDetailGrid fields={[...hiddenFields, ...getExecutionFields(execution)]} />
    ),
    [getExecutionFields],
  )

  return (
    <GluuLoader blocking={isFetching}>
      <LockSearchCard
        form={form}
        searchBy={{
          value: searchBy,
          options: SEARCH_BY,
          onChange: (value) => form.resetForm({ values: { ...form.values, searchBy: value } }),
        }}
        fields={SEARCH_FIELDS[searchBy]}
        showDates={searchBy !== 'executionId'}
        isDefaultRange={isLastDays}
        startDateLabel={t('fields.lock_from')}
        endDateLabel={t('fields.lock_to')}
        onRefresh={search.refresh}
        refreshDisabled={!searched}
        loading={isFetching}
      />
      <TraceResults<TraceExecutionRow>
        columns={COLUMNS}
        rows={rows}
        renderExpandedRow={renderExpandedRow}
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

export default TraceExecutionsTab
