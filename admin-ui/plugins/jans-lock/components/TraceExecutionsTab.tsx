import React, { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { keepPreviousData } from '@tanstack/react-query'
import { useInvestigateExecutions } from 'JansConfigApi'
import { ROW_ACTION_KIND, type ActionDef, type ColumnDef } from '@/components/GluuTable'
import { VisibilityOutlined } from '@/components/icons'
import { useAppNavigation } from '@/helpers/navigation'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import {
  TRACE_ERROR_CONTEXTS,
  getExecutionRoute,
  getTraceErrorMessage,
  toExecutionRows,
} from '../helper'
import { useLockListStyles } from '../hooks/useLockListStyles'
import { useExecutionFields } from '../hooks/useExecutionFields'
import type {
  ExecutionSearchBy,
  LockSearchField,
  TraceExecutionRow,
  TraceExecutionsTabProps,
} from '../types'
import { DateTimeCell, StatusBadge } from './LockBadges'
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
    { name: 'executionId', label: 'fields.lock_execution_id', required: true },
    {
      name: 'executionAuthority',
      label: 'fields.lock_execution_authority',
      placeholder: 'placeholders.lock_only_if_id_not_unique',
    },
  ],
}

const WORKLOAD_COLUMN_MIN_WIDTH = 200

const TraceExecutionsTab = ({ canRead, search }: TraceExecutionsTabProps) => {
  const { t } = useTranslation()
  const { classes } = useLockListStyles()
  const { navigateToRoute } = useAppNavigation()
  const { form, params, searched, cursorPage, getPagination } = search
  const { searchBy } = form.values
  const getExecutionFields = useExecutionFields()

  const { data, error, isFetching, isPlaceholderData, refetch } = useInvestigateExecutions(
    { ...params, ...cursorPage },
    { query: { enabled: canRead && searched, placeholderData: keepPreviousData } },
  )
  const rows = useMemo(() => toExecutionRows(data?.items), [data])
  const nextCursor = isPlaceholderData ? undefined : data?.next_cursor

  const columns: ColumnDef<TraceExecutionRow>[] = useMemo(
    () => [
      {
        key: 'date',
        label: t('fields.lock_started_at'),
        sortable: false,
        width: 150,
        render: (_value, { date, time }) => <DateTimeCell date={date} time={time} />,
      },
      {
        key: 'executionId',
        label: t('fields.lock_execution_id'),
        sortable: false,
        render: (_value, { execution }) => (
          <TraceExecutionLink
            executionId={execution.trace_execution_id}
            authority={execution.execution_authority}
            execution={execution}
          />
        ),
      },
      {
        key: 'authority',
        label: t('fields.lock_authority'),
        sortable: false,
        render: (_value, { authority }) => (
          <span className={classes.breakableCell}>{authority}</span>
        ),
      },
      {
        key: 'workload',
        label: t('fields.lock_workload'),
        sortable: false,
        minWidth: WORKLOAD_COLUMN_MIN_WIDTH,
        render: (_value, { workload }) => <span className={classes.breakableCell}>{workload}</span>,
      },
      {
        key: 'authentication',
        label: t('fields.authentication'),
        sortable: false,
        width: 150,
        render: (_value, { authentication }) => <StatusBadge value={authentication} />,
      },
    ],
    [t, classes],
  )

  const actions: ActionDef<TraceExecutionRow>[] = useMemo(
    () => [
      {
        kind: ROW_ACTION_KIND.VIEW,
        icon: <VisibilityOutlined className={classes.actionIcon} />,
        tooltip: t('actions.lock_open_execution'),
        id: 'openExecution',
        show: ({ executionId }) => Boolean(executionId),
        onClick: ({ executionId, authority, execution }) =>
          navigateToRoute(getExecutionRoute(executionId, authority), { state: { execution } }),
      },
    ],
    [t, classes, navigateToRoute],
  )

  const renderExpandedRow = useCallback(
    ({ execution }: TraceExecutionRow) => <LockDetailGrid fields={getExecutionFields(execution)} />,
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
        datesInPopup={false}
        startDateLabel={t('fields.lock_from')}
        endDateLabel={t('fields.lock_to')}
        onRefresh={search.refresh}
        refreshDisabled={!searched}
        loading={isFetching}
      />
      <TraceResults<TraceExecutionRow>
        columns={columns}
        rows={rows}
        actions={actions}
        renderExpandedRow={renderExpandedRow}
        pagination={getPagination(rows.length, Boolean(nextCursor), nextCursor)}
        onPagingSizeSync={search.onPagingSizeSync}
        emptyMessage={t(searched ? 'messages.lock_trace_no_match' : 'messages.lock_trace_start')}
        errorMessage={
          error ? getTraceErrorMessage(error, t, TRACE_ERROR_CONTEXTS.investigation) : undefined
        }
        onRetry={() => void refetch()}
      />
    </GluuLoader>
  )
}

export default TraceExecutionsTab
