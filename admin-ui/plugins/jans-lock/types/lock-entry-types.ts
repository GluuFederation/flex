import type { ReactNode } from 'react'
import type { FormikProps } from 'formik'
import type { TFunction } from 'i18next'
import type { QueryKey } from '@tanstack/react-query'
import type { ObjectSchema } from 'yup'
import type { LogEntry } from 'JansConfigApi'
import type { ColumnDef } from '@/components/GluuTable'
import type { ServiceStatusValue } from '@/constants'
import type { usePaginationState } from '@/utils/pagingUtils'
import type { Dayjs } from '@/utils/dayjsUtils'

export type LockDateRange = {
  startDate: Dayjs | null
  endDate: Dayjs | null
}

export type EntrySearchValues = LockDateRange & {
  requestId: string
  policyStoreId: string
  policyStoreVersion: string
}

type LockSearchForm<V extends LockDateRange> = Pick<
  FormikProps<V>,
  | 'values'
  | 'initialValues'
  | 'getFieldProps'
  | 'getFieldMeta'
  | 'setFieldValue'
  | 'setValues'
  | 'handleSubmit'
  | 'submitForm'
  | 'submitCount'
>

export type PagingState = Omit<ReturnType<typeof usePaginationState>, 'onPagingSizeSync'>

export type LockSearchOptions<TValues extends LockDateRange, TParams extends object> = {
  getDefaults: () => TValues
  getSchema: (t: TFunction) => ObjectSchema<Partial<LockDateRange>>
  toParams: (values: TValues) => TParams
  getQueryKey: (params: TParams) => QueryKey
  getRoute?: (values: TValues) => string | undefined
  exact?: boolean
}

export type LockSearchField = {
  name: string
  label: string
  placeholder?: string
  maxLength?: number
  required?: boolean
}

type LockSearchBy<T extends string> = {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}

export type LockSearchCardProps<T extends string, V extends LockDateRange> = {
  form: LockSearchForm<V>
  searchBy?: LockSearchBy<T>
  fields?: LockSearchField[]
  showDates?: boolean
  datesOptional?: boolean
  startDateLabel?: string
  endDateLabel?: string
  onRefresh: () => void
  refreshDisabled?: boolean
  loading: boolean
}

export type LockTone = 'ok' | 'warning' | 'error' | 'neutral'

export type LockBadgeProps = {
  tone?: LockTone
  children: ReactNode
}

export type LockLogRow = {
  id: string
  serial: number
  date: string
  time: string
  logEntry: string
  decision: string
  entry: LogEntry
}

export type CounterMap = Record<string, number>

export type LockNodeHealth = {
  id: string
  name: string
  nodeName: string
  status: ServiceStatusValue
  lastReport: string
  engineStatus: [string, string][]
}

export type LockTelemetryRow = {
  id: string
  date: string
  time: string
  service: string
  nodeName: string
  status: string
  intervalSecs?: number
  policyStats: CounterMap
  errorCounters: CounterMap
  operationalStats: CounterMap
}

export type KeyValueRow = {
  key: string
  value: number
}

export type LockTelemetryView = {
  row: LockTelemetryRow
  panelId: 'policyStats' | 'errorCounters' | 'operationalStats'
  openedAt: number
}

export type KeyValueView = '' | 'highest' | 'key'

export type LockKeyValuePanelProps = {
  entries: CounterMap
  valueLabel: string
  emptyMessage: string
}

export type LockEntriesPageProps<T extends { id: string }> = {
  title: string
  canRead: boolean
  form: LockSearchForm<EntrySearchValues>
  fields?: LockSearchField[]
  onRefresh: () => void
  rows: T[]
  columns: ColumnDef<T>[]
  renderExpandedRow?: (row: T) => ReactNode
  expandColumnWidth?: number
  tableClassName?: string
  paging: ReturnType<typeof usePaginationState>
  isFetching: boolean
  isError: boolean
  onRetry: () => void
}
