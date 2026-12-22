import dayjs from 'dayjs'
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import utc from 'dayjs/plugin/utc'
import type { Dayjs, OpUnitType, ManipulateType } from 'dayjs'

dayjs.extend(isSameOrBefore)
dayjs.extend(customParseFormat)
dayjs.extend(utc)

export type { Dayjs } from 'dayjs'

export const DATE_FORMATS = {
  DATE_ONLY: 'YYYY-MM-DD',
  DATETIME_SECONDS: 'YYYY-MM-DD HH:mm:ss',
  DATETIME_AMPM: 'YYYY-MM-DD h:mm:ss A',
  DATETIME_LONG: 'ddd, MMM DD, YYYY h:mm:ss A',
  MONTH_KEY: 'YYYYMM',
  TOKEN_DATETIME: 'YYYY/DD/MM HH:mm:ss',
  DATE_PICKER_DISPLAY: 'DD-MM-YYYY',
  DATE_PICKER_DISPLAY_US: 'MM/DD/YYYY',
  DATE_PICKER_DATETIME: 'DD-MM-YYYY HH:mm',
  // ISO-8601 local time — no Z suffix, so the server receives exactly what the user selected
  // without UTC conversion (toISOString() shifts dates for non-UTC users)
  API_DATETIME: 'YYYY-MM-DDTHH:mm:ss',
} as const

export const isSameOrBeforeDate = (
  date: string | number | Date | Dayjs,
  compareDate: string | number | Date | Dayjs,
  unit?: OpUnitType,
): boolean => {
  return dayjs(date).isSameOrBefore(compareDate, unit)
}

export const isAfterDate = (
  date: string | number | Date | Dayjs,
  compareDate: string | number | Date | Dayjs,
  unit?: OpUnitType,
): boolean => {
  return dayjs(date).isAfter(compareDate, unit)
}

export const isBeforeDate = (
  date: string | number | Date | Dayjs,
  compareDate: string | number | Date | Dayjs,
  unit?: OpUnitType,
): boolean => {
  return dayjs(date).isBefore(compareDate, unit)
}

export const isSameDate = (
  date: string | number | Date | Dayjs,
  compareDate: string | number | Date | Dayjs,
  unit?: OpUnitType,
): boolean => {
  return dayjs(date).isSame(compareDate, unit)
}

export const isValidDate = (date: string | number | Date | Dayjs | null | undefined): boolean => {
  if (date == null) return false
  return dayjs(date).isValid()
}

const FIRST_YEAR = 1900

export const MONTHS_PER_YEAR = 12

export const isCompleteDate = (date: Dayjs): boolean => date.isValid() && date.year() >= FIRST_YEAR

export const createDate = (
  date?: string | number | Date | Dayjs | null,
  format?: string,
): Dayjs => {
  if (date == null) {
    return dayjs()
  }
  if (format) {
    return dayjs(date, format)
  }
  return dayjs(date)
}

export const createUtcDate = (date?: string | number | Date | Dayjs | null): Dayjs => {
  if (date == null) {
    return dayjs.utc()
  }
  return dayjs.utc(date)
}

export const parseDateStrict = (date: string, format: string): Dayjs | null => {
  const parsed = dayjs(date, format, true)
  return parsed.isValid() ? parsed : null
}

export const formatDate = (
  date: string | number | Date | Dayjs | null | undefined,
  format: string = DATE_FORMATS.DATE_ONLY,
): string => {
  if (date == null) return ''
  const d = dayjs(date)
  return d.isValid() ? d.format(format) : ''
}

export const addDate = (
  date: string | number | Date | Dayjs,
  amount: number,
  unit: ManipulateType,
): Dayjs => {
  return dayjs(date).add(amount, unit)
}

export const subtractDate = (
  date: string | number | Date | Dayjs,
  amount: number,
  unit: ManipulateType,
): Dayjs => {
  return dayjs(date).subtract(amount, unit)
}

export const shortMonths = (language: string): string[] => {
  const { format } = new Intl.DateTimeFormat(language, { month: 'short', timeZone: 'UTC' })
  return Array.from({ length: MONTHS_PER_YEAR }, (_, month) =>
    format(Date.UTC(2000, month)).replace('.', ''),
  )
}

export const toApiDatetime = (date: Dayjs): string =>
  date.startOf('minute').format(DATE_FORMATS.API_DATETIME)

export const toApiEndDatetime = (date: Dayjs): string =>
  date.endOf('minute').format(DATE_FORMATS.API_DATETIME)
