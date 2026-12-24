import store from 'Redux/store'
import type { AppDispatch } from '@/redux/hooks'
import { logger } from '@/utils/logger'
import { triggerWebhook } from '@/redux/features/webhookSlice'
import type { JsonValue } from 'Routes/Apps/Gluu/types/common'

export const triggerWebhookForFeature = (
  data: Record<string, JsonValue>,
  feature: string,
): void => {
  try {
    const dispatch: AppDispatch = store.dispatch
    dispatch(
      triggerWebhook({
        createdFeatureValue: data,
        feature,
      }),
    )
  } catch (error) {
    logger.error(
      `Failed to trigger webhook for feature "${feature}":`,
      error instanceof Error ? error : String(error),
    )
  }
}
