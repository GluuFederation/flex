import React, { useCallback, useEffect, useMemo, useState } from 'react'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTranslation } from 'react-i18next'
import { Add, DeleteOutlined, Edit } from '@/components/icons'
import { GluuSearchToolbar } from '@/components/GluuSearchToolbar'
import { GluuTable, COLUMN_WIDTHS, ROW_ACTION_KIND } from '@/components/GluuTable'
import type { ActionDef, ColumnDef } from '@/components/GluuTable'
import GluuCommitDialog from 'Routes/Apps/Gluu/GluuCommitDialog'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'
import SetTitle from 'Utils/SetTitle'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import { MOBILE_MEDIA_QUERY, TOOLBAR, adminUiFeatures } from '@/constants'
import { ROUTES, useAppNavigation } from '@/helpers/navigation'
import { usePaginationState } from '@/utils/pagingUtils'
import { filterPolicySources, isHttpsUri } from '../helper'
import { useLockListStyles } from '../hooks/useLockListStyles'
import { usePagedRows } from '../hooks/usePagedRows'
import { usePolicySources } from '../hooks/usePolicySources'
import type { LockPolicySource } from '../types'
import { LockBadge, TextCell } from './LockBadges'

const ALL = 'all'

const LockPolicyStoresPage: React.FC = () => {
  const { t } = useTranslation()
  const { canRead, canWrite } = usePermission(ADMIN_UI_RESOURCES.Lock)
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
  const canEdit = canWrite && !isMobile
  const { navigateToRoute } = useAppNavigation()
  const { classes } = useLockListStyles()

  const paging = usePaginationState()
  const { setPageNumber, onPagingSizeSync } = paging
  const [pattern, setPattern] = useState('')
  const [status, setStatus] = useState(ALL)
  const [removing, setRemoving] = useState<LockPolicySource | null>(null)

  const { sources, isFetching, isError, refetch, refresh, removePolicySource, isBusy } =
    usePolicySources(canRead)

  SetTitle(t('titles.lock_policy_stores'))

  useEffect(() => {
    if (!canEdit) setRemoving(null)
  }, [canEdit])

  const filteredSources = useMemo(
    () => (isError ? [] : filterPolicySources(sources, pattern, status)),
    [isError, sources, pattern, status],
  )
  const { pageRows, pagination } = usePagedRows(filteredSources, paging)

  const handleSearch = useCallback(
    (value: string) => {
      setPattern(value)
      setPageNumber(0)
    },
    [setPageNumber],
  )

  const handleStatusChange = useCallback(
    (value: string) => {
      setStatus(value)
      setPageNumber(0)
    },
    [setPageNumber],
  )

  const handleRefresh = useCallback(() => {
    setPattern('')
    setStatus(ALL)
    setPageNumber(0)
    refresh()
  }, [refresh, setPageNumber])

  const closeDialog = useCallback(() => setRemoving(null), [])

  const handleRemove = useCallback(
    async (message: string) => {
      if (!removing) return
      await removePolicySource(removing, message)
      setRemoving(null)
    },
    [removing, removePolicySource],
  )

  const columns: ColumnDef<LockPolicySource>[] = useMemo(
    () => [
      {
        key: 'policyStoreUri',
        label: t('fields.lock_policy_store_uri'),
        sortable: !isMobile,
        render: (_value, { policyStoreUri }) => <TextCell value={policyStoreUri} />,
      },
      {
        key: 'enabled',
        label: t('fields.enabled'),
        sortable: !isMobile,
        width: COLUMN_WIDTHS.PILL_SINGLE_SHORT,
        render: (_value, { enabled }) => (
          <LockBadge tone={enabled ? 'ok' : 'plain'}>
            {t(enabled ? 'options.yes' : 'options.no')}
          </LockBadge>
        ),
      },
    ],
    [t, isMobile],
  )

  const actions: ActionDef<LockPolicySource>[] = useMemo(
    () =>
      canEdit
        ? [
            {
              kind: ROW_ACTION_KIND.EDIT,
              icon: <Edit className={classes.actionIcon} />,
              tooltip: t('actions.edit'),
              show: ({ policyStoreUri }) => isHttpsUri(policyStoreUri),
              onClick: (source) =>
                navigateToRoute(ROUTES.JANS_LOCK_POLICY_STORES_EDIT, { state: { source } }),
            },
            {
              kind: ROW_ACTION_KIND.DELETE,
              icon: <DeleteOutlined className={classes.actionIcon} />,
              tooltip: t('actions.delete'),
              onClick: setRemoving,
            },
          ]
        : [],
    [canEdit, classes, t, navigateToRoute],
  )

  const filters = useMemo(
    () => [
      {
        key: 'status',
        label: `${t('fields.status')}:`,
        value: status,
        options: [
          { value: ALL, label: t('options.all') },
          { value: 'enabled', label: t('options.enabled') },
          { value: 'disabled', label: t('options.disabled') },
        ],
        onChange: handleStatusChange,
        width: TOOLBAR.CONTROL_WIDTH,
        defaultValue: ALL,
      },
    ],
    [t, status, handleStatusChange],
  )

  const primaryAction = useMemo(
    () =>
      canEdit
        ? {
            label: t('actions.lock_add_policy_source'),
            icon: <Add className={classes.addIcon} />,
            onClick: () => navigateToRoute(ROUTES.JANS_LOCK_POLICY_STORES_ADD),
          }
        : undefined,
    [canEdit, classes, t, navigateToRoute],
  )

  const getRowKey = useCallback(
    ({ policyStoreUri }: LockPolicySource, index: number) => `${policyStoreUri}-${index}`,
    [],
  )

  return (
    <GluuLoader blocking={isFetching || isBusy}>
      <div className={classes.page}>
        <GluuViewWrapper canShow={canRead}>
          <GluuText variant="h1" className={classes.mobilePageTitle}>
            {t('titles.lock_policy_stores')}
          </GluuText>
          <div className={classes.searchCard}>
            <GluuSearchToolbar
              searchLabel={`${t('fields.pattern')}:`}
              searchPlaceholder={t('placeholders.search_lock_policy_store_uri')}
              searchValue={pattern}
              searchOnType
              onSearch={handleSearch}
              filters={filters}
              onRefresh={handleRefresh}
              refreshLoading={isFetching}
              primaryAction={primaryAction}
            />
          </div>
          <div className={classes.tableCard}>
            <GluuTable<LockPolicySource>
              columns={columns}
              data={pageRows}
              actions={actions}
              pagination={pagination}
              onPagingSizeSync={onPagingSizeSync}
              getRowKey={getRowKey}
              tableClassName={isMobile ? classes.compactTable : undefined}
              emptyMessage={t(
                sources.length > 0 ? 'messages.no_data' : 'messages.lock_no_policy_sources',
              )}
              loadFailed={isError}
              onRetry={refetch}
            />
          </div>
        </GluuViewWrapper>
        <GluuCommitDialog
          handler={closeDialog}
          modal={removing !== null}
          onAccept={handleRemove}
          feature={adminUiFeatures.jans_link_write}
          label={
            removing
              ? `${t('messages.action_deletion_for')} ${t('messages.lock_policy_source_entity')} (${removing.policyStoreUri})`
              : undefined
          }
        />
      </div>
    </GluuLoader>
  )
}

export default LockPolicyStoresPage
