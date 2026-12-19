import React, { useEffect, useState, useCallback, useMemo, type JSX } from 'react'
import { Add, DeleteOutlined, Edit, LockOpenIcon, VisibilityOutlined } from '@/components/icons'
import UserDetailViewPage from './UserDetailViewPage'
import User2FADevicesModal from './User2FADevicesModal'
import { useTranslation } from 'react-i18next'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'
import { useAppNavigation, ROUTES } from '@/helpers/navigation'
import { usePermission } from '@/cedarling/hooks/usePermission'
import GluuCommitDialog from 'Routes/Apps/Gluu/GluuCommitDialog'
import SetTitle from 'Utils/SetTitle'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { useGetUser } from 'JansConfigApi'
import { useAppDispatch } from '@/redux/hooks'
import { updateToast } from 'Redux/features/toastSlice'
import { getQueryErrorMessage } from '@/utils/errorHandler'
import { logger } from '@/utils/logger'
import { UserTableRowData, CustomUser } from '../types'
import { useDeleteUserWithAudit } from '../hooks/useUserMutations'
import useMediaQuery from '@mui/material/useMediaQuery'
import { adminUiFeatures, MOBILE_MEDIA_QUERY } from '@/constants'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import { DEFAULT_THEME, THEME_DARK } from '@/context/theme/constants'
import { GluuTable, ROW_ACTION_KIND } from '@/components/GluuTable'
import { GluuSearchToolbar } from '@/components/GluuSearchToolbar'
import type { ColumnDef, PaginationConfig, ActionDef } from '@/components/GluuTable'
import { getRowsPerPageOptions, usePaginationState } from '@/utils/pagingUtils'
import { useStyles } from './UserListPage.style'

const usersResourceId = ADMIN_UI_RESOURCES.Users

