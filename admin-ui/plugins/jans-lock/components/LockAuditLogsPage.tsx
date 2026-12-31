import React, { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  getRequestLockLogRecordsEventRangeQueryKey,
  useRequestLockLogRecordsEventRange,
} from 'JansConfigApi'
import { GluuDetailGrid, type GluuDetailGridField } from '@/components/GluuDetailGrid'
import { EMPTY_CELL_PLACEHOLDER, type ColumnDef } from '@/components/GluuTable'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import {
  formatDateTime,
  getEntrySearchDefaults,
  getEntrySearchSchema,
  getLogSearchParams,
  jansLockConstants,
  toLogRows,
} from '../helper'
import { useLockListStyles } from '../hooks/useLockListStyles'
import { useLockSearch } from '../hooks/useLockSearch'
import type { LockLogRow, LockSearchField } from '../types'
import { DateBadge, SeverityBadge, StatusBadge } from './LockBadges'
import LockEntriesPage from './LockEntriesPage'

const EXACT_MATCH = 'placeholders.lock_exact_match'
const EXPAND_COLUMN_WIDTH = 40
const SERIAL_COLUMN_WIDTH = 70

const SEARCH_FIELDS: LockSearchField[] = [
  {
    name: 'requestId',
    label: 'fields.lock_request_id',
    placeholder: EXACT_MATCH,
    maxLength: 64,
  },
  {
    name: 'policyStoreId',
    label: 'fields.lock_policy_store_id',
    placeholder: EXACT_MATCH,
    maxLength: 255,
  },
  {
    name: 'policyStoreVersion',
    label: 'fields.lock_policy_store_version',
    placeholder: EXACT_MATCH,
    maxLength: 255,
  },
]

const LockAuditLogsPage: React.FC = () => {
  const { t } = useTranslation()
  const { canRead } = usePermission(ADMIN_UI_RESOURCES.Lock)
  const { classes, cx } = useLockListStyles()
  const { form, params, refresh, paging } = useLockSearch({
    getDefaults: getEntrySearchDefaults,
    getSchema: getEntrySearchSchema,
    toParams: getLogSearchParams,
    getQueryKey: getRequestLockLogRecordsEventRangeQueryKey,
  })
  const { data, isFetching, isError, refetch } = useRequestLockLogRecordsEventRange(params, {
    query: { enabled: canRead, refetchOnMount: 'always' },
  })
  const rows = useMemo(() => toLogRows(data), [data])

  const columns: ColumnDef<LockLogRow>[] = useMemo(
    () => [
      { key: 'serial', label: '#', sortable: false, align: 'left', width: SERIAL_COLUMN_WIDTH },
      {
        key: 'decision',
        label: t('fields.lock_decision'),
        sortable: false,
        align: 'left',
        width: 120,
        render: (_value, { decision }) =>
          decision ? <StatusBadge value={decision} /> : EMPTY_CELL_PLACEHOLDER,
      },
      {
        key: 'logEntry',
        label: t('fields.log_entry'),
        sortable: false,
        align: 'left',
        width: 'auto',
        render: (_value, { date, time, logEntry }, _rowIndex, context) => (
          <div className={classes.logEntry}>
            <DateBadge date={date} />
            {time && <span>{time}</span>}
            <span className={cx(classes.logText, !context?.isExpanded && classes.oneLine)}>
              {logEntry || EMPTY_CELL_PLACEHOLDER}
            </span>
          </div>
        ),
      },
    ],
    [t, classes, cx],
  )

  const renderExpandedRow = useCallback(
    ({ entry }: LockLogRow) => {
      const context = Object.entries(entry.contextInformation ?? {})
      const fields: GluuDetailGridField[] = [
        {
          label: 'fields.lock_request_id',
          value: entry.requestId,
          doc_entry: 'auditLog.requestId',
        },
        {
          label: 'fields.lock_event_type',
          value: entry.eventType,
          doc_entry: 'auditLog.eventType',
        },
        {
          label: 'fields.lock_severity',
          valueNode: entry.severityLevel ? <SeverityBadge value={entry.severityLevel} /> : null,
          doc_entry: 'auditLog.severityLevel',
        },
        {
          label: 'fields.lock_principal',
          value: entry.principalId,
          doc_entry: 'auditLog.principalId',
        },
        { label: 'fields.client_id', value: entry.clientId, doc_entry: 'auditLog.clientId' },
        { label: 'fields.lock_jti', value: entry.jti, doc_entry: 'auditLog.jti' },
        { label: 'fields.lock_service', value: entry.service, doc_entry: 'auditLog.service' },
        { label: 'fields.lock_node', value: entry.nodeName, doc_entry: 'auditLog.nodeName' },
        {
          label: 'fields.lock_policy_store_id',
          value: entry.policyStoreId,
          doc_entry: 'auditLog.policyStoreId',
        },
        {
          label: 'fields.lock_policy_store_version',
          value: entry.policyStoreVersion,
          doc_entry: 'auditLog.policyStoreVersion',
        },
        {
          label: 'fields.created_date',
          value: formatDateTime(entry.creationDate),
          doc_entry: 'auditLog.creationDate',
        },
        {
          label: 'fields.lock_context_information',
          valueNode:
            context.length > 0 ? (
              <ul className={classes.contextList}>
                {context.map(([key, value]) => (
                  <li key={key}>{`${key}=${value}`}</li>
                ))}
              </ul>
            ) : null,
          doc_entry: 'auditLog.contextInformation',
          grow: true,
        },
      ]
      return (
        <GluuDetailGrid
          fields={fields.filter(({ value, valueNode }) => value || valueNode)}
          defaultDocCategory={jansLockConstants.DOC_CATEGORY}
        />
      )
    },
    [classes],
  )

  return (
    <LockEntriesPage<LockLogRow>
      title={t('titles.lock_audit_logs')}
      canRead={canRead}
      form={form}
      fields={SEARCH_FIELDS}
      onRefresh={refresh}
      rows={rows}
      columns={columns}
      renderExpandedRow={renderExpandedRow}
      expandColumnWidth={EXPAND_COLUMN_WIDTH}
      tableClassName={classes.auditTable}
      paging={paging}
      isFetching={isFetching}
      isError={isError}
      onRetry={refetch}
    />
  )
}

export default LockAuditLogsPage
