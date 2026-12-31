import React, { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  getRequestLockTelemetryRecordsEventRangeQueryKey,
  useRequestLockTelemetryRecordsEventRange,
} from 'JansConfigApi'
import { EMPTY_CELL_PLACEHOLDER, type ColumnDef } from '@/components/GluuTable'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import GluuTabs from 'Routes/Apps/Gluu/GluuTabs'
import {
  filterTelemetryRows,
  getEntryRangeParams,
  getEntrySearchDefaults,
  getEntrySearchSchema,
  sumValues,
  toTelemetryRows,
} from '../helper'
import { useLockSearch } from '../hooks/useLockSearch'
import { useLockListStyles } from '../hooks/useLockListStyles'
import { useNodeColumns } from '../hooks/useNodeColumns'
import type { LockCounterPanel, LockSearchField, LockTelemetryRow } from '../types'
import { LockBadge, StatusBadge } from './LockBadges'
import LockEntriesPage from './LockEntriesPage'
import LockKeyValuePanel from './LockKeyValuePanel'

const COUNT_COLUMN_WIDTH = 140

const SEARCH_FIELDS: LockSearchField[] = [
  {
    name: 'pattern',
    label: 'fields.search',
    placeholder: 'placeholders.lock_search_telemetry',
    maxLength: 255,
    withIcon: true,
  },
]

const PANELS: LockCounterPanel[] = [
  {
    id: 'policyStats',
    label: 'fields.lock_policy_stats',
    keyLabel: 'fields.lock_key',
    valueLabel: 'fields.lock_evaluations',
    filterPlaceholder: 'placeholders.lock_filter_policies',
    emptyMessage: 'messages.lock_no_policy_stats',
  },
  {
    id: 'errorCounters',
    label: 'fields.lock_error_counters',
    keyLabel: 'fields.lock_key',
    valueLabel: 'fields.lock_count',
    filterPlaceholder: 'placeholders.lock_filter_errors',
    emptyMessage: 'messages.lock_no_errors',
    detail: 'share',
  },
  {
    id: 'operationalStats',
    label: 'fields.lock_operational_stats',
    keyLabel: 'fields.metric',
    valueLabel: 'fields.value',
    filterPlaceholder: 'placeholders.lock_filter_metrics',
    emptyMessage: 'messages.lock_no_operational_stats',
    detail: 'category',
  },
]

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
  const { pattern } = form.initialValues
  const loadedRows = useMemo(() => toTelemetryRows(data), [data])
  const rows = useMemo(() => filterTelemetryRows(loadedRows, pattern), [loadedRows, pattern])

  const nodeColumns = useNodeColumns()
  const columns: ColumnDef<LockTelemetryRow>[] = useMemo(
    () => [
      ...nodeColumns,
      {
        key: 'status',
        label: t('fields.status'),
        sortable: false,
        width: 105,
        render: (_value, { status }) =>
          status ? <StatusBadge value={status} /> : EMPTY_CELL_PLACEHOLDER,
      },
      {
        key: 'intervalSecs',
        label: t('fields.lock_interval'),
        sortable: false,
        width: 90,
        render: (_value, { intervalSecs }) =>
          intervalSecs === undefined
            ? EMPTY_CELL_PLACEHOLDER
            : t('messages.lock_seconds', { total: intervalSecs }),
      },
      {
        key: 'policyStats',
        label: t('fields.lock_policy_stats'),
        sortable: false,
        width: COUNT_COLUMN_WIDTH,
        render: (_value, { policyStats }) => (
          <LockBadge tone="plain">
            {t('messages.lock_policies_count', { count: Object.keys(policyStats).length })}
          </LockBadge>
        ),
      },
      {
        key: 'errorCounters',
        label: t('fields.lock_error_counters'),
        sortable: false,
        width: COUNT_COLUMN_WIDTH,
        render: (_value, { errorCounters }) => {
          const total = sumValues(Object.values(errorCounters))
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
        width: COUNT_COLUMN_WIDTH,
        render: (_value, { operationalStats }) => (
          <LockBadge tone="plain">
            {t('messages.lock_metrics_count', { count: Object.keys(operationalStats).length })}
          </LockBadge>
        ),
      },
    ],
    [t, nodeColumns],
  )

  const renderExpandedRow = useCallback(
    (row: LockTelemetryRow) => (
      <div className={classes.expandedArea}>
        <div className={classes.expandedContent}>
          <GluuTabs
            idPrefix={row.id}
            tabNames={PANELS.map(({ id, label }) => ({
              id,
              name: `${t(label)} (${Object.keys(row[id]).length})`,
            }))}
            tabToShow={(tabId) => {
              const panel = PANELS.find(({ id }) => id === tabId)
              return panel ? (
                <LockKeyValuePanel key={panel.id} entries={row[panel.id]} {...panel} />
              ) : null
            }}
          />
        </div>
      </div>
    ),
    [t, classes],
  )

  return (
    <LockEntriesPage<LockTelemetryRow>
      title={t('titles.lock_telemetry')}
      canRead={canRead}
      form={form}
      fields={SEARCH_FIELDS}
      datesInPopup={false}
      onRefresh={refresh}
      rows={rows}
      loadedCount={loadedRows.length}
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
