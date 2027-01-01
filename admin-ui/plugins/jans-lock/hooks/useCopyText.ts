import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppDispatch } from '@/redux/hooks'
import { updateToast } from 'Redux/features/toastSlice'
import { logger } from '@/utils/logger'

export const useCopyText = () => {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()

  return useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text)
        dispatch(updateToast(true, 'success', t('messages.copied')))
      } catch (error) {
        logger.error('Failed to copy Lock data:', error instanceof Error ? error : String(error))
        dispatch(updateToast(true, 'error', t('messages.copy_failed')))
      }
    },
    [dispatch, t],
  )
}
