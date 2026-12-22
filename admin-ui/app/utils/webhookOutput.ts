import { cloneDeep } from 'lodash-es'
import { REGEX_BRACED_PLACEHOLDER, regexForBracedKey } from '@/utils/regex'
import type { JsonValue } from 'Routes/Apps/Gluu/types/common'
import type { WebhookOutputItem, WebhookWithBody } from '@/redux/features/types/webhookTypes'

const getNestedValue = (obj: Record<string, JsonValue>, path: string): JsonValue | undefined => {
  return path.split('.').reduce<JsonValue | undefined>((acc, part) => {
    if (acc == null || typeof acc !== 'object') return undefined
    if (Array.isArray(acc)) {
      const index = Number(part)
      return Number.isInteger(index) && index >= 0 && index < acc.length
        ? (acc[index] as JsonValue | undefined)
        : undefined
    }
    return part in acc
      ? ((acc as Record<string, JsonValue>)[part] as JsonValue | undefined)
      : undefined
  }, obj as JsonValue)
}

export const webhookOutputObject = (
  enabledFeatureWebhooks: WebhookWithBody[],
  createdFeatureValue: Record<string, JsonValue>,
): WebhookOutputItem[] => {
  return enabledFeatureWebhooks.map((originalWebhook) => {
    const webhook = cloneDeep(originalWebhook) as WebhookWithBody & {
      httpRequestBody?: Record<string, JsonValue>
    }
    const url = webhook.url ?? ''
    const shortcodeValueMap: Record<string, JsonValue> = {}

    url.match(REGEX_BRACED_PLACEHOLDER)?.forEach((placeholder) => {
      const key = placeholder.slice(1, -1)
      const value = key?.includes('.')
        ? getNestedValue(createdFeatureValue, key)
        : createdFeatureValue[key]

      if (value !== undefined) {
        shortcodeValueMap[key] = value
        webhook.url = (webhook.url ?? '').replace(regexForBracedKey(key), String(value))
      }
    })

    if (webhook.httpRequestBody) {
      Object.keys(webhook.httpRequestBody).forEach((key) => {
        const templateValue = webhook.httpRequestBody![key]
        if (typeof templateValue === 'string' && templateValue.includes('{')) {
          let currentValue = templateValue
          templateValue.match(REGEX_BRACED_PLACEHOLDER)?.forEach((placeholder) => {
            const placeholderKey = placeholder.slice(1, -1)
            const value = placeholderKey.includes('.')
              ? getNestedValue(createdFeatureValue as Record<string, JsonValue>, placeholderKey)
              : createdFeatureValue[placeholderKey]
            if (value !== undefined) {
              currentValue = currentValue.replace(regexForBracedKey(placeholderKey), String(value))
              shortcodeValueMap[placeholderKey] = value
            }
          })
          webhook.httpRequestBody![key] = currentValue
        }
      })
    }

    return {
      webhookId: webhook.inum ?? '',
      shortcodeValueMap,
      url: webhook.url ?? '',
    }
  })
}
