import { type Dayjs } from '@/utils/dayjsUtils'
import { REGEX_AUDIT_LIST_TIMESTAMP } from '@/utils/regex'

export type DateLike = string | number | Date | Dayjs | null | undefined

export const hasBothDates = (startDate: DateLike, endDate: DateLike): boolean =>
  !!startDate && !!endDate

export const auditListTimestampRegex = REGEX_AUDIT_LIST_TIMESTAMP
