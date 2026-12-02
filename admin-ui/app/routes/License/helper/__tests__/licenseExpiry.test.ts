import {
  LICENSE_EXPIRY_WARNING_DAYS,
  getDaysUntilLicenseExpiry,
  shouldWarnLicenseExpiry,
} from '../licenseExpiry'

const NOW = new Date('2027-01-01T10:00:00')

describe('getDaysUntilLicenseExpiry', () => {
  it('returns null when there is no validity period', () => {
    expect(getDaysUntilLicenseExpiry(undefined, NOW)).toBeNull()
    expect(getDaysUntilLicenseExpiry('', NOW)).toBeNull()
  })

  it('returns null for a value that is not a date', () => {
    expect(getDaysUntilLicenseExpiry('not-a-date', NOW)).toBeNull()
  })

  it('counts a part of a day as a full day left', () => {
    expect(getDaysUntilLicenseExpiry('2027-01-05T00:00:00', NOW)).toBe(4)
    expect(getDaysUntilLicenseExpiry('2027-01-01T12:00:00', NOW)).toBe(1)
  })

  it('returns a negative number once the date has passed', () => {
    expect(getDaysUntilLicenseExpiry('2026-12-30T00:00:00', NOW)).toBeLessThan(0)
  })
})

describe('shouldWarnLicenseExpiry', () => {
  it(`warns when the license expires within ${LICENSE_EXPIRY_WARNING_DAYS} days`, () => {
    expect(shouldWarnLicenseExpiry({ validityPeriod: '2027-01-08T00:00:00' }, NOW)).toBe(true)
    expect(shouldWarnLicenseExpiry({ validityPeriod: '2027-01-01T12:00:00' }, NOW)).toBe(true)
  })

  it('does not warn when more than 7 days are left', () => {
    expect(shouldWarnLicenseExpiry({ validityPeriod: '2027-01-09T00:00:00' }, NOW)).toBe(false)
  })

  it('does not warn for a license that has already expired', () => {
    expect(
      shouldWarnLicenseExpiry({ validityPeriod: '2027-01-05T00:00:00', licenseExpired: true }, NOW),
    ).toBe(false)
    expect(shouldWarnLicenseExpiry({ validityPeriod: '2026-12-30T00:00:00' }, NOW)).toBe(false)
    expect(shouldWarnLicenseExpiry({ validityPeriod: '2027-01-01T06:00:00' }, NOW)).toBe(false)
  })

  it('does not warn when the expiry date is unknown', () => {
    expect(shouldWarnLicenseExpiry({}, NOW)).toBe(false)
  })
})
