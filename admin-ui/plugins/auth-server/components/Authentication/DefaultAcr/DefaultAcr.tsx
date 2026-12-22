import React, { useEffect, useState, useMemo, useCallback } from 'react'
import useMediaQuery from '@mui/material/useMediaQuery'
import { MOBILE_MEDIA_QUERY, DEFAULT_SCRIPT_TYPE, MAX_AGAMA_PROJECTS_FOR_ACR } from '@/constants'
import { useAppDispatch } from '@/redux/hooks'
import { useFormik } from 'formik'
import { useQueryClient } from '@tanstack/react-query'
import { usePermission } from '@/cedarling/hooks/usePermission'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'
import { useTranslation } from 'react-i18next'
import SetTitle from 'Utils/SetTitle'
import {
  useGetAgamaPrj,
  useGetAcrs,
  usePutAcrs,
  getGetAcrsQueryKey,
  type AuthenticationMethod,
} from 'JansConfigApi'
import GluuCommitDialog from 'Routes/Apps/Gluu/GluuCommitDialog'
import { Form } from 'Components'
import GluuSelectRow from 'Routes/Apps/Gluu/GluuSelectRow'
import GluuThemeFormFooter from 'Routes/Apps/Gluu/GluuThemeFormFooter'
import GluuLoader from '@/routes/Apps/Gluu/GluuLoader'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { useCustomScriptsByType } from '@/hooks/useCustomScriptsByType'
import { buildAgamaFlowsArray, buildDropdownOptions } from '@/utils/acrOptions'
import type { DropdownOption } from '@/utils/types'
import { hasPendingDeployment } from '../Acrs/helper/acrUtils'
import { updateToast } from 'Redux/features/toastSlice'
import { useAcrAudit, usePendingDeploymentPolling } from '../Acrs/hooks'
import { DEFAULT_THEME } from '@/context/theme/constants'
import { logger } from '@/utils/logger'
import { useStyles } from './DefaultAcr.style'
import { AUTH_RESOURCE_ID } from '../constants'
import type { DefaultAcrFormValues } from '../types'

