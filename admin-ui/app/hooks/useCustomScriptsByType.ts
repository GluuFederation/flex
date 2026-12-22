import { useEffect } from 'react'
import { useGetConfigScriptsByType, type GetConfigScriptsByTypeParams } from 'JansConfigApi'
import { useAppDispatch, useAppSelector } from '@/redux/hooks'
import { updateToast } from '@/redux/features/toastSlice'
import { getApiErrorDetail } from '@/utils/errorHandler'
import { DEFAULT_GC_TIME, DEFAULT_STALE_TIME } from '@/utils/queryUtils'

export const useCustomScriptsByType = (
  type: string,
  params?: Omit<GetConfigScriptsByTypeParams, 'type'>,
  options?: { enabled?: boolean },
) => {
  const dispatch = useAppDispatch()
  const hasSession = useAppSelector((state) => state.authReducer?.hasSession)

  const externalEnabled = options?.enabled ?? true
  const result = useGetConfigScriptsByType(type, params, {
    query: {
      enabled: !!type && hasSession === true && externalEnabled,
      staleTime: DEFAULT_STALE_TIME,
      gcTime: DEFAULT_GC_TIME,
      retry: false,
    },
  })

  const queryError = result.error
  useEffect(() => {
    if (queryError) {
      dispatch(updateToast(true, 'error', getApiErrorDetail(queryError)))
    }
  }, [queryError, dispatch])

  return result
}
