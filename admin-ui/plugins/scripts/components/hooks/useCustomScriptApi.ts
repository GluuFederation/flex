import { useCallback } from 'react'
import { useAppDispatch, useAppSelector } from '@/redux/hooks'
import { useQueryClient } from '@tanstack/react-query'
import type { UseMutationResult } from '@tanstack/react-query'
import {
  useGetConfigScriptsByInum,
  usePostConfigScripts,
  usePutConfigScripts,
  useDeleteConfigScriptsByInum,
  useGetCustomScriptType,
  getGetConfigScriptsQueryKey,
  getGetConfigScriptsByTypeQueryKey,
  getGetConfigScriptsByInumQueryKey,
  type CustomScript,
} from 'JansConfigApi'
import { CREATE, UPDATE, DELETION } from '@/audit/UserActionType'
import { logger } from '@/utils/logger'
import { triggerWebhook } from '@/redux/features/webhookSlice'
import type { TriggerWebhookReducerPayload } from '@/redux/features/types/webhookTypes'
import type { JsonValue } from 'Routes/Apps/Gluu/types/common'
import { adminUiFeatures } from '@/constants'
import type { AdditionalPayload } from 'Utils/TokenController'
import { logAuditAction } from '../helper'
import {
  SCRIPT_AUDIT_RESOURCE,
  SCRIPT_CACHE_CONFIG,
  QUERY_KEY_PREFIX_SCRIPTS_BY_TYPE,
  QUERY_KEY_PREFIX_SCRIPTS,
} from '../constants'
import type { ScriptType } from '../types/customScript'

interface WebhookPayload {
  createdFeatureValue: CustomScript | { inum: string }
  feature?: string
}

const useWebhookTrigger = () => {
  const dispatch = useAppDispatch()

  return useCallback(
    (payload: WebhookPayload) => {
      try {
        dispatch(
          triggerWebhook({
            createdFeatureValue: payload.createdFeatureValue as Record<string, JsonValue>,
            feature: payload.feature,
          } as TriggerWebhookReducerPayload),
        )
      } catch (error) {
        logger.error('Failed to trigger webhook:', error instanceof Error ? error : String(error))
      }
    },
    [dispatch],
  )
}

export const useCustomScript = (inum: string) => {
  const hasSession = useAppSelector((state) => state.authReducer?.hasSession)

  return useGetConfigScriptsByInum(inum, {
    query: {
      enabled: !!inum && hasSession === true,
      staleTime: SCRIPT_CACHE_CONFIG.SINGLE_SCRIPT_STALE_TIME,
      refetchOnMount: 'always',
      retry: false,
    },
  })
}

export const useCreateCustomScript = (): UseMutationResult<
  CustomScript,
  void,
  { data: CustomScript; actionMessage?: string },
  void
> => {
  const queryClient = useQueryClient()
  const webhookTrigger = useWebhookTrigger()
  const baseMutation = usePostConfigScripts()

  return {
    ...baseMutation,
    mutateAsync: async (variables: { data: CustomScript; actionMessage?: string }) => {
      const { actionMessage, ...baseVariables } = variables
      const result = await baseMutation.mutateAsync(baseVariables)

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetConfigScriptsQueryKey() }),
        queryClient.invalidateQueries({
          queryKey: getGetConfigScriptsByTypeQueryKey(variables.data.scriptType || ''),
        }),
      ])

      webhookTrigger({ createdFeatureValue: result, feature: adminUiFeatures.custom_script_write })
      await logAuditAction(CREATE, SCRIPT_AUDIT_RESOURCE, {
        action: {
          action_data: structuredClone(variables.data),
          action_message: actionMessage,
        },
      } as AdditionalPayload)

      return result
    },
  } as UseMutationResult<CustomScript, void, { data: CustomScript; actionMessage?: string }, void>
}

export const useUpdateCustomScript = (): UseMutationResult<
  CustomScript,
  void,
  { data: CustomScript; actionMessage?: string },
  void
> => {
  const queryClient = useQueryClient()
  const webhookTrigger = useWebhookTrigger()
  const baseMutation = usePutConfigScripts()

  return {
    ...baseMutation,
    mutateAsync: async (variables: { data: CustomScript; actionMessage?: string }) => {
      const { actionMessage, ...baseVariables } = variables
      const result = await baseMutation.mutateAsync(baseVariables)

      const inumToInvalidate = result.inum ?? variables.data.inum
      if (inumToInvalidate) {
        queryClient.setQueryData(getGetConfigScriptsByInumQueryKey(inumToInvalidate), result)
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetConfigScriptsQueryKey() }),
        queryClient.invalidateQueries({
          queryKey: getGetConfigScriptsByTypeQueryKey(variables.data.scriptType || ''),
        }),
        inumToInvalidate
          ? queryClient.invalidateQueries({
              queryKey: getGetConfigScriptsByInumQueryKey(inumToInvalidate),
            })
          : Promise.resolve(),
      ])

      webhookTrigger({ createdFeatureValue: result, feature: adminUiFeatures.custom_script_write })
      await logAuditAction(UPDATE, SCRIPT_AUDIT_RESOURCE, {
        action: {
          action_data: structuredClone(variables.data),
          action_message: actionMessage,
        },
      } as AdditionalPayload)

      return result
    },
  } as UseMutationResult<CustomScript, void, { data: CustomScript; actionMessage?: string }, void>
}

export const useDeleteCustomScript = () => {
  const queryClient = useQueryClient()
  const webhookTrigger = useWebhookTrigger()
  const baseMutation = useDeleteConfigScriptsByInum()

  return {
    ...baseMutation,
    mutateAsync: async (variables: { inum: string; actionMessage?: string }) => {
      const { actionMessage, ...baseVariables } = variables
      const result = await baseMutation.mutateAsync(baseVariables)

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetConfigScriptsQueryKey() }),
        queryClient.invalidateQueries({
          predicate: (query) => {
            const queryKey = query.queryKey
            if (!Array.isArray(queryKey) || typeof queryKey[0] !== 'string') {
              return false
            }
            const key = queryKey[0]
            return (
              key.startsWith(QUERY_KEY_PREFIX_SCRIPTS_BY_TYPE) ||
              key.startsWith(QUERY_KEY_PREFIX_SCRIPTS)
            )
          },
        }),
      ])

      webhookTrigger({
        createdFeatureValue: { inum: variables.inum },
        feature: adminUiFeatures.custom_script_delete,
      })
      await logAuditAction(DELETION, SCRIPT_AUDIT_RESOURCE, {
        action: { action_data: { inum: variables.inum } },
        message: actionMessage,
      })

      return result
    },
  }
}

export const useCustomScriptTypes = () => {
  const hasSession = useAppSelector((state) => state.authReducer?.hasSession)

  return useGetCustomScriptType({
    query: {
      enabled: hasSession === true,
      retry: false,
      select: (data: string[]): ScriptType[] => {
        if (!data || !Array.isArray(data)) {
          return []
        }

        return data.map((type: string) => {
          if (!type) {
            return { value: '', name: '' }
          }

          if (type.includes('_')) {
            const words = type.split('_')
            const formattedWords = words.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            return {
              value: type,
              name: formattedWords.join(' '),
            }
          }

          return {
            value: type,
            name: type.charAt(0).toUpperCase() + type.slice(1),
          }
        })
      },
      staleTime: SCRIPT_CACHE_CONFIG.SCRIPT_TYPES_STALE_TIME,
      gcTime: SCRIPT_CACHE_CONFIG.SCRIPT_TYPES_GC_TIME,
    },
  })
}
