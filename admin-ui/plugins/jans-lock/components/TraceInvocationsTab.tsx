import React, { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { keepPreviousData } from '@tanstack/react-query'
import { useInvestigateInvocations } from 'JansConfigApi'
import type { ColumnDef } from '@/components/GluuTable'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import { TRACE_ERROR_CONTEXTS, getTraceErrorMessage, toInvocationRows } from '../helper'
import { useLockListStyles } from '../hooks/useLockListStyles'
import type { LockSearchField, TraceInvocationRow, TraceInvocationsTabProps } from '../types'
import { DateTimeCell, StatusBadge } from './LockBadges'
import LockSearchCard from './LockSearchCard'
import TraceExecutionLink from './TraceExecutionLink'
import TraceInvocationDetail from './TraceInvocationDetail'
import TraceResults from './TraceResults'

const SEARCH_FIELDS: LockSearchField[] = [
  { name: 'resourceType', label: 'fields.lock_resource_type', required: true },
  { name: 'resourceId', label: 'fields.lock_resource_id', required: true },
]

const TraceInvocationsTab = ({ canRead, search }: TraceInvocationsTabProps) => {
  const { t } = useTranslation()
  const { classes } = useLockListStyles()
  const { form, params, searched, cursorPage, getPagination } = search

  const { data, error, isFetching, isPlaceholderData, refetch } = useInvestigateInvocations(
    { ...params, ...cursorPage },
    { query: { enabled: canRead && searched, placeholderData: keepPreviousData } },
  )
  const rows = useMemo(() => toInvocationRows(data?.items), [data])
  const nextCursor = isPlaceholderData ? undefined : data?.next_cursor

  const columns: ColumnDef<TraceInvocationRow>[] = useMemo(() => {
    const textColumns = {
      action: 'fields.lock_action',
      workload: 'fields.lock_workload',
      initiator: 'fields.lock_initiator',
    }
    const statusColumns = {
      outcome: 'fields.lock_outcome',
      decision: 'fields.lock_decision',
      bootstrap: 'fields.lock_bootstrap',
      authentication: 'fields.authentication',
    }
    const getTextColumn = (key: keyof typeof textColumns): ColumnDef<TraceInvocationRow> => ({
      key,
      label: t(textColumns[key]),
      sortable: false,
      render: (_value, row) => <span className={classes.breakableCell}>{row[key]}</span>,
    })
    const getStatusColumn = (key: keyof typeof statusColumns): ColumnDef<TraceInvocationRow> => ({
      key,
      label: t(statusColumns[key]),
      sortable: false,
      render: (_value, row) => <StatusBadge value={row[key]} />,
    })
    return [
      {
        key: 'date',
        label: t('fields.lock_invoked_at'),
        sortable: false,
        width: 150,
        render: (_value, { date, time }) => <DateTimeCell date={date} time={time} />,
      },
      getTextColumn('action'),
      getStatusColumn('outcome'),
      getTextColumn('workload'),
      {
        key: 'executionId',
        label: t('fields.lock_execution'),
        sortable: false,
        render: (_value, { executionId, invocation }) => (
          <TraceExecutionLink
            executionId={executionId}
            authority={invocation.execution_authority}
          />
        ),
      },
      getTextColumn('initiator'),
      getStatusColumn('decision'),
      getStatusColumn('bootstrap'),
      getStatusColumn('authentication'),
    ]
  }, [t, classes])

  const renderExpandedRow = useCallback(
    ({ invocation }: TraceInvocationRow) => <TraceInvocationDetail invocation={invocation} />,
    [],
  )

  return (
    <GluuLoader blocking={isFetching}>
      <LockSearchCard
        form={form}
        fields={SEARCH_FIELDS}
        datesInPopup={false}
        startDateLabel={t('fields.lock_from')}
        endDateLabel={t('fields.lock_to')}
        onRefresh={search.refresh}
        refreshDisabled={!searched}
        loading={isFetching}
      />
      <TraceResults<TraceInvocationRow>
        columns={columns}
        rows={rows}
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

export default TraceInvocationsTab
