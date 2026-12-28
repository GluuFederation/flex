import React, { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  getRequestLockTelemetryRecordsEventRangeQueryKey,
  useRequestLockTelemetryRecordsEventRange,
} from 'JansConfigApi'
import type { ColumnDef } from '@/components/GluuTable'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import GluuTabs from 'Routes/Apps/Gluu/GluuTabs'
import {
  getEntryRangeParams,
  getEntrySearchDefaults,
  getEntrySearchSchema,
  toTelemetryRows,
} from '../helper'
import { useLockSearch } from '../hooks/useLockSearch'
import { useLockListStyles } from '../hooks/useLockListStyles'
import type { LockTelemetryRow } from '../types'
import { DateBadge, LockBadge, StatusBadge } from './LockBadges'
import LockEntriesPage from './LockEntriesPage'
import LockKeyValuePanel from './LockKeyValuePanel'

const NARROW_COLUMN = 110

const LockTelemetryPage: React.FC = () => {
  const { t } = useTranslation()
  const { canRead } = usePermission(ADMIN_UI_RESOURCES.Lock)
  const { classes } = useLockListStyles()
  const { form, params, refresh, paging } = useLockSearch({
    getDefaults: getEntrySearchDefaults,
    getSchema: getEntrySearchSchema,
    toParams: getEntryRangeParams,
    getQueryKey: getRequestLockTelemetryRecordsEventRangeQueryKey,
  })
  const { data, isFetching, isError, refetch } = useRequestLockTelemetryRecordsEventRange(params, {
    query: { enabled: canRead, refetchOnMount: 'always' },
  })
  const rows = useMemo(() => toTelemetryRows(data), [data])

  const columns: ColumnDef<LockTelemetryRow>[] = useMemo(
    () => [
      {
        key: 'date',
        label: t('fields.created_date'),
        sortable: false,
        width: 150,
        render: (_value, { date }) => <DateBadge date={date} />,
      },
      { key: 'time', label: t('fields.lock_created_time'), sortable: false, width: 100 },
      { key: 'service', label: t('fields.lock_service'), sortable: false },
      {
        key: 'nodeName',
        label: t('fields.lock_node'),
        sortable: false,
        render: (_value, { nodeName }) => <span className={classes.breakableCell}>{nodeName}</span>,
      },
      {
        key: 'status',
        label: t('fields.status'),
        sortable: false,
        width: 120,
        render: (_value, { status }) => <StatusBadge value={status} />,
      },
      {
        key: 'intervalSecs',
        label: t('fields.lock_interval'),
        sortable: false,
        width: NARROW_COLUMN,
        render: (_value, { intervalSecs }) =>
          intervalSecs === undefined ? null : t('messages.lock_seconds', { total: intervalSecs }),
      },
      {
        key: 'policyStats',
        label: t('fields.lock_policy_stats'),
        sortable: false,
        width: NARROW_COLUMN,
        render: (_value, { policyStats }) => (
          <LockBadge>
            {t('messages.lock_policies_count', { count: Object.keys(policyStats).length })}
          </LockBadge>
        ),
      },
      {
        key: 'errorCounters',
        label: t('fields.lock_error_counters'),
        sortable: false,
        width: NARROW_COLUMN,
        render: (_value, { errorCounters }) => {
          const total = Object.values(errorCounters).reduce((sum, count) => sum + count, 0)
          return (
            <LockBadge tone={total > 0 ? 'error' : 'ok'}>
              {total > 0 ? t('messages.lock_errors_total', { total }) : t('options.none')}
            </LockBadge>
          )
        },
      },
      {
        key: 'operationalStats',
        label: t('fields.lock_operational_stats'),
        sortable: false,
        width: NARROW_COLUMN,
        render: (_value, { operationalStats }) => (
          <LockBadge>
            {t('messages.lock_metrics_count', { count: Object.keys(operationalStats).length })}
          </LockBadge>
        ),
      },
    ],
    [t, classes],
  )

  const renderExpandedRow = useCallback(
    (row: LockTelemetryRow) => {
      const panels = {
        policyStats: { label: 'fields.lock_policy_stats', valueLabel: 'fields.lock_evaluations' },
        errorCounters: { label: 'fields.lock_error_counters', valueLabel: 'fields.value' },
        operationalStats: { label: 'fields.lock_operational_stats', valueLabel: 'fields.value' },
      }
      const keys = ['policyStats', 'errorCounters', 'operationalStats'] as const
      return (
        <div className={classes.expandedContent}>
          <GluuTabs
            idPrefix={row.id}
            tabNames={keys.map((key) => ({
              id: key,
              name: `${t(panels[key].label)} (${Object.keys(row[key]).length})`,
            }))}
            tabToShow={(id) =>
              keys
                .filter((key) => key === id)
                .map((key) => (
                  <LockKeyValuePanel
                    key={key}
                    entries={row[key]}
                    valueLabel={panels[key].valueLabel}
                  />
                ))
            }
          />
        </div>
      )
    },
    [t, classes],
  )

  return (
    <LockEntriesPage<LockTelemetryRow>
      title={t('titles.lock_telemetry')}
      canRead={canRead}
      form={form}
      onRefresh={refresh}
      rows={rows}
      columns={columns}
      renderExpandedRow={renderExpandedRow}
      paging={paging}
      isFetching={isFetching}
      isError={isError}
      onRetry={refetch}
    />
  )
}

export default LockTelemetryPage
