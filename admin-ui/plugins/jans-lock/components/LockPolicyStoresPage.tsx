import React, { useCallback, useEffect, useMemo, useState } from 'react'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTranslation } from 'react-i18next'
import { Add, DeleteOutlined, Edit } from '@/components/icons'
import { GluuBadge } from '@/components/GluuBadge'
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
import { BORDER_RADIUS, MOBILE_MEDIA_QUERY, TOOLBAR } from '@/constants'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK } from '@/context/theme/constants'
import { getRowsPerPageOptions, usePaginationState } from '@/utils/pagingUtils'
import { filterPolicySources, isHttpsUri } from '../helper'
import { usePolicySources } from '../hooks/usePolicySources'
import type { LockPolicySource, PolicySourceDialogState } from '../types'
import PolicySourceDialog from './PolicySourceDialog'
import { useStyles } from './styles/LockListPage.style'

const NEW_SOURCE: LockPolicySource = { policyStoreUri: '', enabled: true }
const ALL = 'all'

const LockPolicyStoresPage: React.FC = () => {
  const { t } = useTranslation()
  const { canRead, canWrite } = usePermission(ADMIN_UI_RESOURCES.Lock)
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
  const canEdit = canWrite && !isMobile

  const { state: themeState } = useTheme()
  const themeColors = useMemo(() => getThemeColor(themeState.theme), [themeState.theme])
  const { classes } = useStyles({ isDark: themeState.theme === THEME_DARK, themeColors })

  const { limit, setLimit, pageNumber, setPageNumber, onPagingSizeSync } = usePaginationState()
  const [pattern, setPattern] = useState('')
  const [status, setStatus] = useState(ALL)
  const [dialog, setDialog] = useState<PolicySourceDialogState | null>(null)

  const {
    sources,
    isFetching,
    isError,
    refetch,
    refresh,
    savePolicySource,
    removePolicySource,
    isBusy,
  } = usePolicySources(canRead)

  SetTitle(t('titles.lock_policy_stores'))

  useEffect(() => {
    if (!canEdit) setDialog(null)
  }, [canEdit])

  const filteredSources = useMemo(
    () => filterPolicySources(sources, pattern, status),
    [sources, pattern, status],
  )
  const registeredUris = useMemo(
    () => sources.map(({ policyStoreUri }) => policyStoreUri),
    [sources],
  )
  const lastPage = Math.max(0, Math.ceil(filteredSources.length / limit) - 1)
  const page = Math.min(pageNumber, lastPage)
  const pageRows = useMemo(
    () => filteredSources.slice(page * limit, (page + 1) * limit),
    [filteredSources, page, limit],
  )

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

  const closeDialog = useCallback(() => setDialog(null), [])

  const handleFormSubmit = useCallback(
    (source: LockPolicySource) =>
      setDialog((current) => current && { ...current, source, step: 'confirm' }),
    [],
  )

  const handleCommitClose = useCallback(
    () =>
      setDialog((current) => (current?.step === 'confirm' ? { ...current, step: 'form' } : null)),
    [],
  )

  const handleCommit = useCallback(
    async (message: string) => {
      if (!dialog) return
      const { step, source, original } = dialog
      if (step === 'delete') await removePolicySource(source, message)
      else await savePolicySource(source, !original, message)
      setDialog(null)
    },
    [dialog, removePolicySource, savePolicySource],
  )

  const columns: ColumnDef<LockPolicySource>[] = useMemo(
    () => [
      {
        key: 'policyStoreUri',
        label: t('fields.lock_policy_store_uri'),
        render: (_value, { policyStoreUri }) =>
          policyStoreUri && (
            <GluuText variant="span" disableThemeColor className={classes.breakableCell}>
              {policyStoreUri}
            </GluuText>
          ),
      },
      {
        key: 'enabled',
        label: t('fields.enabled'),
        width: COLUMN_WIDTHS.PILL_SINGLE_SHORT,
        render: (_value, { enabled }) => (
          <GluuBadge
            borderRadius={BORDER_RADIUS.SMALL}
            backgroundColor={enabled ? themeColors.badges.filledBadgeBg : themeColors.background}
            textColor={enabled ? themeColors.badges.filledBadgeText : themeColors.fontColor}
            borderColor={enabled ? 'transparent' : themeColors.borderColor}
          >
            {t(enabled ? 'options.yes' : 'options.no')}
          </GluuBadge>
        ),
      },
    ],
    [t, classes, themeColors],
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
              onClick: (source) => setDialog({ step: 'form', source, original: source }),
            },
            {
              kind: ROW_ACTION_KIND.DELETE,
              icon: <DeleteOutlined className={classes.actionIcon} />,
              tooltip: t('actions.delete'),
              show: ({ policyStoreUri }) => Boolean(policyStoreUri),
              onClick: (source) => setDialog({ step: 'delete', source, original: source }),
            },
          ]
        : [],
    [canEdit, classes, t],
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
            onClick: () => setDialog({ step: 'form', source: NEW_SOURCE, original: null }),
          }
        : undefined,
    [canEdit, classes, t],
  )

  const pagination = useMemo(
    () => ({
      page,
      rowsPerPage: limit,
      totalItems: filteredSources.length,
      rowsPerPageOptions: getRowsPerPageOptions(),
      onPageChange: setPageNumber,
      onRowsPerPageChange: (rowsPerPage: number) => {
        setLimit(rowsPerPage)
        setPageNumber(0)
      },
    }),
    [page, limit, filteredSources.length, setLimit, setPageNumber],
  )

  const getRowKey = useCallback(
    ({ policyStoreUri }: LockPolicySource, index: number) => policyStoreUri || `source-${index}`,
    [],
  )

  const operations = useMemo(
    () =>
      dialog?.step === 'confirm'
        ? [
            {
              path: 'policyStoreUri',
              label: t('fields.lock_policy_store_uri'),
              value: dialog.source.policyStoreUri,
            },
            { path: 'enabled', label: t('fields.enabled'), value: dialog.source.enabled },
          ]
        : [],
    [dialog, t],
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
            <GluuText variant="h2" disableThemeColor className={classes.tableTitle}>
              {t('fields.lock_policy_sources')}
            </GluuText>
            <GluuText variant="p" disableThemeColor className={classes.tableDescription}>
              {t('messages.lock_policy_sources_description')}
            </GluuText>
            <GluuTable<LockPolicySource>
              columns={columns}
              data={pageRows}
              actions={actions}
              pagination={pagination}
              onPagingSizeSync={onPagingSizeSync}
              getRowKey={getRowKey}
              emptyMessage={t(
                sources.length > 0 ? 'messages.no_data' : 'messages.lock_no_policy_sources',
              )}
              loadFailed={isError}
              onRetry={refetch}
            />
          </div>
        </GluuViewWrapper>
        {dialog?.step === 'form' && (
          <PolicySourceDialog
            source={dialog.source}
            original={dialog.original}
            registeredUris={registeredUris}
            onSubmit={handleFormSubmit}
            onClose={closeDialog}
          />
        )}
        <GluuCommitDialog
          handler={handleCommitClose}
          modal={dialog?.step === 'confirm' || dialog?.step === 'delete'}
          onAccept={handleCommit}
          operations={operations}
          label={
            dialog?.step === 'delete'
              ? `${t('messages.action_deletion_for')} ${t('messages.lock_policy_source_entity')} (${dialog.source.policyStoreUri})`
              : undefined
          }
        />
      </div>
    </GluuLoader>
  )
}

export default LockPolicyStoresPage
