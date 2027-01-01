import * as Yup from 'yup'
import type {
  HealthEntry,
  LogEntry,
  RequestLockHealthRecordsEventRangeParams,
  RequestLockLogRecordsEventRangeParams,
  TelemetryEntry,
} from 'JansConfigApi'
import { UNKNOWN_STATUS, type ServiceStatusValue } from '@/constants'
import {
  DATE_FORMATS,
  createDate,
  createUtcDate,
  formatDate,
  isAfterDate,
  isCompleteDate,
  subtractDate,
  type Dayjs,
} from '@/utils/dayjsUtils'
import { REGEX_CEDAR_ACTION_NAME } from '@/utils/regex'
import type {
  CounterMap,
  EntrySearchValues,
  KeyValueRow,
  KeyValueView,
  LockDateRange,
  LockLogRow,
  LockNodeHealth,
  LockTelemetryRow,
  LockTone,
} from '../types'

export const SEARCH_LIMIT = 1000
export const HEALTH_REPORT_LIMIT = 10000
const HEALTH_REPORT_HOURS = 1
export const TIME_FORMAT = 'HH:mm:ss'

const OK_VALUES = [
  'ok',
  'success',
  'running',
  'healthy',
  'up',
  'active',
  'allow',
  'resolved',
  'committed',
]
const ERROR_VALUES = [
  'error',
  'failure',
  'failed',
  'stopped',
  'down',
  'deny',
  'critical',
  'fatal',
  'conflict',
  'denied',
  'void',
]
const QUIET_VALUES = ['removed', 'not_assessed']
const QUIET_SEVERITIES = ['trace', 'debug', 'info']
const STATUS_ORDER: ServiceStatusValue[] = ['down', 'degraded', UNKNOWN_STATUS, 'up']

const getLastMonth = () => ({
  startDate: subtractDate(createDate(), 1, 'month').startOf('day'),
  endDate: createDate().endOf('day').millisecond(0),
})

export const isSameRange = (first: LockDateRange, second: LockDateRange): boolean =>
  first.startDate?.startOf('minute').valueOf() === second.startDate?.startOf('minute').valueOf() &&
  first.endDate?.startOf('minute').valueOf() === second.endDate?.startOf('minute').valueOf()

export const isLastMonth = (range: LockDateRange): boolean => isSameRange(getLastMonth(), range)

export const getEntrySearchDefaults = (): EntrySearchValues => ({
  ...getLastMonth(),
  requestId: '',
  policyStoreId: '',
  policyStoreVersion: '',
  pattern: '',
})

const formatServerTime = (value: string | undefined, format: string): string =>
  value ? formatDate(createUtcDate(value).local(), format) : ''

export const formatDateTime = (value: string | undefined, timeFormat = TIME_FORMAT): string =>
  formatServerTime(value, `${DATE_FORMATS.DATE_PICKER_DISPLAY} ${timeFormat}`)

export const toDateAndTime = (value: string | undefined, timeFormat: string) => ({
  date: formatServerTime(value, DATE_FORMATS.DATE_PICKER_DISPLAY),
  time: formatServerTime(value, timeFormat),
})

export const toUtcStart = (date: Dayjs | null): string =>
  createDate(date).startOf('minute').toISOString()

export const toUtcEnd = (date: Dayjs | null): string =>
  createDate(date).endOf('minute').toISOString()

export const getEntryRangeParams = ({
  startDate,
  endDate,
}: LockDateRange): RequestLockLogRecordsEventRangeParams => ({
  eventStartDate: toUtcStart(startDate),
  eventEndDate: toUtcEnd(endDate),
  limit: SEARCH_LIMIT,
})

export const getFilledFields = <K extends string>(fields: Record<K, string>) => {
  const filled: Partial<Record<K, string>> = {}
  for (const name in fields) {
    const value = fields[name].trim()
    if (value) filled[name] = value
  }
  return filled
}

export const getLogSearchParams = (
  values: EntrySearchValues,
): RequestLockLogRecordsEventRangeParams => {
  const { requestId, policyStoreId, policyStoreVersion } = values
  return {
    ...getEntryRangeParams(values),
    ...getFilledFields({ requestId, policyStoreId, policyStoreVersion }),
  }
}

const isUsableDate = (date?: Dayjs | null): date is Dayjs => date != null && isCompleteDate(date)

export const isDateRangeInOrder = (
  endDate: Dayjs | null | undefined,
  { parent }: { parent: { startDate?: Dayjs | null } },
): boolean =>
  !isUsableDate(endDate) ||
  !isUsableDate(parent.startDate) ||
  !isAfterDate(parent.startDate, endDate)

const requiredDate = Yup.mixed<Dayjs>()
  .nullable()
  .test('date', 'messages.both_dates_required', isUsableDate)

export const dateRangeFields = {
  startDate: requiredDate,
  endDate: requiredDate.test('order', 'messages.start_date_after_end', isDateRangeInOrder),
}

export const entrySearchSchema = Yup.object(dateRangeFields)

export const getStatusTone = (value: string): LockTone => {
  const status = value.toLowerCase()
  if (OK_VALUES.includes(status)) return 'ok'
  if (QUIET_VALUES.includes(status)) return 'plain'
  return ERROR_VALUES.includes(status) ? 'error' : 'warning'
}

