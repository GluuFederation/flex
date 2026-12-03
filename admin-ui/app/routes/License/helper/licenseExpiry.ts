import type { LicenseResponse } from 'JansConfigApi'

const DAY_IN_MS = 24 * 60 * 60 * 1000

export const LICENSE_EXPIRY_WARNING_DAYS = 7

export const getDaysUntilLicenseExpiry = (
  validityPeriod: string | undefined,
  now: Date,
): number | null => {
  if (!validityPeriod) return null
  const expiresAt = new Date(validityPeriod).getTime()
  if (Number.isNaN(expiresAt)) return null
  return Math.ceil((expiresAt - now.getTime()) / DAY_IN_MS)
}

export const shouldWarnLicenseExpiry = (license: LicenseResponse, now: Date): boolean => {
  if (license.licenseExpired) return false
  const daysLeft = getDaysUntilLicenseExpiry(license.validityPeriod, now)
  return daysLeft !== null && daysLeft > 0 && daysLeft <= LICENSE_EXPIRY_WARNING_DAYS
}
