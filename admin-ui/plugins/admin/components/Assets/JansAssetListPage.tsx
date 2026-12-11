import React, { useEffect, useState, useCallback, useMemo, memo } from 'react'
import { Add, DeleteOutlined, Edit, VisibilityOutlined } from '@/components/icons'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { GluuBadge } from '@/components/GluuBadge'
import { usePermission } from '@/cedarling/hooks/usePermission'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'
import GluuCommitDialog from 'Routes/Apps/Gluu/GluuCommitDialog'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK } from '@/context/theme/constants'
import SetTitle from 'Utils/SetTitle'
import { usePageTitle } from 'Routes/Apps/Gluu/hooks/usePageTitle'
import useMediaQuery from '@mui/material/useMediaQuery'
import { MOBILE_MEDIA_QUERY } from '@/constants'
import { useAppNavigation, ROUTES } from '@/helpers/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { useGetAllAssets, getGetAllAssetsQueryKey, type Document } from 'JansConfigApi'
import { invalidateQueriesByKey } from '@/utils/queryUtils'
import { useDeleteAssetWithAudit } from './hooks'
import { formatDate } from '@/utils/dayjsUtils'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import { GluuTable, COLUMN_WIDTHS, ROW_ACTION_KIND } from '@/components/GluuTable'
import { GluuSearchToolbar } from '@/components/GluuSearchToolbar'
import { GluuDetailGrid, type GluuDetailGridField } from '@/components/GluuDetailGrid'
import { ASSET } from 'Utils/ApiResources'
import type { ColumnDef, PaginationConfig, ActionDef } from '@/components/GluuTable'
import customColors from '@/customColors'
import { useStyles } from './JansAssetListPage.style'
import { getRowsPerPageOptions, usePaginationState } from '@/utils/pagingUtils'
import { logger } from '@/utils/logger'
import { T_KEYS, EMPTY_PLACEHOLDER } from './constants'

const LIMIT_OPTIONS = getRowsPerPageOptions()
const ASSET_RESOURCE_ID = ADMIN_UI_RESOURCES.Assets

const displayOrDash = (value: GluuDetailGridField['value']): GluuDetailGridField['value'] =>
  value === null || value === undefined || value === '' ? EMPTY_PLACEHOLDER : value