export const getSeverityTone = (value: string): LockTone =>
  QUIET_SEVERITIES.includes(value.toLowerCase()) ? 'neutral' : getStatusTone(value)

const sortByNewest = <T>(entries: T[], getTime: (entry: T) => string | undefined): T[] =>
  entries
    .map((entry) => ({ entry, time: createUtcDate(getTime(entry) ?? '').valueOf() || 0 }))
    .sort((first, second) => second.time - first.time)
    .map(({ entry }) => entry)

export const getActionName = (action = ''): string =>
  REGEX_CEDAR_ACTION_NAME.exec(action)?.[1] ?? action

export const toLogRows = (entries: LogEntry[] | undefined): LockLogRow[] =>
  sortByNewest(entries ?? [], ({ eventTime }) => eventTime).map((entry, index) => ({
    id: entry.inum ?? `entry-${index}`,
    serial: index + 1,
    ...toDateAndTime(entry.eventTime, TIME_FORMAT),
    logEntry: [entry.principalId, getActionName(entry.action), entry.requestedResource]
      .filter(Boolean)
      .join(' '),
    decision: entry.decisionResult ?? '',
    entry,
  }))

export const toTelemetryRows = (entries: TelemetryEntry[] | undefined): LockTelemetryRow[] =>
  sortByNewest(entries ?? [], ({ creationDate }) => creationDate).map((entry, index) => ({
    id: entry.inum ?? `entry-${index}`,
    ...toDateAndTime(entry.creationDate, TIME_FORMAT),
    service: entry.service ?? '',
    nodeName: entry.nodeName ?? '',
    status: entry.status ?? '',
    intervalSecs: entry.intervalSecs,
    policyStats: entry.policyStats ?? {},
    errorCounters: entry.errorCounters ?? {},
    operationalStats: entry.operationalStats ?? {},
  }))

export const filterTelemetryRows = (
  rows: LockTelemetryRow[],
  pattern: string,
): LockTelemetryRow[] => {
  const needle = pattern.trim().toLowerCase()
  return rows.filter(({ service, nodeName, status }) =>
    [service, nodeName, status].some((value) => value.toLowerCase().includes(needle)),
  )
}

export const getRecentReportParams = (): RequestLockHealthRecordsEventRangeParams => ({
  ...getEntryRangeParams({
    startDate: subtractDate(createDate(), HEALTH_REPORT_HOURS, 'hour'),
    endDate: createDate(),
  }),
  limit: HEALTH_REPORT_LIMIT,
})

const isOk = (state: string): boolean => getStatusTone(state) === 'ok'

const getNodeStatus = (status: string, notOkCount: number): ServiceStatusValue => {
  const tone = getStatusTone(status)
  if (tone === 'error') return 'down'
  if (tone === 'ok') return notOkCount === 0 ? 'up' : 'degraded'
  return status.toLowerCase() === 'degraded' ? 'degraded' : UNKNOWN_STATUS
}

export const toNodeHealth = (reports: HealthEntry[] | undefined): LockNodeHealth[] => {
  const nodes = new Map<string, LockNodeHealth>()
  sortByNewest(reports ?? [], ({ eventTime }) => eventTime).forEach((report) => {
    const service = report.service ?? ''
    const nodeName = report.nodeName ?? ''
    const id = `${service}/${nodeName}`
    if (nodes.has(id)) return
    const components = Object.entries(report.engineStatus ?? {})
      .map(([component, state]) => ({ component, state: state ?? '' }))
      .sort((first, second) => Number(isOk(first.state)) - Number(isOk(second.state)))
    const notOkCount = components.filter(({ state }) => !isOk(state)).length
    nodes.set(id, {
      id,
      date: formatServerTime(report.eventTime, DATE_FORMATS.DATE_PICKER_DISPLAY),
      time: formatServerTime(report.eventTime, TIME_FORMAT),
      service,
      nodeName,
      status: getNodeStatus(report.status ?? '', notOkCount),
      components,
      notOkCount,
    })
  })
  return [...nodes.values()].sort(
    (first, second) =>
      STATUS_ORDER.indexOf(first.status) - STATUS_ORDER.indexOf(second.status) ||
      first.id.localeCompare(second.id),
  )
}

export const filterNodeHealth = (
  nodes: LockNodeHealth[],
  pattern: string,
  getStatusLabel: (status: ServiceStatusValue) => string,
): LockNodeHealth[] => {
  const needle = pattern.trim().toLowerCase()
  return nodes.filter(
    ({ service, nodeName, status }) =>
      service.toLowerCase().includes(needle) ||
      nodeName.toLowerCase().includes(needle) ||
      getStatusLabel(status).toLowerCase().startsWith(needle),
  )
}

export const sumValues = (values: number[]): number =>
  values.reduce((total, value) => total + value, 0)

export const getMetricGroup = (key: string): string => key.slice(0, Math.max(0, key.indexOf('.')))

export const toKeyValueRows = (
  entries: CounterMap,
  pattern: string,
  view: KeyValueView,
): KeyValueRow[] => {
  const needle = pattern.trim().toLowerCase()
  const rows = Object.entries(entries)
    .map(([key, value]) => ({ key, value }))
    .filter(({ key }) => key.toLowerCase().includes(needle))
  return rows.sort(
    (first, second) =>
      (view === 'highest' ? second.value - first.value : 0) || first.key.localeCompare(second.key),
  )
}
