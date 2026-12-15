const EMPTY_VALUE = ''

export const formatLicenseFieldValue = (value: string | number | null | undefined): string => {
  if (value == null) return EMPTY_VALUE
  if (typeof value === 'string' && value.trim() === '') return EMPTY_VALUE
  return String(value)
}