const JansAssetListPage: React.FC = () => {
  const { navigateToRoute } = useAppNavigation()
  const {
    canRead: canReadAssets,
    canWrite: canWriteAssets,
    canDelete: canDeleteAssets,
  } = usePermission(ASSET_RESOURCE_ID)

  const { t } = useTranslation()
  const { state: themeState } = useTheme()
  const themeColors = useMemo(() => getThemeColor(themeState.theme), [themeState.theme])
  const isDarkTheme = themeState.theme === THEME_DARK
  const { classes } = useStyles({ isDark: isDarkTheme, themeColors })
  const badgeStyles = useMemo(
    () => ({
      statusBadgeEnabled: {
        backgroundColor: customColors.statusActive,
        textColor: customColors.white,
        borderColor: 'transparent',
      },
      statusBadgeDisabled: {
        backgroundColor: isDarkTheme
          ? customColors.disabledBadgeDarkBg
          : customColors.disabledBadgeLightBg,
        textColor: isDarkTheme
          ? customColors.disabledBadgeDarkText
          : customColors.disabledBadgeLightText,
        borderColor: 'transparent',
      },
    }),
    [isDarkTheme],
  )

  const { limit, setLimit, pageNumber, setPageNumber, onPagingSizeSync } = usePaginationState()
  const [pattern, setPattern] = useState('')
  const [modal, setModal] = useState(false)
  const [deleteData, setDeleteData] = useState<Document | null>(null)
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)

  // Delete is not offered on mobile, so resizing into it discards any pending
  // confirmation rather than leaving the dialog actionable.
  useEffect(() => {
    if (isMobile) {
      setModal(false)
      setDeleteData(null)
    }
  }, [isMobile])

  SetTitle(t(T_KEYS.TITLE_ASSETS))
  const pageTitle = usePageTitle()

  const queryClient = useQueryClient()
  const { data, isLoading, isFetching, isError, refetch } = useGetAllAssets(
    {
      limit,
      pattern: pattern || undefined,
      startIndex: pageNumber * limit,
    },
    {
      query: {
        enabled: canReadAssets,
      },
    },
  )

  const assets = useMemo(() => data?.entries ?? [], [data])
  const totalItems = useMemo(() => data?.totalEntriesCount ?? 0, [data])

  const effectivePage = useMemo(() => {
    const maxPage = totalItems > 0 ? Math.max(0, Math.ceil(totalItems / limit) - 1) : 0
    return Math.min(pageNumber, maxPage)
  }, [pageNumber, totalItems, limit])

  useEffect(() => {
    if (totalItems > 0 && pageNumber > effectivePage) {
      setPageNumber(effectivePage)
    }
  }, [totalItems, pageNumber, limit, effectivePage, setPageNumber])

  const { deleteAsset, isLoading: isDeleting } = useDeleteAssetWithAudit()

  const navigateToAddPage = useCallback(() => {
    navigateToRoute(ROUTES.ASSET_ADD)
  }, [navigateToRoute])

  const navigateToEditPage = useCallback(
    (rowData: Document) => {
      if (!rowData?.inum) return
      navigateToRoute(ROUTES.ASSET_EDIT(rowData.inum))
    },
    [navigateToRoute],
  )

  const navigateToViewPage = useCallback(
    (rowData: Document) => {
      if (!rowData?.inum) return
      navigateToRoute(ROUTES.ASSET_VIEW(rowData.inum))
    },
    [navigateToRoute],
  )

  const handleSearchSubmit = useCallback(() => {
    setPageNumber(0)
    refetch()
  }, [refetch])

  const handleRefresh = useCallback(() => {
    setPageNumber(0)
    setPattern('')
    void invalidateQueriesByKey(queryClient, getGetAllAssetsQueryKey())
  }, [setPageNumber, queryClient])

  const toggle = useCallback(() => setModal((prev) => !prev), [])

  const handlePageChange = useCallback(
    (page: number) => {
      setPageNumber(page)
    },
    [setPageNumber],
  )

  const handleRowsPerPageChange = useCallback(
    (rowsPerPage: number) => {
      setLimit(rowsPerPage)
      setPageNumber(0)
    },
    [setLimit, setPageNumber],
  )

  const submitForm = useCallback(
    async (userMessage: string) => {
      const inumToDelete = deleteData?.inum
      if (inumToDelete) {
        try {
          await deleteAsset(inumToDelete, userMessage)
          refetch()
          setDeleteData(null)
        } catch (err) {
          logger.error('[Asset delete] submitForm failed', err instanceof Error ? err : String(err))
        }
      }
    },
    [deleteData, deleteAsset, refetch, setDeleteData],
  )

  const searchLabel = useMemo(() => `${t(T_KEYS.FIELD_PATTERN)}:`, [t])
  const searchPlaceholder = useMemo(() => t(T_KEYS.PLACEHOLDER_SEARCH_PATTERN), [t])

  const primaryAction = useMemo(
    () =>
      canWriteAssets
        ? {
            label: t(T_KEYS.MSG_ADD_ASSET),
            icon: <Add className={classes.addIcon} />,
            onClick: navigateToAddPage,
          }
        : undefined,
    [t, navigateToAddPage, canWriteAssets, classes],
  )

  const columns: ColumnDef<Document>[] = useMemo(
    () => [
      {
        key: 'fileName',
        label: t(T_KEYS.FIELD_NAME),
        sortable: true,
        render: (_value, row) => (
          <GluuText variant="span" disableThemeColor className={classes.cellFileName}>
            {row.fileName}
          </GluuText>
        ),
      },
      {
        key: 'description',
        label: t(T_KEYS.FIELD_DESCRIPTION),
        sortable: true,
        render: (_value, row) => (
          <GluuText variant="span" disableThemeColor className={classes.cellDescription}>
            {row.description}
          </GluuText>
        ),
      },
      {
        key: 'creationDate',
        label: t(T_KEYS.FIELD_CREATION_DATE),
        sortable: true,
        render: (_value, row) => (
          <GluuText variant="span" disableThemeColor className={classes.cellDate}>
            {row.creationDate ? formatDate(row.creationDate, 'YYYY-MM-DD') : ''}
          </GluuText>
        ),
      },
      {
        key: 'enabled',
        label: t(T_KEYS.FIELD_ENABLED),
        sortable: true,
        width: COLUMN_WIDTHS.PILL_SINGLE_SHORT,
        render: (_value, row) => {
          const isEnabled = row.enabled === true
          const style = isEnabled ? badgeStyles.statusBadgeEnabled : badgeStyles.statusBadgeDisabled
          return (
            <GluuBadge
              size="md"
              backgroundColor={style.backgroundColor}
              textColor={style.textColor}
              borderColor={style.borderColor}
              borderRadius={5}
              className={classes.statusBadge}
            >
              {isEnabled ? t('options.enabled') : t('options.disabled')}
            </GluuBadge>
          )
        },
      },
    ],
    [t, classes, badgeStyles],
  )

  const actions = useMemo(() => {
    const list: ActionDef<Document>[] = []
    if (!canReadAssets) return list
    list.push({
      kind: ROW_ACTION_KIND.VIEW,
      icon: <VisibilityOutlined className={classes.viewIcon} />,
      tooltip: t(T_KEYS.ACTION_VIEW),
      id: 'viewAsset',
      onClick: navigateToViewPage,
    })
    if (isMobile) return list
    if (canWriteAssets) {
      list.push({
        kind: ROW_ACTION_KIND.EDIT,
        icon: <Edit className={classes.editIcon} />,
        tooltip: t(T_KEYS.ACTION_EDIT),
        id: 'editAsset',
        onClick: navigateToEditPage,
      })
    }
    if (canDeleteAssets) {
      list.push({
        kind: ROW_ACTION_KIND.DELETE,
        icon: <DeleteOutlined className={classes.editIcon} />,
        tooltip: t(T_KEYS.ACTION_DELETE),
        id: 'deleteAsset',
        onClick: (row) => {
          setDeleteData(row)
          toggle()
        },
      })
    }
    return list
  }, [
    isMobile,
    canReadAssets,
    canWriteAssets,
    canDeleteAssets,
    t,
    navigateToViewPage,
    navigateToEditPage,
    toggle,
    classes,
  ])

  const detailLabelStyle = useMemo(
    () => ({ color: themeColors.fontColor }),
    [themeColors.fontColor],
  )

  const renderExpandedRow = useCallback(
    (row: Document) => (
      <GluuDetailGrid
        fields={[
          { label: T_KEYS.FIELD_INUM, value: displayOrDash(row.inum), doc_entry: 'inum' },
          {
            label: T_KEYS.FIELD_FILE_PATH,
            value: displayOrDash(row.filePath),
            doc_entry: 'filePath',
          },
          {
            label: T_KEYS.FIELD_JANS_SERVICE,
            value: displayOrDash(row.service),
            doc_entry: 'jansService',
          },
          { label: T_KEYS.FIELD_LEVEL, value: displayOrDash(row.level), doc_entry: 'level' },
          {
            label: T_KEYS.FIELD_REVISION,
            value: displayOrDash(row.revision),
            doc_entry: 'revision',
          },
          {
            label: T_KEYS.FIELD_CREATION_DATE,
            doc_entry: 'creationDate',
            value: displayOrDash(
              row.creationDate ? formatDate(row.creationDate, 'YYYY-MM-DD HH:mm:ss') : '',
            ),
          },
        ]}
        labelStyle={detailLabelStyle}
        defaultDocCategory={ASSET}
        layout="column"
      />
    ),
    [detailLabelStyle],
  )

  const pagination: PaginationConfig = useMemo(
    () => ({
      page: effectivePage,
      rowsPerPage: limit,
      totalItems,
      rowsPerPageOptions: LIMIT_OPTIONS,
      onPageChange: handlePageChange,
      onRowsPerPageChange: handleRowsPerPageChange,
    }),
    [effectivePage, limit, totalItems, handlePageChange, handleRowsPerPageChange],
  )

  const getRowKey = useCallback(
    (row: Document, index: number) => row.inum ?? `no-inum-${index}`,
    [],
  )

  const emptyMessage = useMemo(() => {
    if (!pattern && totalItems === 0) {
      return t(T_KEYS.MSG_NO_ASSETS_FOUND)
    }
    return t(T_KEYS.MSG_NO_DATA)
  }, [pattern, totalItems, t])

  const loading = isLoading || isFetching || isDeleting

  return (
    <GluuLoader blocking={loading}>
      <div className={classes.page}>
        <GluuViewWrapper canShow={canReadAssets}>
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
                onRefresh={!isMobile && canReadAssets ? handleRefresh : undefined}
                primaryAction={isMobile ? undefined : primaryAction}
                actionsLabel={`${t(T_KEYS.FIELD_ACTIONS)}:`}
                disabled={loading}
              />
            </div>
          </div>

          <div className={classes.tableCard}>
            <GluuTable<Document>
              columns={columns}
              data={assets}
              loading={false}
              expandable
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
        <GluuCommitDialog
          handler={toggle}
          modal={modal}
          onAccept={submitForm}
          label={
            modal && deleteData
              ? `${t(T_KEYS.MSG_ACTION_DELETION_FOR)} ${t(T_KEYS.MSG_ASSET_ENTITY)} (${deleteData.fileName || ''}${deleteData.inum ? `-${deleteData.inum}` : ''})`
              : ''
          }
        />
      </div>
    </GluuLoader>
  )
}

export default memo(JansAssetListPage)