const UserList = (): JSX.Element => {
  const {
    canRead: canReadUsers,
    canWrite: canWriteUsers,
    canDelete: canDeleteUsers,
  } = usePermission(usersResourceId)

  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const [modal, setModal] = useState<boolean>(false)
  const [isViewDetailModalOpen, setIsViewDetailModalOpen] = useState<boolean>(false)
  const [selectedUserFor2FA, setSelectedUserFor2FA] = useState<UserTableRowData | null>(null)
  const [deleteData, setDeleteData] = useState<UserTableRowData | null>(null)
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)

  useEffect(() => {
    if (isMobile) {
      setModal(false)
      setDeleteData(null)
    }
  }, [isMobile])

  const { limit, setLimit, pageNumber, setPageNumber, onPagingSizeSync } = usePaginationState()
  const [pattern, setPattern] = useState<string>('')
  const LIMIT_OPTIONS = useMemo(() => getRowsPerPageOptions(), [])

  // React Query hooks for data fetching

  const {
    data: usersData,
    isLoading: loadingUsers,
    isError: isUsersError,
    error: usersError,
    refetch: refetchUsers,
  } = useGetUser(
    {
      limit,
      pattern: pattern || undefined,
      startIndex: pageNumber * limit,
    },
    {
      query: {
        enabled: canReadUsers,
      },
    },
  )

  useEffect(() => {
    if (!isUsersError) return
    const errorMsg = getQueryErrorMessage(usersError, t('messages.error_in_loading'))
    dispatch(updateToast(true, 'error', errorMsg))
  }, [isUsersError, usersError, dispatch, t])

  const usersList = useMemo(
    () => (usersData?.entries as UserTableRowData[]) ?? [],
    [usersData?.entries],
  )
  const totalItems = usersData?.totalEntriesCount || 0

  const { deleteUser, isLoading: isDeleting } = useDeleteUserWithAudit()

  const loading = loadingUsers || isDeleting
  const toggle = useCallback((): void => setModal((prev) => !prev), [])

  const submitForm = useCallback(
    async (userMessage: string) => {
      // Mobile is view-only, so no commit can be submitted from there.
      if (isMobile) return
      const inumToDelete = deleteData?.inum
      const userDataToDelete = deleteData as CustomUser | undefined
      if (inumToDelete) {
        try {
          const userWithMessage = userDataToDelete
            ? { ...userDataToDelete, action_message: userMessage }
            : undefined
          await deleteUser(inumToDelete, userMessage, userWithMessage)
          setDeleteData(null)
        } catch (error) {
          logger.error('Delete user failed:', error instanceof Error ? error : String(error))
        }
      }
    },
    [deleteData, deleteUser, isMobile],
  )
  const { state: themeState } = useTheme()
  const selectedTheme = themeState.theme || DEFAULT_THEME
  const themeColors = useMemo(() => getThemeColor(selectedTheme), [selectedTheme])
  const isDark = selectedTheme === THEME_DARK
  SetTitle(t('titles.user_management'))

  const { navigateToRoute } = useAppNavigation()

  const handleGoToUserAddPage = useCallback((): void => {
    navigateToRoute(ROUTES.USER_ADD)
  }, [navigateToRoute])

  const handleView2FADetails = useCallback((row: UserTableRowData): void => {
    setSelectedUserFor2FA(row)
    setIsViewDetailModalOpen(true)
  }, [])

  const handleClose2FAModal = useCallback(() => {
    setIsViewDetailModalOpen(false)
    setSelectedUserFor2FA(null)
  }, [])

  const navigateToUser = useCallback(
    (row: UserTableRowData, toRoute: (id: string) => string): void => {
      const userId = row.tableData?.uuid || row.inum
      if (!userId) return
      const { tableData, ...userData } = row
      void tableData
      navigateToRoute(toRoute(userId), { state: { selectedUser: userData as CustomUser } })
    },
    [navigateToRoute],
  )

  const handleGoToUserEditPage = useCallback(
    (row: UserTableRowData): void => navigateToUser(row, ROUTES.USER_EDIT),
    [navigateToUser],
  )

  const handleGoToUserViewPage = useCallback(
    (row: UserTableRowData): void => navigateToUser(row, ROUTES.USER_VIEW),
    [navigateToUser],
  )

  const { classes } = useStyles({ isDark, themeColors })

  const effectivePage = useMemo(() => {
    const maxPage = totalItems > 0 ? Math.max(0, Math.ceil(totalItems / limit) - 1) : 0
    return Math.min(pageNumber, maxPage)
  }, [pageNumber, totalItems, limit])

  useEffect(() => {
    if (totalItems > 0 && pageNumber > effectivePage) {
      setPageNumber(effectivePage)
    }
  }, [totalItems, pageNumber, limit, effectivePage, setPageNumber])

  const handleSearchSubmit = useCallback(() => {
    setPageNumber(0)
    refetchUsers()
  }, [refetchUsers, setPageNumber])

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

  const columns: ColumnDef<UserTableRowData>[] = useMemo(
    () => [
      { key: 'inum', label: t('fields.inum') },
      { key: 'displayName', label: t('fields.name') },
      { key: 'userId', label: t('fields.userName') },
      { key: 'mail', label: t('fields.email') },
    ],
    [t],
  )

  const actions = useMemo(() => {
    const list: ActionDef<UserTableRowData>[] = []

    const credentialsAction: ActionDef<UserTableRowData> = {
      kind: ROW_ACTION_KIND.CREDENTIALS,
      icon: <LockOpenIcon className={classes.actionIcon} />,
      tooltip: t('messages.credentials'),
      id: 'userCredentials',
      onClick: handleView2FADetails,
    }

    const viewAction: ActionDef<UserTableRowData> = {
      kind: ROW_ACTION_KIND.VIEW,
      icon: <VisibilityOutlined className={classes.actionIcon} />,
      tooltip: t('tooltips.view_user'),
      id: 'viewUser',
      onClick: handleGoToUserViewPage,
    }

    if (isMobile) {
      if (canReadUsers) list.push(viewAction)
      list.push(credentialsAction)
      return list
    }

    if (canWriteUsers) {
      list.push({
        kind: ROW_ACTION_KIND.EDIT,
        icon: <Edit className={classes.actionIcon} />,
        tooltip: t('tooltips.edit_user'),
        id: 'editUser',
        onClick: handleGoToUserEditPage,
      })
    }

    if (canReadUsers) {
      list.push(viewAction)
    }

    if (canWriteUsers) {
      list.push(credentialsAction)
    }

    if (canDeleteUsers) {
      list.push({
        kind: ROW_ACTION_KIND.DELETE,
        icon: <DeleteOutlined className={classes.actionIcon} />,
        tooltip: t('tooltips.delete_user'),
        id: 'deleteUser',
        onClick: (row) => {
          setDeleteData(row)
          toggle()
        },
      })
    }

    return list
  }, [
    isMobile,
    canReadUsers,
    canWriteUsers,
    canDeleteUsers,
    t,
    handleGoToUserEditPage,
    handleGoToUserViewPage,
    handleView2FADetails,
    classes.actionIcon,
    toggle,
  ])

  const pagination: PaginationConfig = useMemo(
    () => ({
      page: effectivePage,
      rowsPerPage: limit,
      totalItems,
      rowsPerPageOptions: LIMIT_OPTIONS,
      onPageChange: handlePageChange,
      onRowsPerPageChange: handleRowsPerPageChange,
    }),
    [effectivePage, limit, totalItems, LIMIT_OPTIONS, handlePageChange, handleRowsPerPageChange],
  )

  const getRowKey = useCallback(
    (row: UserTableRowData, index: number) => row.inum ?? row.userId ?? `no-inum-${index}`,
    [],
  )

  const searchLabel = useMemo(() => `${t('fields.search', { defaultValue: 'Search' })}:`, [t])
  const searchPlaceholder = useMemo(() => t('placeholders.search', { defaultValue: 'Search' }), [t])

  const primaryAction = useMemo(
    () =>
      canWriteUsers
        ? {
            label: t('tooltips.add_user', { defaultValue: 'Add user' }),
            icon: <Add className={classes.addIcon} />,
            onClick: handleGoToUserAddPage,
          }
        : undefined,
    [canWriteUsers, t, handleGoToUserAddPage, classes.addIcon],
  )

  const emptyMessage = useMemo(() => t('messages.no_data_available'), [t])

  const renderExpandedRow = useCallback(
    (row: UserTableRowData) => <UserDetailViewPage row={{ rowData: row }} />,
    [],
  )

  return (
    <GluuLoader blocking={loading}>
      <User2FADevicesModal
        isOpen={isViewDetailModalOpen}
        onClose={handleClose2FAModal}
        userDetails={selectedUserFor2FA}
        theme={selectedTheme}
      />
      <div className={classes.page}>
        <GluuViewWrapper canShow={canReadUsers}>
          <GluuText variant="h1" className={classes.mobilePageTitle}>
            {t('titles.user_management')}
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
                primaryAction={isMobile ? undefined : primaryAction}
              />
            </div>
          </div>

          <div className={classes.tableCard}>
            <GluuTable<UserTableRowData>
              columns={columns}
              data={usersList}
              loading={false}
              pagination={pagination}
              onPagingSizeSync={onPagingSizeSync}
              actions={actions}
              getRowKey={getRowKey}
              emptyMessage={emptyMessage}
              loadFailed={isUsersError}
              onRetry={refetchUsers}
              expandable
              renderExpandedRow={renderExpandedRow}
            />
          </div>
        </GluuViewWrapper>
        <GluuCommitDialog
          handler={toggle}
          modal={modal}
          onAccept={submitForm}
          feature={adminUiFeatures.users_delete}
          label={
            modal && deleteData
              ? `${t('messages.action_deletion_for')} ${t('messages.user_entity')} (${[deleteData.displayName, deleteData.userId, deleteData.inum].filter(Boolean).join(' - ')})`
              : ''
          }
        />
      </div>
    </GluuLoader>
  )
}
export default React.memo(UserList)
