import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import {
  useGetLockPolicyStores,
  usePostLockPolicyStore,
  useDeleteLockPolicyStore,
  getGetLockPolicyStoresQueryKey,
  getGetLockPropertiesQueryKey,
  getGetLockPropertiesQueryOptions,
} from 'JansConfigApi'
import { useAppDispatch } from '@/redux/hooks'
import { updateToast } from 'Redux/features/toastSlice'
import { CREATE, DELETION, UPDATE, useAuditContext } from '@/audit'
import { logAuditUserAction } from '@/utils/AuditLogger'
import { getErrorMessage, type CaughtError } from '@/utils/errorHandler'
import { invalidateQueriesByKey } from '@/utils/queryUtils'
import { logger } from '@/utils/logger'
import { triggerWebhookForFeature } from '@/utils/triggerWebhookForFeature'
import { adminUiFeatures } from '@/constants'
import type { JsonValue } from 'Routes/Apps/Gluu/types/common'
import { redactUri, toLockPolicySources } from '../helper'
import type { LockPolicySource, PolicySourceChange } from '../types'

const API_LOCK_POLICY_STORES = 'api-lock-policy-stores'

export const usePolicySources = (canRead: boolean) => {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const queryClient = useQueryClient()
  const { client_id, userinfo } = useAuditContext()

  const { data, isFetching, isError, refetch } = useGetLockPolicyStores({
    query: { enabled: canRead, refetchOnMount: 'always' },
  })
  const { mutateAsync: postSource, isPending: isSaving } = usePostLockPolicyStore()
  const { mutateAsync: deleteSource, isPending: isRemoving } = useDeleteLockPolicyStore()

  const sources = useMemo(() => toLockPolicySources(data), [data])

  const refresh = useCallback(() => {
    void invalidateQueriesByKey(queryClient, getGetLockPolicyStoresQueryKey())
    void invalidateQueriesByKey(queryClient, getGetLockPropertiesQueryKey())
  }, [queryClient])

  const audit = useCallback(
    (action: string, { policyStoreUri, enabled }: LockPolicySource, message: string) => {
      logAuditUserAction({
        userinfo,
        action,
        resource: API_LOCK_POLICY_STORES,
        message,
        client_id,
        payload: { policyStoreUri: redactUri(policyStoreUri), enabled },
      }).catch((error) => {
        logger.error(
          'Audit logging failed for Lock policy source:',
          error instanceof Error ? error : String(error),
        )
      })
    },
    [userinfo, client_id],
  )

  const runWebhooks = useCallback(async () => {
    const config = await queryClient.query(getGetLockPropertiesQueryOptions()).catch(() => ({}))
    triggerWebhookForFeature(config as Record<string, JsonValue>, adminUiFeatures.jans_link_write)
  }, [queryClient])

  const applyChange = useCallback(
    async ({ request, action, source, message, successKey, errorKey }: PolicySourceChange) => {
      try {
        await request()
        audit(action, source, message)
        dispatch(updateToast(true, 'success', t(successKey)))
      } catch (error) {
        const text = getErrorMessage(error as CaughtError, errorKey, t)
        dispatch(updateToast(true, 'error', text))
        throw error
      } finally {
        refresh()
      }
      void runWebhooks()
    },
    [audit, dispatch, refresh, runWebhooks, t],
  )

  const savePolicySource = useCallback(
    (source: LockPolicySource, isNew: boolean, message: string) =>
      applyChange({
        request: () => postSource({ data: source }),
        action: isNew ? CREATE : UPDATE,
        source,
        message,
        successKey: 'messages.lock_policy_source_saved',
        errorKey: 'messages.lock_policy_source_save_failed',
      }),
    [applyChange, postSource],
  )

  const removePolicySource = useCallback(
    (source: LockPolicySource, message: string) =>
      applyChange({
        request: () => deleteSource({ params: { policyStoreUri: source.policyStoreUri } }),
        action: DELETION,
        source,
        message,
        successKey: 'messages.lock_policy_source_removed',
        errorKey: 'messages.lock_policy_source_remove_failed',
      }),
    [applyChange, deleteSource],
  )

  return {
    sources,
    isFetching,
    isError,
    refetch,
    refresh,
    savePolicySource,
    removePolicySource,
    isBusy: isSaving || isRemoving,
  }
}
