import React, { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import {
  getRequestLockHealthRecordsEventRangeQueryKey,
  requestLockHealthRecordsEventRange,
} from 'JansConfigApi'
import { EMPTY_CELL_PLACEHOLDER, GluuTable, type ColumnDef } from '@/components/GluuTable'
import { STATUS_LABEL_KEYS, type ServiceStatusValue } from '@/constants'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import { REGEX_SEPARATOR_CHARS } from '@/utils/regex'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import {
  HEALTH_REPORT_LIMIT,
  filterNodeHealth,
  getEntrySearchDefaults,
  getEntrySearchSchema,
  getRecentReportParams,
  toNodeHealth,
} from '../helper'
import { useLockListStyles } from '../hooks/useLockListStyles'
import { useLockSearch } from '../hooks/useLockSearch'
import { useNodeColumns } from '../hooks/useNodeColumns'
import type { LockComponentStatus, LockNodeHealth, LockSearchField, LockTone } from '../types'
import { LockBadge, StatusBadge } from './LockBadges'
import LockEntriesPage from './LockEntriesPage'

const STATUS_COLUMN_WIDTH = 130
const COMPONENTS_COLUMN_WIDTH = 260

const STATUS_TONES: Record<ServiceStatusValue, LockTone> = {
  up: 'ok',
  degraded: 'warning',
  down: 'error',
  unknown: 'plain',
}

const SEARCH_FIELDS: LockSearchField[] = [
  {
    name: 'pattern',
    label: 'fields.lock_nodes',
    placeholder: 'placeholders.lock_search_nodes',
    maxLength: 255,
    withIcon: true,
  },
]

const getQueryKey = () => getRequestLockHealthRecordsEventRangeQueryKey()

const getComponentKey = ({ component }: LockComponentStatus) => component

const LockHealthPage: React.FC = () => {
  const { t } = useTranslation()
  const { canRead } = usePermission(ADMIN_UI_RESOURCES.Lock)
  const { classes, cx } = useLockListStyles()
  const { form, refresh, paging } = useLockSearch({
    getDefaults: getEntrySearchDefaults,
    getSchema: getEntrySearchSchema,
    toParams: getRecentReportParams,
    getQueryKey,
  })
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: getQueryKey(),
    queryFn: ({ signal }) =>
      requestLockHealthRecordsEventRange(getRecentReportParams(), undefined, signal),
    enabled: canRead,
    refetchOnMount: 'always',
  })
  const { pattern } = form.initialValues
  const nodes = useMemo(() => toNodeHealth(data), [data])
  const rows = useMemo(
    () => filterNodeHealth(nodes, pattern, (status) => t(STATUS_LABEL_KEYS[status])),
    [nodes, pattern, t],
  )

  const nodeColumns = useNodeColumns()
  const columns: ColumnDef<LockNodeHealth>[] = useMemo(
    () => [
      ...nodeColumns,
      {
        key: 'status',
        label: t('fields.status'),
        sortable: false,
        width: STATUS_COLUMN_WIDTH,
        render: (_value, { status }) => (
          <LockBadge tone={STATUS_TONES[status]}>{t(STATUS_LABEL_KEYS[status])}</LockBadge>
        ),
      },
      {
        key: 'components',
        label: t('fields.lock_components'),
        sortable: false,
        width: COMPONENTS_COLUMN_WIDTH,
        render: (_value, { components, notOkCount }) =>
          components.length > 0 ? (
            <div className={classes.componentCounts}>
              <LockBadge tone="plain" wrap={false}>
                {t('messages.lock_components_count', { count: components.length })}
              </LockBadge>
              <LockBadge tone={notOkCount > 0 ? 'error' : 'ok'} wrap={false}>
                {notOkCount > 0
                  ? t('messages.lock_not_ok_total', { total: notOkCount })
                  : t('messages.lock_all_ok')}
              </LockBadge>
            </div>
          ) : (
            EMPTY_CELL_PLACEHOLDER
          ),
      },
    ],
    [t, classes, nodeColumns],
  )

  const componentColumns: ColumnDef<LockComponentStatus>[] = useMemo(
    () => [
      {
        key: 'component',
        label: t('fields.lock_component'),
        sortable: false,
        render: (_value, { component }) => (
          <span className={cx(classes.breakableCell, classes.halfCell, classes.componentName)}>
            {component.split(REGEX_SEPARATOR_CHARS).join(' ')}
          </span>
        ),
      },
      {
        key: 'state',
        label: t('fields.status'),
        sortable: false,
        render: (_value, { state }) => (
          <div className={classes.halfCell}>
            {state ? <StatusBadge value={state} /> : EMPTY_CELL_PLACEHOLDER}
          </div>
        ),
      },
    ],
    [t, classes, cx],
  )

  const renderExpandedRow = useCallback(
    ({ components }: LockNodeHealth) => (
      <div className={classes.expandedArea}>
        <div className={classes.expandedContent}>
          {components.length > 0 ? (
            <div className={classes.panel}>
              <GluuTable<LockComponentStatus>
                columns={componentColumns}
                data={components}
                getRowKey={getComponentKey}
              />
            </div>
          ) : (
            <GluuText variant="p" disableThemeColor className={classes.emptyPanel}>
              {t('messages.lock_no_component_statuses')}
            </GluuText>
          )}
        </div>
      </div>
    ),
    [t, classes, componentColumns],
  )

  return (
    <LockEntriesPage<LockNodeHealth>
      title={t('titles.lock_health')}
      canRead={canRead}
      form={form}
      fields={SEARCH_FIELDS}
      showDates={false}
      onRefresh={refresh}
      rows={rows}
      loadedCount={data?.length}
      limit={HEALTH_REPORT_LIMIT}
      limitMessage={t('messages.lock_health_incomplete')}
      emptyMessage={nodes.length === 0 ? t('messages.lock_health_no_reports') : undefined}
      columns={columns}
      renderExpandedRow={renderExpandedRow}
      paging={paging}
      isFetching={isFetching}
      isError={isError}
      onRetry={refetch}
    />
  )
}

export default LockHealthPage
