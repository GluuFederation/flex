import type { ApiError, CaughtError } from './types'

export type { ApiError, CaughtError }

type DetailApiError = ApiError<string | { message?: string }>

const isApiError = (error: CaughtError): error is ApiError => {
  return typeof error === 'object' && error !== null && 'response' in error
}

const resolveErrorMessage = (error: CaughtError, getFallback: () => string): string => {
  if (isApiError(error)) {
    return (
      error?.response?.data?.responseMessage ??
      error?.response?.data?.message ??
      error?.message ??
      getFallback()
    )
  }
  if (error instanceof Error) {
    return error.message || getFallback()
  }
  return getFallback()
}

export const getErrorMessage = (
  error: CaughtError,
  fallbackKey: string,
  t: (key: string) => string,
): string => {
  return resolveErrorMessage(error, () => t(fallbackKey))
}

export const getQueryErrorMessage = (
  error: Error | ApiError | object | string | void | null | undefined,
  fallback: string,
): string => {
  if (typeof error === 'string') {
    return error.trim() || fallback
  }
  if (error !== null && error !== undefined && typeof error === 'object') {
    if ('response' in error) {
      const typedError = error as ApiError
      return (
        typedError.response?.data?.responseMessage ??
        typedError.response?.data?.message ??
        typedError.message ??
        fallback
      )
    }
    if ('message' in error && typeof (error as { message?: string }).message === 'string') {
      return (error as { message: string }).message.trim() || fallback
    }
  }
  return fallback
}

export const getApiErrorDetail = (
  error: Error | DetailApiError | string | null | undefined,
): string => {
  if (!error) return ''
  if (typeof error === 'string') return error

  if ('response' in error) {
    const data = (error as DetailApiError).response?.data
    if (typeof data === 'string' && data.trim()) return data
    if (data && typeof data === 'object' && typeof data.message === 'string') return data.message
  }
  if ('message' in error && typeof error.message === 'string') {
    return error.message
  }
  return String(error)
}
