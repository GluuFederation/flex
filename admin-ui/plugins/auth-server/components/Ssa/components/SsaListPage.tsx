import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { Add, DeleteOutlined, DownloadOutlined, VisibilityOutlined } from '@/components/icons'
import { useTranslation } from 'react-i18next'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'
import GluuCommitDialog from 'Routes/Apps/Gluu/GluuCommitDialog'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import useMediaQuery from '@mui/material/useMediaQuery'
import SetTitle from 'Utils/SetTitle'
import { SSA } from 'Utils/ApiResources'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { DEFAULT_THEME, THEME_DARK } from '@/context/theme/constants'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import { useAppNavigation, ROUTES } from '@/helpers/navigation'
import { useAppDispatch } from '@/redux/hooks'
import { updateToast } from 'Redux/features/toastSlice'
import { GluuTable, COLUMN_WIDTHS, ROW_ACTION_KIND } from '@/components/GluuTable'
import { GluuSearchToolbar } from '@/components/GluuSearchToolbar'
import { GluuDetailGrid, type GluuDetailGridField } from '@/components/GluuDetailGrid'
import type { ColumnDef, PaginationConfig, ActionDef } from '@/components/GluuTable'
import { BORDER_RADIUS, MOBILE_MEDIA_QUERY } from '@/constants'
import { getRowsPerPageOptions, usePaginationState } from '@/utils/pagingUtils'
import { GluuBadge } from '@/components/GluuBadge'
import { JsonViewerDialog } from '../../JsonViewer'
import { useStyles } from './styles/SsaListPage.style'
import { useQueryClient } from '@tanstack/react-query'
import { logger } from '@/utils/logger'
import { resolveApiErrorMessage } from '@/utils/apiErrorMessage'
import {
  useGetAllSsas,
  useGetSsaJwt,
  useRevokeSsaWithAudit,
  useSsaJwtQuery,
  SSA_QUERY_KEYS,
} from '../hooks'
import { formatExpirationDate, downloadJwtFile } from '../utils'
import type { SsaData } from '../types/SsaApiTypes'
import type { SsaTableRowData } from '../types/SsaFormTypes'

const SSA_RESOURCE_ID = ADMIN_UI_RESOURCES.SSA
const SSA_ROWS_PER_PAGE_OPTIONS = getRowsPerPageOptions()

