import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import useMediaQuery from '@mui/material/useMediaQuery'
import SetTitle from 'Utils/SetTitle'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'
import GluuCommitDialog from 'Routes/Apps/Gluu/GluuCommitDialog'
import PolicyStoreConfirmDialog from './components/PolicyStoreConfirmDialog'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { GluuBadge } from '@/components/GluuBadge'
import { GluuTable, COLUMN_WIDTHS, ROW_ACTION_KIND } from '@/components/GluuTable'
import { GluuDetailGrid, type GluuDetailGridField } from '@/components/GluuDetailGrid'
import { GluuSearchToolbar } from '@/components/GluuSearchToolbar'
import {
  Add,
  DeleteOutlined,
  DownloadOutlined,
  CheckCircleOutline,
  VisibilityOutlined,
} from '@/components/icons'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK } from '@/context/theme/constants'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import { useAppNavigation, ROUTES } from '@/helpers/navigation'
import { useGetAdminuiPolicyStore, useGetUserByInum, type AdminUIPolicyStore } from 'JansConfigApi'
import { getRowsPerPageOptions, usePaginationState } from '@/utils/pagingUtils'
import { MOBILE_MEDIA_QUERY, TOOLBAR } from '@/constants'
import { adminUiFeatures } from '@/constants'
import {
  decodedByteLength,
  isActivePolicyStore,
  toPolicyStoreEntries,
  toPolicyStoreTotal,
  base64ToUint8Array,
} from '@/utils/policyStore'
import { formatBytes } from '@/utils/cjarArchive'
import { ensureCjarExtension } from '@/utils/policyStore'
import { logger } from '@/utils/logger'
import { extractDnInum } from '@/utils/Util'
import { useAppDispatch, useAppSelector } from '@/redux/hooks'
import { updateToast } from '@/redux/features/toastSlice'
import type { ColumnDef, ActionDef, PaginationConfig } from '@/components/GluuTable'
import type { FilterDef } from '@/components/GluuSearchToolbar/types'
import { usePolicyStoreMutations } from './hooks/usePolicyStoreMutations'
import { useStyles } from './styles/PolicyStoreHistoryPage.style'

const COLUMN_MIN_WIDTHS = { FILENAME: 280 } as const

const RESTART_DELAY_MS = 3000

const LIMIT_OPTIONS = getRowsPerPageOptions()

const SECURITY_RESOURCE_ID = ADMIN_UI_RESOURCES.Security
const PAGE_TITLE_KEY = 'titles.policy_store_history'
const ZIP_MIME_TYPE = 'application/zip'

const SORT_COLUMNS = ['creationDate', 'displayname', 'jansStatus'] as const
const SORT_COLUMN_LABELS: Record<string, string> = {
  creationDate: 'fields.uploaded',
  displayname: 'fields.name',
  jansStatus: 'fields.status',
}

const DEFAULT_SERVER_SORT = { column: 'creationDate', desc: true }

type PendingAction = { type: 'activate' | 'delete'; store: AdminUIPolicyStore }

const formatDate = (value: string | undefined): string => {
  if (!value) return '-'
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString()
}

const PolicyStoreUploader: React.FC<{ userDn?: string; canLookup: boolean }> = ({
  userDn,
  canLookup,
}) => {
  const inum = extractDnInum(userDn)
  const { data: user } = useGetUserByInum(inum ?? '', {
    query: { enabled: canLookup && !!inum },
  })
  if (!inum) return <>-</>
  return <>{user?.userId ? `${user.userId} (${inum})` : inum}</>
}

