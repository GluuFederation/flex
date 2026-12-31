import React, { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Link from '@mui/material/Link'
import {
  getRequestLockTelemetryRecordsEventRangeQueryKey,
  useRequestLockTelemetryRecordsEventRange,
} from 'JansConfigApi'
import { EMPTY_CELL_PLACEHOLDER, type ColumnDef } from '@/components/GluuTable'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import GluuTabs from 'Routes/Apps/Gluu/GluuTabs'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import GluuViewDetailModal from 'Routes/Apps/Gluu/GluuViewDetailsModal'
import {
  getEntryRangeParams,
  getEntrySearchDefaults,
  getEntrySearchSchema,
  toTelemetryRows,
} from '../helper'
import { useLockSearch } from '../hooks/useLockSearch'
import { useLockListStyles } from '../hooks/useLockListStyles'
import type { LockTelemetryRow, LockTelemetryView } from '../types'
import { StatusBadge } from './LockBadges'
import LockEntriesPage from './LockEntriesPage'
import LockKeyValuePanel from './LockKeyValuePanel'

const NARROW_COLUMN = 96

const PANELS = [
  {
    id: 'policyStats',
    label: 'fields.lock_policy_stats',
    valueLabel: 'fields.lock_evaluations',
    emptyMessage: 'messages.lock_no_policy_stats',
  },
  {
    id: 'errorCounters',
    label: 'fields.lock_error_counters',
    valueLabel: 'fields.value',
    emptyMessage: 'messages.lock_no_errors',
  },
  {
    id: 'operationalStats',
    label: 'fields.lock_operational_stats',
    valueLabel: 'fields.value',
    emptyMessage: 'messages.lock_no_operational_stats',
  },
] as const

const LockTelemetryPage: React.FC = () => {
  const { t } = useTranslation()
  const { canRead } = usePermission(ADMIN_UI_RESOURCES.Lock)
  const { classes, cx } = useLockListStyles()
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
  const [viewed, setViewed] = useState<LockTelemetryView | null>(null)

  const renderCount = useCallback(
    (row: LockTelemetryRow, panelId: LockTelemetryView['panelId']) => {
      const count = Object.keys(row[panelId]).length
      return count > 0 ? (
        <Link
          component="button"
          onClick={() => setViewed({ row, panelId, openedAt: Date.now() })}
          className={cx(classes.count, classes.countLink)}
        >
          {count}
        </Link>
      ) : (
        <span className={classes.count}>{count}</span>
      )
    },
    [classes, cx],
  )

  const columns: ColumnDef<LockTelemetryRow>[] = useMemo(
    () => [
      { key: 'service', label: t('fields.lock_service'), sortable: false },
      {
        key: 'nodeName',
        label: t('fields.lock_node'),
        sortable: false,
        render: (_value, { nodeName }) => (
          <span className={classes.breakableCell}>{nodeName || EMPTY_CELL_PLACEHOLDER}</span>
        ),
      },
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
        width: NARROW_COLUMN,
        render: (_value, { intervalSecs }) =>
          intervalSecs === undefined
            ? EMPTY_CELL_PLACEHOLDER
            : t('messages.lock_seconds', { total: intervalSecs }),
      },
      {
        key: 'policyStats',
        label: t('fields.lock_policy_stats'),
        sortable: false,
        width: NARROW_COLUMN,
        render: (_value, row) => renderCount(row, 'policyStats'),
      },
      {
        key: 'errorCounters',
        label: t('fields.lock_error_counters'),
        sortable: false,
        width: NARROW_COLUMN,
        render: (_value, row) => renderCount(row, 'errorCounters'),
      },
      {
        key: 'operationalStats',
        label: t('fields.lock_operational_stats'),
        sortable: false,
        width: NARROW_COLUMN,
        render: (_value, row) => renderCount(row, 'operationalStats'),
      },
    ],
    [t, classes, renderCount],
  )

  const renderPanel = useCallback(
    (tabId: string) => {
      const panel = PANELS.find(({ id }) => id === tabId)
      return panel && viewed ? (
        <LockKeyValuePanel
          key={panel.id}
          entries={viewed.row[panel.id]}
          valueLabel={panel.valueLabel}
          emptyMessage={panel.emptyMessage}
        />
      ) : null
    },
    [viewed],
  )

  return (
    <>
      <LockEntriesPage<LockTelemetryRow>
        title={t('titles.lock_telemetry')}
        canRead={canRead}
        form={form}
        onRefresh={refresh}
        rows={rows}
        columns={columns}
        paging={paging}
        isFetching={isFetching}
        isError={isError}
        onRetry={refetch}
      />
      {viewed && (
        <GluuViewDetailModal
          isOpen
          handleClose={() => setViewed(null)}
          title={`${viewed.row.service} · ${viewed.row.nodeName}`}
          contentStyle={{ maxHeight: '76vh' }}
          hideFooter
        >
          <GluuText variant="p" disableThemeColor className={classes.dialogSubtitle}>
            {viewed.row.date} {viewed.row.time}
          </GluuText>
          <div className={classes.dialogTabs}>
            <GluuTabs
              idPrefix={`${viewed.row.id}-${viewed.openedAt}`}
              defaultTab={PANELS.findIndex(({ id }) => id === viewed.panelId)}
              tabNames={PANELS.map(({ id, label }) => ({
                id,
                name: `${t(label)} (${Object.keys(viewed.row[id]).length})`,
              }))}
              tabToShow={renderPanel}
            />
          </div>
        </GluuViewDetailModal>
      )}
    </>
  )
}

export default LockTelemetryPage