const SsaListPage: React.FC = () => {
  const {
    canRead: canReadSsa,
    canWrite: canWriteSsa,
    canDelete: canDeleteSsa,
  } = usePermission(SSA_RESOURCE_ID)
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const { navigateToRoute } = useAppNavigation()
  const queryClient = useQueryClient()

  const [modal, setModal] = useState<boolean>(false)
  const [deleteData, setDeleteData] = useState<SsaTableRowData | null>(null)
  const [pattern, setPattern] = useState<string>('')
  const [ssaDialogOpen, setSsaDialogOpen] = useState<boolean>(false)
  const [selectedSsaJti, setSelectedSsaJti] = useState<string | null>(null)

  const { state: themeState } = useTheme()
  const selectedTheme = themeState.theme || DEFAULT_THEME
  const themeColors = useMemo(() => getThemeColor(selectedTheme), [selectedTheme])
  const isDark = selectedTheme === THEME_DARK

  const { limit, setLimit, pageNumber, setPageNumber, onPagingSizeSync } = usePaginationState()
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)

  // Delete is not offered on mobile, so resizing into it discards any pending
  // confirmation rather than leaving the dialog actionable.
  useEffect(() => {
    if (isMobile) {
      setModal(false)
      setDeleteData(null)
    }
  }, [isMobile])

  const pageTitle = t('titles.ssa_management')
  SetTitle(pageTitle)

  const {
    data: items = [],
    isLoading: loading,
    isError: isSsasError,
    refetch: refetchSsas,
  } = useGetAllSsas()
  const downloadSsaJwtMutation = useGetSsaJwt()
  const ssaJwtQuery = useSsaJwtQuery(selectedSsaJti, ssaDialogOpen)
  const { revokeSsa, isLoading: isDeleting } = useRevokeSsaWithAudit()

  const rowsWithId: SsaTableRowData[] = useMemo(
    () =>
      items.map((item) => ({
        ...item,
        id: item.ssa.jti || `${item.ssa.software_id}-${item.ssa.org_id}`,
      })),
    [items],
  )

  const filteredRows = useMemo(() => {
    if (!pattern) return rowsWithId
    const lowerPattern = pattern.toLowerCase()
    return rowsWithId.filter(
      (row) =>
        row.ssa.software_id.toLowerCase().includes(lowerPattern) ||
        row.ssa.org_id.toLowerCase().includes(lowerPattern) ||
        row.status.toLowerCase().includes(lowerPattern),
    )
  }, [rowsWithId, pattern])

  const totalItems = filteredRows.length
  const { classes, cx } = useStyles({ isDark, themeColors })

  const toggle = useCallback((): void => {
    if (isMobile) return
    setModal((prev) => !prev)
  }, [isMobile])

  const handleRefresh = useCallback((): void => {
    setPattern('')
    setPageNumber(0)
    queryClient.invalidateQueries({ queryKey: SSA_QUERY_KEYS.all })
  }, [queryClient, setPageNumber])

  const handleGoToSsaAddPage = useCallback((): void => {
    navigateToRoute(ROUTES.AUTH_SERVER_SSA_ADD)
  }, [navigateToRoute])

  const toggleSsaDialog = useCallback((): void => {
    setSsaDialogOpen((prev) => {
      const nextOpen = !prev
      if (!nextOpen) {
        setSelectedSsaJti(null)
      }
      return nextOpen
    })
  }, [])

  const handleViewSsa = useCallback((row: SsaTableRowData): void => {
    setSelectedSsaJti(row.ssa.jti)
    setSsaDialogOpen(true)
  }, [])

  useEffect(() => {
    if (!ssaDialogOpen || !ssaJwtQuery.isError) return

    logger.error('Failed to fetch SSA JWT:', resolveApiErrorMessage(ssaJwtQuery.error as Error))
    dispatch(updateToast(true, 'error'))
    setSsaDialogOpen(false)
    setSelectedSsaJti(null)
  }, [dispatch, ssaDialogOpen, ssaJwtQuery.error, ssaJwtQuery.isError])

  const handleDownloadSsa = useCallback(
    async (row: SsaTableRowData): Promise<void> => {
      try {
        const jwtResponse = await downloadSsaJwtMutation.mutateAsync(row.ssa.jti)
        downloadJwtFile(jwtResponse.ssa, row.ssa.software_id)
      } catch (error) {
        logger.error('Failed to download SSA JWT:', resolveApiErrorMessage(error as Error))
        dispatch(updateToast(true, 'error'))
      }
    },
    [downloadSsaJwtMutation, dispatch],
  )

  const submitForm = useCallback(
    async (userMessage: string) => {
      if (isMobile || !deleteData) return
      try {
        await revokeSsa(deleteData.ssa.jti, userMessage, {
          jti: deleteData.ssa.jti,
          org_id: deleteData.ssa.org_id,
        })
        setDeleteData(null)
      } catch (error) {
        logger.error('Delete SSA failed:', error instanceof Error ? error : String(error))
      }
    },
    [deleteData, revokeSsa, isMobile],
  )

  const handlePageChange = useCallback((page: number) => setPageNumber(page), [setPageNumber])

  const handleRowsPerPageChange = useCallback(
    (rowsPerPage: number) => {
      setLimit(rowsPerPage)
      setPageNumber(0)
    },
    [setLimit, setPageNumber],
  )

  const getStatusMeta = useCallback(
    (status: string | null | undefined) => {
      const normalizedStatus = status?.trim().toLowerCase()

      if (normalizedStatus === 'active') {
        return {
          label: t('options.active'),
          badgeClassName: cx(classes.statusBadge, classes.filledBadge),
          badgeBackgroundColor: themeColors.badges.filledBadgeBg,
          badgeTextColor: themeColors.badges.filledBadgeText,
        }
      }

      if (normalizedStatus === 'inactive') {
        return {
          label: t('options.inactive'),
          badgeClassName: cx(classes.statusBadge, classes.disabledBadge),
          badgeBackgroundColor: themeColors.badges.disabledBg,
          badgeTextColor: themeColors.badges.disabledText,
        }
      }

      return {
        label: status || '',
        badgeClassName: cx(classes.statusBadge, classes.disabledBadge),
        badgeBackgroundColor: themeColors.badges.disabledBg,
        badgeTextColor: themeColors.badges.disabledText,
      }
    },
    [
      classes.disabledBadge,
      classes.filledBadge,
      classes.statusBadge,
      cx,
      t,
      themeColors.badges.disabledBg,
      themeColors.badges.disabledText,
      themeColors.badges.filledBadgeBg,
      themeColors.badges.filledBadgeText,
    ],
  )

  const columns: ColumnDef<SsaTableRowData>[] = useMemo(
    () =>
      [
        {
          key: 'ssa',
          label: t('fields.software_id'),
          render: (value) => (value as SsaData['ssa']).software_id,
        },
        {
          key: 'ssa',
          id: 'org_id',
          label: t('fields.organization'),
          render: (value) => (value as SsaData['ssa']).org_id,
        },
        {
          key: 'status',
          label: t('fields.status'),
          width: COLUMN_WIDTHS.PILL_SINGLE_SHORT,
          render: (value) => {
            const { label, badgeClassName } = getStatusMeta(String(value))

            return (
              <GluuBadge size="md" borderRadius={BORDER_RADIUS.SMALL} className={badgeClassName}>
                {label}
              </GluuBadge>
            )
          },
        },
        {
          key: 'expiration',
          label: t('fields.expiration'),
          render: (value) => formatExpirationDate(value as number),
        },
      ] as ColumnDef<SsaTableRowData>[],
    [t, getStatusMeta],
  )

  const actions = useMemo(() => {
    const list: ActionDef<SsaTableRowData>[] = []

    if (canReadSsa || canWriteSsa) {
      list.push({
        kind: ROW_ACTION_KIND.VIEW,
        icon: <VisibilityOutlined className={classes.actionIcon} />,
        tooltip: t('tooltips.view_ssa'),
        id: 'viewSsa',
        onClick: handleViewSsa,
      })
      list.push({
        kind: ROW_ACTION_KIND.DOWNLOAD,
        icon: <DownloadOutlined className={classes.actionIcon} />,
        tooltip: t('tooltips.download_ssa'),
        id: 'downloadSsa',
        onClick: handleDownloadSsa,
      })
    }

    // Mobile is view-only, so the destructive action is not offered there.
    if (isMobile) return list

    if (canDeleteSsa) {
      list.push({
        kind: ROW_ACTION_KIND.DELETE,
        icon: <DeleteOutlined className={classes.actionIcon} />,
        tooltip: t('tooltips.delete_ssa'),
        id: 'deleteSsa',
        onClick: (row) => {
          setDeleteData(row)
          toggle()
        },
      })
    }

    return list
  }, [
    isMobile,
    canReadSsa,
    canWriteSsa,
    canDeleteSsa,
    t,
    handleViewSsa,
    handleDownloadSsa,
    classes.actionIcon,
    toggle,
  ])

  const pagination: PaginationConfig = useMemo(
    () => ({
      page: pageNumber,
      rowsPerPage: limit,
      totalItems,
      rowsPerPageOptions: SSA_ROWS_PER_PAGE_OPTIONS,
      onPageChange: handlePageChange,
      onRowsPerPageChange: handleRowsPerPageChange,
    }),
    [pageNumber, limit, totalItems, handlePageChange, handleRowsPerPageChange],
  )

  const getRowKey = useCallback(
    (row: SsaTableRowData, index: number) => row.id ?? `ssa-${index}`,
    [],
  )

  const searchLabel = useMemo(() => `${t('fields.search')}:`, [t])
  const searchPlaceholder = useMemo(() => t('placeholders.search_pattern'), [t])

  const primaryAction = useMemo(
    () =>
      canWriteSsa
        ? {
            label: t('messages.add_ssa'),
            icon: <Add className={classes.addIcon} />,
            onClick: handleGoToSsaAddPage,
          }
        : undefined,
    [canWriteSsa, t, handleGoToSsaAddPage, classes.addIcon],
  )

  const emptyMessage = useMemo(() => t('messages.no_data_available'), [t])
  const detailLabelStyle = useMemo(
    () => ({ color: themeColors.fontColor }),
    [themeColors.fontColor],
  )

  const getDetailFields = useCallback(
    (row: SsaTableRowData): GluuDetailGridField[] => {
      const statusMeta = getStatusMeta(row.status)

      return [
        {
          label: 'fields.software_id',
          value: row.ssa.software_id || null,
          doc_entry: 'software_id',
          doc_category: SSA,
        },
        {
          label: 'fields.description',
          value: row.ssa.description || null,
          doc_entry: 'description',
          doc_category: SSA,
        },
        {
          label: 'fields.status',
          value: statusMeta.label || null,
          doc_entry: 'status',
          doc_category: SSA,
          isBadge: true,
          badgeBackgroundColor: statusMeta.badgeBackgroundColor,
          badgeTextColor: statusMeta.badgeTextColor,
        },
        {
          label: 'fields.one_time_use',
          value: row.ssa.one_time_use ? t('options.true') : t('options.false'),
          doc_entry: 'one_time_use',
          doc_category: SSA,
          isBadge: true,
          badgeBackgroundColor: row.ssa.one_time_use
            ? themeColors.badges.filledBadgeBg
            : themeColors.badges.disabledBg,
          badgeTextColor: row.ssa.one_time_use
            ? themeColors.badges.filledBadgeText
            : themeColors.badges.disabledText,
        },
        {
          label: 'fields.rotate_ssa',
          value: row.ssa.rotate_ssa ? t('options.true') : t('options.false'),
          doc_entry: 'rotate_ssa',
          doc_category: SSA,
          isBadge: true,
          badgeBackgroundColor: row.ssa.rotate_ssa
            ? themeColors.badges.filledBadgeBg
            : themeColors.badges.disabledBg,
          badgeTextColor: row.ssa.rotate_ssa
            ? themeColors.badges.filledBadgeText
            : themeColors.badges.disabledText,
        },
        {
          label: 'fields.organization',
          value: row.ssa.org_id || null,
          doc_entry: 'org_id',
          doc_category: SSA,
        },
        {
          label: 'fields.expiration',
          value: formatExpirationDate(row.expiration),
          doc_entry: 'expiration',
          doc_category: SSA,
        },
        {
          label: 'fields.grant_types',
          value: row.ssa.grant_types?.join(', ') || null,
          doc_entry: 'grant_types',
          doc_category: SSA,
          isBadge: true,
          badgeBackgroundColor: themeColors.badges.statusActiveBg,
          badgeTextColor: themeColors.badges.statusActive,
          grow: true,
        },
      ]
    },
    [getStatusMeta, t, themeColors],
  )

  const renderExpandedRow = useCallback(
    (row: SsaTableRowData) => (
      <GluuDetailGrid
        fields={getDetailFields(row)}
        labelStyle={detailLabelStyle}
        defaultDocCategory={SSA}
        layout="column"
      />
    ),
    [detailLabelStyle, getDetailFields],
  )

  return (
    <GluuLoader blocking={loading || isDeleting || downloadSsaJwtMutation.isPending}>
      <div className={classes.page}>
        <GluuViewWrapper canShow={canReadSsa}>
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
                onRefresh={!isMobile && canReadSsa ? handleRefresh : undefined}
                primaryAction={isMobile ? undefined : primaryAction}
                actionsLabel={`${t('fields.actions')}:`}
              />
            </div>
          </div>

          <div className={classes.tableCard}>
            <GluuTable<SsaTableRowData>
              columns={columns}
              data={filteredRows}
              loading={false}
              pagination={pagination}
              onPagingSizeSync={onPagingSizeSync}
              actions={actions}
              getRowKey={getRowKey}
              emptyMessage={emptyMessage}
              loadFailed={isSsasError}
              onRetry={refetchSsas}
              expandable
              renderExpandedRow={renderExpandedRow}
            />
          </div>
        </GluuViewWrapper>

        <GluuCommitDialog
          handler={toggle}
          modal={modal}
          onAccept={submitForm}
          label={
            modal && deleteData
              ? `${t('messages.action_deletion_for')} ${t('messages.ssa_entity')} (${[deleteData.ssa.software_id, deleteData.ssa.org_id].filter(Boolean).join(' - ')})`
              : ''
          }
        />

        {ssaDialogOpen && (
          <JsonViewerDialog
            isOpen={ssaDialogOpen}
            toggle={toggleSsaDialog}
            data={ssaJwtQuery.data}
            isLoading={ssaJwtQuery.isFetching && !ssaJwtQuery.data}
            title={t('titles.json_view')}
            theme={selectedTheme}
            expanded={true}
          />
        )}
      </div>
    </GluuLoader>
  )
}

SsaListPage.displayName = 'SsaListPage'

export default React.memo(SsaListPage)