const PolicyStoreHistoryPage: React.FC = () => {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const { navigateToRoute } = useAppNavigation()
  SetTitle(t(PAGE_TITLE_KEY))
  const pageTitle = t(PAGE_TITLE_KEY)

  const { canRead: canReadSecurity, canWrite: canWriteSecurity } =
    usePermission(SECURITY_RESOURCE_ID)
  const { canRead: canReadUsers } = usePermission(ADMIN_UI_RESOURCES.Users)

  const { state: themeState } = useTheme()
  const isDark = themeState.theme === THEME_DARK
  const themeColors = useMemo(() => getThemeColor(themeState.theme), [themeState.theme])
  const { classes, badgeStyles } = useStyles({ isDark, themeColors })
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)

  const { limit, setLimit, pageNumber, setPageNumber, onPagingSizeSync } = usePaginationState()
  const [pattern, setPattern] = useState('')
  const [serverSort, setServerSort] = useState(DEFAULT_SERVER_SORT)
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  const [activationConfirmed, setActivationConfirmed] = useState(false)
  const [restartPending, setRestartPending] = useState(false)

  const { setPolicyStoreActive, deletePolicyStore, isMutating } = usePolicyStoreMutations()

  const { data, isLoading, isFetching, isError, refetch } = useGetAdminuiPolicyStore(
    {
      limit,
      pattern: pattern || undefined,
      startIndex: pageNumber * limit,
      sortBy: serverSort.column,
      sortOrder: serverSort.desc ? 'descending' : 'ascending',
    },
    { query: { enabled: canReadSecurity } },
  )

  const webhookInProgress = useAppSelector(
    (state) => state.webhookReducer?.triggerWebhookInProgress ?? false,
  )
  const webhookExecutionDialogOpen = useAppSelector(
    (state) => state.webhookReducer?.showWebhookExecutionDialog ?? false,
  )

  useEffect(() => {
    if (!restartPending || pendingAction || webhookInProgress || webhookExecutionDialogOpen) {
      return
    }
    dispatch(
      updateToast(
        true,
        'info',
        t('documentation.policyStore.restartNotice', { seconds: RESTART_DELAY_MS / 1000 }),
      ),
    )
    const timer = setTimeout(() => {
      setRestartPending(false)
      navigateToRoute(ROUTES.LOGOUT)
    }, RESTART_DELAY_MS)
    return () => clearTimeout(timer)
  }, [
    restartPending,
    pendingAction,
    webhookInProgress,
    webhookExecutionDialogOpen,
    navigateToRoute,
    dispatch,
    t,
  ])

  const stores = useMemo(() => toPolicyStoreEntries(data), [data])
  const totalItems = useMemo(() => toPolicyStoreTotal(data), [data])

  const effectivePage = useMemo(() => {
    const maxPage = totalItems > 0 ? Math.max(0, Math.ceil(totalItems / limit) - 1) : 0
    return Math.min(pageNumber, maxPage)
  }, [pageNumber, totalItems, limit])

  useEffect(() => {
    if (totalItems > 0 && pageNumber > effectivePage) {
      setPageNumber(effectivePage)
    }
  }, [totalItems, pageNumber, effectivePage, setPageNumber])

  const handleOpen = useCallback(
    (store: AdminUIPolicyStore) => {
      if (!store.inum) return
      navigateToRoute(ROUTES.ADMIN_POLICIES_VIEW(store.inum))
    },
    [navigateToRoute],
  )

  const handleDownload = useCallback(
    (store: AdminUIPolicyStore) => {
      try {
        if (!store.policyStore) {
          return
        }
        const blob = new Blob([base64ToUint8Array(store.policyStore)], { type: ZIP_MIME_TYPE })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = ensureCjarExtension(store.displayname?.trim() || store.inum)
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(url)
      } catch (error) {
        logger.error(
          'Failed to download policy store:',
          error instanceof Error ? error : String(error),
        )
        dispatch(updateToast(true, 'error', t('documentation.policyStore.downloadFailed')))
      }
    },
    [dispatch, t],
  )

  const closeDialog = useCallback(() => {
    setPendingAction(null)
    setActivationConfirmed(false)
  }, [])

  const handleActivationConfirmAccept = useCallback(() => setActivationConfirmed(true), [])

  const handleRowsPerPageChange = useCallback(
    (rowsPerPage: number) => {
      setLimit(rowsPerPage)
      setPageNumber(0)
    },
    [setLimit, setPageNumber],
  )

  const handleSearchSubmit = useCallback(() => {
    setPageNumber(0)
    refetch()
  }, [setPageNumber, refetch])

  const handleRefresh = useCallback(() => {
    setPageNumber(0)
    setPattern('')
    setServerSort(DEFAULT_SERVER_SORT)
    refetch()
  }, [setPageNumber, refetch])

  const handleSortByFilter = useCallback(
    (value: string) => {
      setServerSort({ column: value || DEFAULT_SERVER_SORT.column, desc: true })
      setPageNumber(0)
    },
    [setPageNumber],
  )

  const handleConfirm = useCallback(
    async (comments: string) => {
      if (!pendingAction) return
      const { type, store } = pendingAction
      try {
        if (type === 'activate') {
          await setPolicyStoreActive(store, comments)
          setRestartPending(true)
        } else {
          await deletePolicyStore(store, comments)
        }
        setPendingAction(null)
        setActivationConfirmed(false)
      } catch (error) {
        logger.error(`Policy store ${type} failed:`, error instanceof Error ? error : String(error))
      }
    },
    [pendingAction, setPolicyStoreActive, deletePolicyStore],
  )

  const columns: ColumnDef<AdminUIPolicyStore>[] = useMemo(
    () => [
      {
        key: 'inum',
        label: t('fields.inum'),
        width: COLUMN_WIDTHS.INUM,
        render: (_value, row) => (
          <GluuText variant="span" disableThemeColor className={classes.cellMuted}>
            {row.inum || '-'}
          </GluuText>
        ),
      },
      {
        key: 'displayname',
        label: t('fields.filename'),
        minWidth: COLUMN_MIN_WIDTHS.FILENAME,
        render: (_value, row) => (
          <GluuText variant="span" disableThemeColor className={classes.cellName}>
            {row.displayname || row.inum}
          </GluuText>
        ),
      },
      {
        key: 'jansStatus',
        label: t('fields.status'),
        width: COLUMN_WIDTHS.PILL_SINGLE_SHORT,
        render: (_value, row) => {
          const active = isActivePolicyStore(row)
          const style = active ? badgeStyles.statusBadgeActive : badgeStyles.statusBadgeBackup
          return (
            <GluuBadge
              size="md"
              backgroundColor={style.backgroundColor}
              textColor={style.textColor}
              borderColor={style.borderColor}
              borderRadius={5}
              className={classes.statusBadge}
            >
              {active ? t('options.active') : t('options.backup')}
            </GluuBadge>
          )
        },
      },
      {
        key: 'creationDate',
        label: t('fields.uploaded'),
        width: COLUMN_WIDTHS.PILL_SINGLE,
        render: (_value, row) => (
          <GluuText variant="span" disableThemeColor className={classes.cellMuted}>
            {formatDate(row.creationDate)}
          </GluuText>
        ),
      },
    ],
    [t, classes, badgeStyles],
  )

  const detailLabelStyle = useMemo(
    () => ({ color: themeColors.fontColor }),
    [themeColors.fontColor],
  )

  const renderExpandedRow = useCallback(
    (row: AdminUIPolicyStore) => {
      const fields: GluuDetailGridField[] = [
        { label: 'fields.last_updated', value: formatDate(row.jansLastUpd) },
        {
          label: 'fields.uploaded_by',
          valueNode: <PolicyStoreUploader userDn={row.jansUsrDN} canLookup={canReadUsers} />,
        },
        { label: 'fields.size', value: formatBytes(decodedByteLength(row.policyStore)) },
        { label: 'fields.comments', value: row.description || '-', grow: true },
      ]
      return <GluuDetailGrid fields={fields} labelStyle={detailLabelStyle} layout="column" />
    },
    [detailLabelStyle, canReadUsers],
  )

  const actions: ActionDef<AdminUIPolicyStore>[] = useMemo(() => {
    if (isLoading || !canReadSecurity) return []
    const list: ActionDef<AdminUIPolicyStore>[] = [
      {
        kind: ROW_ACTION_KIND.VIEW,
        icon: <VisibilityOutlined className={classes.viewIcon} />,
        tooltip: t('actions.open'),
        id: 'openPolicyStore',
        onClick: handleOpen,
      },
      {
        kind: ROW_ACTION_KIND.DOWNLOAD,
        icon: <DownloadOutlined className={classes.downloadIcon} />,
        tooltip: t('actions.download'),
        id: 'downloadPolicyStore',
        onClick: handleDownload,
        show: (row) => Boolean(row.policyStore),
      },
    ]
    if (isMobile) return list
    if (canWriteSecurity) {
      list.push(
        {
          kind: ROW_ACTION_KIND.ACTIVATE,
          icon: <CheckCircleOutline className={classes.activateIcon} />,
          tooltip: t('actions.set_active'),
          id: 'activatePolicyStore',
          disabled: (row) => isActivePolicyStore(row),
          onClick: (row) => setPendingAction({ type: 'activate', store: row }),
        },
        {
          kind: ROW_ACTION_KIND.DELETE,
          icon: <DeleteOutlined className={classes.deleteIcon} />,
          tooltip: t('actions.delete'),
          id: 'deletePolicyStore',
          disabled: (row) => isActivePolicyStore(row),
          onClick: (row) => setPendingAction({ type: 'delete', store: row }),
        },
      )
    }
    return list
  }, [
    isLoading,
    canReadSecurity,
    canWriteSecurity,
    isMobile,
    classes,
    t,
    handleOpen,
    handleDownload,
  ])

  const sortOptions = useMemo(
    () =>
      SORT_COLUMNS.map((value) => ({
        value,
        label: t(SORT_COLUMN_LABELS[value] ?? 'fields.status'),
      })),
    [t],
  )

  const filters: FilterDef[] = useMemo(
    () => [
      {
        key: 'sortBy',
        label: `${t('fields.sort_by')}:`,
        value: serverSort.column,
        options: sortOptions,
        onChange: handleSortByFilter,
        width: TOOLBAR.CONTROL_WIDTH,
        defaultValue: DEFAULT_SERVER_SORT.column,
      },
    ],
    [t, serverSort.column, sortOptions, handleSortByFilter],
  )

  const pagination: PaginationConfig = useMemo(
    () => ({
      page: effectivePage,
      rowsPerPage: limit,
      totalItems,
      rowsPerPageOptions: LIMIT_OPTIONS,
      onPageChange: setPageNumber,
      onRowsPerPageChange: handleRowsPerPageChange,
    }),
    [effectivePage, limit, totalItems, setPageNumber, handleRowsPerPageChange],
  )

  const getRowKey = useCallback(
    (row: AdminUIPolicyStore, index: number) => row.inum ?? `no-inum-${index}`,
    [],
  )

  const emptyMessage = useMemo(
    () =>
      !pattern && totalItems === 0
        ? t('documentation.policyStore.noPolicyStores')
        : t('messages.no_data'),
    [pattern, totalItems, t],
  )

  const pendingStoreName = useMemo(
    () => pendingAction?.store.displayname || pendingAction?.store.inum || '',
    [pendingAction],
  )

  const navigateToCreatePage = useCallback(
    () => navigateToRoute(ROUTES.ADMIN_POLICIES_CREATE),
    [navigateToRoute],
  )

  const primaryAction = useMemo(
    () => ({
      label: t('messages.add_policy_store'),
      icon: <Add className={classes.addIcon} />,
      onClick: navigateToCreatePage,
      disabled: !canWriteSecurity,
    }),
    [t, navigateToCreatePage, canWriteSecurity, classes],
  )

  const searchLabel = useMemo(() => `${t('fields.pattern')}:`, [t])
  const searchPlaceholder = useMemo(() => t('placeholders.search_pattern'), [t])

  const showActivationConfirm = pendingAction?.type === 'activate' && !activationConfirmed

  const showCommitDialog = Boolean(pendingAction) && !showActivationConfirm

  const dialogFeature =
    pendingAction?.type === 'delete'
      ? adminUiFeatures.policy_store_delete
      : adminUiFeatures.policy_store_edit

  const loading = isFetching || isMutating

  return (
    <GluuLoader blocking={loading}>
      <div className={classes.page}>
        <GluuViewWrapper canShow={canReadSecurity}>
          <GluuText variant="h1" className={classes.mobilePageTitle}>
            {pageTitle}
          </GluuText>

          <div className={classes.searchCard}>
            <div className={classes.searchCardContent}>
              <GluuSearchToolbar
                searchLabel={searchLabel}
                searchPlaceholder={searchPlaceholder}
                searchValue={pattern}
                searchOnType
                onSearch={setPattern}
                onSearchSubmit={handleSearchSubmit}
                filters={filters}
                onRefresh={canReadSecurity ? handleRefresh : undefined}
                refreshLoading={isFetching}
                primaryAction={primaryAction}
                actionsLabel={`${t('fields.actions')}:`}
                disabled={loading}
              />
            </div>
          </div>

          <div className={classes.tableCard}>
            <GluuTable<AdminUIPolicyStore>
              columns={columns}
              data={stores}
              loading={false}
              expandable
              expandColumnWidth={40}
              renderExpandedRow={renderExpandedRow}
              pagination={pagination}
              onPagingSizeSync={onPagingSizeSync}
              actions={actions}
              getRowKey={getRowKey}
              emptyMessage={emptyMessage}
              loadFailed={isError}
              onRetry={refetch}
            />
          </div>
        </GluuViewWrapper>

        <PolicyStoreConfirmDialog
          open={showActivationConfirm}
          title={t('documentation.policyStore.activateConfirmTitle')}
          message={t('documentation.policyStore.activateRestartWarning')}
          onConfirm={handleActivationConfirmAccept}
          onClose={closeDialog}
        />

        <GluuCommitDialog
          modal={showCommitDialog}
          handler={closeDialog}
          onAccept={handleConfirm}
          feature={dialogFeature}
          alertSeverity={pendingAction?.type === 'delete' ? 'error' : 'warning'}
          alertMessage={
            pendingAction?.type === 'delete'
              ? t('documentation.policyStore.deleteWarning')
              : t('documentation.policyStore.activateWarning')
          }
          label={
            pendingAction?.type === 'delete'
              ? `${t('documentation.policyStore.deleteConfirmTitle')}: ${pendingStoreName}`
              : undefined
          }
          operations={
            pendingAction && pendingAction.type !== 'delete'
              ? [
                  {
                    label: t('fields.filename'),
                    path: 'displayname',
                    value: pendingStoreName,
                  },
                  {
                    label: t('fields.status'),
                    path: 'jansStatus',
                    value: t('fields.active'),
                  },
                ]
              : []
          }
        />
      </div>
    </GluuLoader>
  )
}

export default React.memo(PolicyStoreHistoryPage)
