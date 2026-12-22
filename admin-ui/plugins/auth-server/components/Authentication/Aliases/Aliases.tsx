import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Close, DeleteOutlined, Edit, VisibilityOutlined } from '@/components/icons'
import { ModalLayer } from '@/components/ModalLayer'
import useMediaQuery from '@mui/material/useMediaQuery'
import { MOBILE_MEDIA_QUERY, OPACITY } from '@/constants'
import { useFormik } from 'formik'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'
import GluuCommitDialog from 'Routes/Apps/Gluu/GluuCommitDialog'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import { GluuButton } from '@/components/GluuButton'
import {
  GluuTable,
  type ColumnDef,
  type ActionDef,
  type PaginationConfig,
  ROW_ACTION_KIND,
} from '@/components/GluuTable'
import SetTitle from 'Utils/SetTitle'
import { buildPayload } from 'Utils/auditAction'
import type { UserAction } from 'Utils/types'
import type { JsonValue } from 'Routes/Apps/Gluu/types/common'
import { logger } from '@/utils/logger'
import { focusDialog } from '@/utils/Util'
import { getFieldPlaceholder } from '@/utils/placeholderUtils'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { DEFAULT_THEME, THEME_DARK } from '@/context/theme/constants'
import { useStyles } from './Aliases.style'
import { AUTH_RESOURCE_ID, PAGE_SIZE } from '../constants'
import { useStyles as useCommitDialogStyles } from 'Routes/Apps/Gluu/styles/GluuCommitDialog.style'
import { BUTTON_STYLES } from 'Routes/Apps/Gluu/styles/GluuThemeFormFooter.style'
import {
  useAuthServerJsonPropertiesQuery,
  usePatchAuthServerJsonPropertiesMutation,
} from 'Plugins/auth-server/hooks/useAuthServerJsonProperties'
import type { AcrMappingFormValues, AcrMappingTableRow } from '../AgamaFlows/types'
import {
  transformAcrMappingsToTableData,
  buildAcrMappingPayload,
  buildAcrMappingDeletePayload,
  prepareMappingsForUpdate,
  prepareMappingsForDelete,
  toActionData,
} from '../AgamaFlows/helper'
import type { AliasesProps } from '../types'

type AliasModalMode = 'add' | 'edit' | 'view'

const MODAL_TITLE_KEYS: Record<AliasModalMode, string> = {
  add: 'titles.add_alias',
  edit: 'titles.edit_alias',
  view: 'titles.view_alias',
}