const DefaultAcr = (): React.ReactElement => {
  const { canRead: canReadAuth, canWrite: canWriteAuth } = usePermission(AUTH_RESOURCE_ID)
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
  const dispatch = useAppDispatch()
  const queryClient = useQueryClient()
  const { logAcrUpdate } = useAcrAudit()
  const { t } = useTranslation()

  const { state: themeState } = useTheme()
  const selectedTheme = themeState.theme || DEFAULT_THEME
  const themeColors = useMemo(() => getThemeColor(selectedTheme), [selectedTheme])
  const { classes } = useStyles({ themeColors })

  const [modal, setModal] = useState<boolean>(false)

  const { data: scriptsResponse, isFetching: scriptsFetching } = useCustomScriptsByType(
    DEFAULT_SCRIPT_TYPE,
    undefined,
    { enabled: canReadAuth },
  )
  const {
    data: acrs,
    isFetching: acrFetching,
    error: acrError,
  } = useGetAcrs({
    query: {
      enabled: canReadAuth,
    },
  })
  const pollPendingDeployments = usePendingDeploymentPolling()
  const {
    data: projectsResponse,
    isFetching: agamaFetching,
    error,
  } = useGetAgamaPrj(
    { count: MAX_AGAMA_PROJECTS_FOR_ACR, start: 0 },
    { query: { enabled: canReadAuth, refetchInterval: pollPendingDeployments } },
  )

  const handleUpdateSuccess = useCallback(() => {
    dispatch(updateToast(true, 'success'))
    queryClient.invalidateQueries({ queryKey: getGetAcrsQueryKey() })
  }, [dispatch, queryClient])

  const handleUpdateError = useCallback(
    (error: Error) => {
      const errorMessage = error?.message || 'Failed to update default ACR'
      dispatch(updateToast(true, 'error', errorMessage))
    },
    [dispatch],
  )

  const putAcrsMutation = usePutAcrs({
    mutation: {
      onSuccess: handleUpdateSuccess,
      onError: handleUpdateError,
    },
  })

  SetTitle(t('titles.authentication'))

  useEffect(() => {
    if (acrError) {
      const errorMessage = (acrError as Error)?.message || 'Failed to fetch ACR configuration'
      dispatch(updateToast(true, 'error', errorMessage))
    }
  }, [acrError, dispatch])

  useEffect(() => {
    if (error) {
      const errorMessage =
        (error as Error)?.message ||
        'Failed to fetch Agama projects. Only showing authentication scripts.'
      dispatch(updateToast(true, 'error', errorMessage))
    }
  }, [error, dispatch])

  const authScripts = useMemo<DropdownOption[]>(() => {
    const filteredScripts = (scriptsResponse?.entries || [])
      .filter((item) => item?.enabled)
      .map((item) => ({ key: item.name as string, value: item.name as string }))
    const agamaList = projectsResponse?.entries || []
    const agamaFlows = buildAgamaFlowsArray(agamaList)
    const dropdownOptions = buildDropdownOptions(filteredScripts, agamaFlows)

    return dropdownOptions
  }, [scriptsResponse, projectsResponse])

  const toggle = useCallback((): void => {
    setModal((prev) => !prev)
  }, [])

  const initialValues: DefaultAcrFormValues = useMemo(
    () => ({ defaultAcr: acrs?.defaultAcr ?? '' }),
    [acrs?.defaultAcr],
  )

  const formik = useFormik<DefaultAcrFormValues>({
    initialValues,
    enableReinitialize: true,
    onSubmit: () => {
      if (canWriteAuth && !isMobile) {
        setModal(true)
      }
    },
  })

  const handleCancel = useCallback((): void => {
    formik.resetForm()
  }, [formik])

  const submitForm = async (userMessage: string): Promise<void> => {
    if (!canWriteAuth) {
      return
    }
    const acrValue = formik.values.defaultAcr
    if (!acrValue) {
      return
    }

    const newAcr: AuthenticationMethod = { defaultAcr: acrValue }
    try {
      await putAcrsMutation.mutateAsync({ data: newAcr })
      try {
        await logAcrUpdate(newAcr, userMessage, { defaultAcr: acrValue })
      } catch (auditError) {
        logger.error(
          'Failed to log ACR update:',
          auditError instanceof Error ? auditError : String(auditError),
        )
        dispatch(
          updateToast(
            true,
            'warning',
            t('messages.audit_log_failed', 'Update succeeded, but audit logging failed'),
          ),
        )
      }
    } catch (error) {
      logger.error('Failed to update ACR:', error instanceof Error ? error : String(error))
    }
  }

  return (
    <GluuLoader
      blocking={
        scriptsFetching ||
        (agamaFetching && !hasPendingDeployment(projectsResponse?.entries)) ||
        acrFetching ||
        putAcrsMutation.isPending
      }
    >
      <Form onSubmit={formik.handleSubmit}>
        <GluuCommitDialog handler={toggle} modal={modal} onAccept={submitForm} />
        <div
          className={`${classes.defaultAcrSection} ${classes.formLabels} ${classes.formWithInputs}`}
        >
          <GluuViewWrapper canShow={canReadAuth}>
            <div className={classes.fieldItem}>
              <GluuSelectRow
                name="defaultAcr"
                label="fields.default_acr"
                lsize={12}
                rsize={12}
                value={formik.values.defaultAcr}
                formik={formik}
                values={authScripts}
                disabled={isMobile}
                doc_category="json_properties"
                doc_entry="defaultAcr"
              />
            </div>
          </GluuViewWrapper>
        </div>
        {isMobile ? (
          <GluuThemeFormFooter hideDivider showBack />
        ) : (
          canWriteAuth && (
            <GluuThemeFormFooter
              hideDivider
              showBack
              showCancel
              showApply
              applyButtonType="submit"
              onCancel={handleCancel}
              disableCancel={!formik.dirty}
              disableApply={!formik.dirty}
              isLoading={putAcrsMutation.isPending}
            />
          )
        )}
      </Form>
    </GluuLoader>
  )
}

export default DefaultAcr
