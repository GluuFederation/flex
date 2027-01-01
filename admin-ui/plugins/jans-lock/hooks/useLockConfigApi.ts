import { useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { useAppDispatch } from '@/redux/hooks'
import { updateToast } from 'Redux/features/toastSlice'
import {
  useGetLockProperties,
  usePatchLockProperties,
  getGetLockPropertiesQueryKey,
} from 'JansConfigApi'
import type { JsonValue } from 'Routes/Apps/Gluu/types/common'
import { UPDATE, useAuditContext } from '@/audit'
import { adminUiFeatures } from '@/constants'
import { logAuditUserAction } from '@/utils/AuditLogger'
import { getQueryErrorMessage } from '@/utils/errorHandler'
import { logger } from '@/utils/logger'
import { triggerWebhookForFeature } from '@/utils/triggerWebhookForFeature'
import { getLockAuditFields } from '../helper'
import type { PatchOperation } from '../types'

const API_LOCK_CONFIGURATION = 'api-lock-configuration'

export const useLockConfig = (canRead: boolean) => {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const query = useGetLockProperties({ query: { enabled: canRead } })

  useEffect(() => {
    if (!query.isError) return
    const errorMsg = getQueryErrorMessage(query.error, t('messages.error_in_loading'))
    dispatch(updateToast(true, 'error', errorMsg))
  }, [query.isError, query.error, dispatch, t])

  return query
}

export const useUpdateLockConfig = () => {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const queryClient = useQueryClient()
  const { client_id, userinfo } = useAuditContext()

  const { mutateAsync, isPending } = usePatchLockProperties({
    mutation: {
      onSuccess: (savedConfig) => {
        dispatch(updateToast(true, 'success', t('messages.success_in_saving')))
        queryClient.setQueryData(getGetLockPropertiesQueryKey(), savedConfig)
      },
      onError: (error: Error) => {
        const err = error as { response?: { data?: { message?: string } } }
        const errorMessage = err?.response?.data?.message || t('messages.error_in_saving')
        dispatch(updateToast(true, 'error', errorMessage))
      },
    },
  })

  const updateLockConfig = useCallback(
    async (patchOperations: PatchOperation[], userMessage: string) => {
      try {
        const savedConfig = await mutateAsync({ data: patchOperations })
        triggerWebhookForFeature(
          (savedConfig ?? {}) as Record<string, JsonValue>,
          adminUiFeatures.jans_link_write,
        )
      } catch {
        return
      }
      logAuditUserAction({
        userinfo,
        action: UPDATE,
        resource: API_LOCK_CONFIGURATION,
        message: userMessage,
        modifiedFields: getLockAuditFields(patchOperations),
        performedOn: 'jans-lock',
        client_id,
      }).catch((error) => {
        logger.error(
          'Audit logging failed for the Lock configuration:',
          error instanceof Error ? error : String(error),
        )
      })
    },
    [mutateAsync, userinfo, client_id],
  )

  return { updateLockConfig, isSaving: isPending }
}