const Aliases = ({
  onRegisterAddHandler,
  onWritePermissionChange,
}: AliasesProps): React.ReactElement => {
  const { t } = useTranslation()
  const {
    canRead: canReadAuth,
    canWrite: canWriteAuth,
    canDelete: canDeleteAuth,
  } = usePermission(AUTH_RESOURCE_ID)
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)

  const { state: themeState } = useTheme()
  const themeColors = useMemo(
    () => getThemeColor(themeState.theme || DEFAULT_THEME),
    [themeState.theme],
  )
  const isDark = useMemo(() => themeState.theme === THEME_DARK, [themeState.theme])
  const { classes } = useStyles({ isDark, themeColors })
  const { classes: commitClasses } = useCommitDialogStyles({ isDark, themeColors })

  const [showAddModal, setShowAddModal] = useState<boolean>(false)
  const [modalMode, setModalMode] = useState<AliasModalMode>('add')
  const [selectedRow, setSelectedRow] = useState<AcrMappingTableRow | null>(null)
  const [deleteModal, setDeleteModal] = useState<boolean>(false)
  const [itemToDelete, setItemToDelete] = useState<AcrMappingTableRow | null>(null)
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(PAGE_SIZE)

  SetTitle(t('titles.authentication'))

  const {
    data: configuration = {},
    isLoading: configLoading,
    isFetching: configFetching,
    isError: isConfigError,
    refetch: refetchConfig,
  } = useAuthServerJsonPropertiesQuery({ enabled: canReadAuth })

  const acrConfig = configuration as { acrMappings?: Record<string, string> }
  const patchJsonMutation = usePatchAuthServerJsonPropertiesMutation()
  const loading = configLoading || configFetching || patchJsonMutation.isPending

  const initialFormValues = useMemo<AcrMappingFormValues>(() => ({ source: '', mapping: '' }), [])

  const listData = useMemo(
    () => transformAcrMappingsToTableData(acrConfig.acrMappings),
    [acrConfig.acrMappings],
  )

  const handleSubmitCallback = useCallback(
    async (values: AcrMappingFormValues): Promise<void> => {
      try {
        const userAction: UserAction = { action_message: '', action_data: null }
        const currentMappings = { ...(acrConfig.acrMappings ?? {}) }
        const nextMappings = prepareMappingsForUpdate(
          currentMappings,
          values,
          modalMode === 'edit',
          selectedRow?.mapping,
        )
        const postBody = buildAcrMappingPayload(nextMappings, acrConfig.acrMappings)
        buildPayload(userAction, 'changes', toActionData(postBody))
        await patchJsonMutation.mutateAsync(userAction)
        setModalMode('add')
        setSelectedRow(null)
        setShowAddModal(false)
      } catch (error) {
        logger.error(
          'Failed to update ACR mappings:',
          error instanceof Error ? error : String(error),
        )
      }
    },
    [acrConfig.acrMappings, modalMode, selectedRow, patchJsonMutation],
  )

  const formik = useFormik<AcrMappingFormValues>({
    initialValues: initialFormValues,
    onSubmit: handleSubmitCallback,
    enableReinitialize: true,
  })

  const formikRef = useRef(formik)
  const initialFormValuesRef = useRef(initialFormValues)
  formikRef.current = formik
  initialFormValuesRef.current = initialFormValues

  useEffect(() => {
    if (!showAddModal) {
      formikRef.current.resetForm({ values: initialFormValuesRef.current })
      setModalMode('add')
      setSelectedRow(null)
    }
  }, [showAddModal])

  const handleAddClick = useCallback(() => {
    if (!canWriteAuth) return
    setModalMode('add')
    setSelectedRow(null)
    formikRef.current.resetForm({ values: initialFormValuesRef.current })
    setShowAddModal(true)
  }, [canWriteAuth])

  useEffect(() => {
    onRegisterAddHandler?.(handleAddClick)
  }, [onRegisterAddHandler, handleAddClick])

  useEffect(() => {
    onWritePermissionChange?.(canWriteAuth === true)
  }, [onWritePermissionChange, canWriteAuth])

  const handleCancel = useCallback(() => {
    formikRef.current.resetForm({ values: initialFormValuesRef.current })
    setModalMode('add')
    setSelectedRow(null)
    setShowAddModal(false)
  }, [])

  const openRowModal = useCallback((row: AcrMappingTableRow, mode: AliasModalMode) => {
    setModalMode(mode)
    setSelectedRow(row)
    formikRef.current.setValues({ source: row.source, mapping: row.mapping })
    setShowAddModal(true)
  }, [])

  const handleEditClick = useCallback(
    (row: AcrMappingTableRow) => openRowModal(row, 'edit'),
    [openRowModal],
  )

  const handleViewClick = useCallback(
    (row: AcrMappingTableRow) => openRowModal(row, 'view'),
    [openRowModal],
  )

  const handleDeleteClick = useCallback((row: AcrMappingTableRow) => {
    setItemToDelete(row)
    setDeleteModal(true)
  }, [])

  const handleDeleteConfirm = useCallback(
    async (message: string): Promise<void> => {
      if (!itemToDelete?.mapping) return
      try {
        const userAction: UserAction = { action_message: '', action_data: null }
        const currentMappings = { ...(acrConfig.acrMappings ?? {}) }
        const updatedMappings = prepareMappingsForDelete(currentMappings, itemToDelete.mapping)
        const postBody = buildAcrMappingDeletePayload(updatedMappings, acrConfig.acrMappings)
        const basePayload = toActionData(postBody) as Record<string, JsonValue>
        const payloadWithDeleteInfo: Record<string, JsonValue> = {
          ...basePayload,
          deletedMapping: { mapping: itemToDelete.mapping, source: itemToDelete.source },
        }
        buildPayload(userAction, message, payloadWithDeleteInfo)
        await patchJsonMutation.mutateAsync(userAction)
        setDeleteModal(false)
        setItemToDelete(null)
      } catch (error) {
        logger.error(
          'Failed to delete ACR mapping:',
          error instanceof Error ? error : String(error),
        )
      }
    },
    [itemToDelete, acrConfig.acrMappings, patchJsonMutation],
  )

  const handleCloseDeleteModal = useCallback(() => {
    setDeleteModal(false)
    setItemToDelete(null)
  }, [])

  const deleteDialogLabel = useMemo(
    () =>
      itemToDelete
        ? `${t('messages.action_deletion_for')} ACR mapping (${itemToDelete.mapping})`
        : '',
    [t, itemToDelete],
  )

  const columns: ColumnDef<AcrMappingTableRow>[] = useMemo(
    () => [
      { key: 'mapping', label: t('fields.mapping') },
      { key: 'source', label: t('fields.source') },
    ],
    [t],
  )

  const actions = useMemo<ActionDef<AcrMappingTableRow>[]>(() => {
    const list: ActionDef<AcrMappingTableRow>[] = []
    if (!canReadAuth) return list
    list.push({
      kind: ROW_ACTION_KIND.VIEW,
      icon: <VisibilityOutlined className={classes.viewIcon} />,
      tooltip: t('actions.view'),
      id: 'viewAlias',
      onClick: handleViewClick,
    })
    if (isMobile) return list
    if (canWriteAuth) {
      list.push({
        kind: ROW_ACTION_KIND.EDIT,
        icon: <Edit className={classes.editIcon} />,
        tooltip: t('messages.edit_acr'),
        id: 'editAlias',
        onClick: handleEditClick,
      })
    }
    if (canDeleteAuth) {
      list.push({
        kind: ROW_ACTION_KIND.DELETE,
        icon: <DeleteOutlined className={classes.deleteIcon} />,
        tooltip: t('actions.delete'),
        id: 'deleteAlias',
        onClick: handleDeleteClick,
      })
    }
    return list
  }, [
    isMobile,
    canReadAuth,
    canWriteAuth,
    canDeleteAuth,
    t,
    handleViewClick,
    handleEditClick,
    handleDeleteClick,
    classes.viewIcon,
    classes.editIcon,
    classes.deleteIcon,
  ])

  const getRowKey = useCallback(
    (row: AcrMappingTableRow, index: number) => row.mapping ?? `alias-${index}`,
    [],
  )

  const handleFormSubmit = useCallback(
    (event: React.SyntheticEvent<HTMLFormElement>) => {
      event.preventDefault()
      if (modalMode === 'view') return
      formik.handleSubmit(event)
    },
    [formik, modalMode],
  )

  const handleModalKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        handleCancel()
      }
      e.stopPropagation()
    },
    [handleCancel],
  )

  const modalTitle = t(MODAL_TITLE_KEYS[modalMode])
  const applyButtonLabel = modalMode === 'edit' ? t('actions.edit') : t('actions.add')
  const isApplyDisabled = !formik.values.mapping.trim() || !formik.values.source.trim() || loading

  const modalContent = showAddModal ? (
    <GluuLoader blocking={loading}>
      <ModalLayer onClose={handleCancel}>
        <div
          ref={focusDialog}
          className={`${commitClasses.modalContainer} ${classes.modalContainer}`}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={handleModalKeyDown}
          role="dialog"
          tabIndex={-1}
          aria-labelledby="add-mapping-modal-title"
        >
          <button
            type="button"
            onClick={handleCancel}
            className={commitClasses.closeButton}
            aria-label={t('actions.close')}
            title={t('actions.close')}
          >
            <Close fontSize="small" aria-hidden />
          </button>
          <div className={commitClasses.contentArea}>
            <GluuText variant="h2" className={commitClasses.title} id="add-mapping-modal-title">
              {modalTitle}
            </GluuText>

            <form onSubmit={handleFormSubmit}>
              <div className={classes.fieldsColumn}>
                <div className={classes.fieldGroup}>
                  <label className={classes.fieldLabel} htmlFor="mapping-input">
                    {t('fields.mapping')}:
                  </label>
                  <div className={classes.inputWrapper}>
                    <input
                      id="mapping-input"
                      name="mapping"
                      type="text"
                      className={classes.fieldInput}
                      value={formik.values.mapping}
                      onChange={formik.handleChange}
                      disabled={modalMode === 'view'}
                      placeholder={getFieldPlaceholder(t, 'fields.mapping')}
                      autoComplete="off"
                    />
                  </div>
                </div>

                <div className={classes.fieldGroup}>
                  <label className={classes.fieldLabel} htmlFor="source-input">
                    {t('fields.source')}:
                  </label>
                  <div className={classes.inputWrapper}>
                    <input
                      id="source-input"
                      name="source"
                      type="text"
                      className={classes.fieldInput}
                      value={formik.values.source}
                      onChange={formik.handleChange}
                      disabled={modalMode === 'view'}
                      placeholder={getFieldPlaceholder(t, 'fields.source')}
                      autoComplete="off"
                    />
                  </div>
                </div>
              </div>

              {modalMode !== 'view' && (
                <div className={classes.formFooter}>
                  <GluuButton
                    type="submit"
                    disabled={isApplyDisabled}
                    loading={loading}
                    backgroundColor={themeColors.formFooter.back.backgroundColor}
                    textColor={themeColors.formFooter.back.textColor}
                    borderColor={themeColors.formFooter.back.borderColor}
                    useOpacityOnHover
                    hoverOpacity={OPACITY.OVERLAY}
                    style={{
                      minHeight: BUTTON_STYLES.height,
                      padding: `${BUTTON_STYLES.paddingY}px ${BUTTON_STYLES.paddingX}px`,
                      borderRadius: BUTTON_STYLES.borderRadius,
                      fontSize: BUTTON_STYLES.fontSize,
                      fontWeight: BUTTON_STYLES.fontWeight,
                      letterSpacing: BUTTON_STYLES.letterSpacing,
                    }}
                  >
                    {applyButtonLabel}
                  </GluuButton>
                </div>
              )}
            </form>
          </div>
        </div>
      </ModalLayer>
    </GluuLoader>
  ) : null

  const paginatedData = useMemo(
    () => listData.slice(page * rowsPerPage, (page + 1) * rowsPerPage),
    [listData, page, rowsPerPage],
  )

  const handlePageChange = useCallback((newPage: number) => {
    setPage(newPage)
  }, [])

  const handleRowsPerPageChange = useCallback((newRowsPerPage: number) => {
    setRowsPerPage(newRowsPerPage)
    setPage(0)
  }, [])

  const pagination = useMemo<PaginationConfig>(
    () => ({
      page,
      rowsPerPage,
      totalItems: listData.length,
      onPageChange: handlePageChange,
      onRowsPerPageChange: handleRowsPerPageChange,
    }),
    [page, rowsPerPage, listData.length, handlePageChange, handleRowsPerPageChange],
  )

  return (
    <GluuLoader blocking={loading && !showAddModal}>
      <GluuViewWrapper canShow={canReadAuth}>
        <div className={classes.page}>
          <GluuTable<AcrMappingTableRow>
            columns={columns}
            data={paginatedData}
            actions={actions}
            getRowKey={getRowKey}
            pagination={pagination}
            emptyMessage={t('messages.no_data')}
            loadFailed={isConfigError}
            onRetry={refetchConfig}
          />
        </div>
      </GluuViewWrapper>

      {modalContent !== null && createPortal(modalContent, document.body)}

      {itemToDelete && (
        <GluuCommitDialog
          handler={handleCloseDeleteModal}
          modal={deleteModal}
          onAccept={handleDeleteConfirm}
          label={deleteDialogLabel}
          feature=""
          autoCloseOnAccept
        />
      )}
    </GluuLoader>
  )
}

export default Aliases
