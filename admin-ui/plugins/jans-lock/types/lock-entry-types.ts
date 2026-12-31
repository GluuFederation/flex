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
  pattern: string
}

type LockSearchForm = Pick<
  FormikProps<EntrySearchValues>,
  | 'values'
  | 'initialValues'
  | 'getFieldProps'
  | 'getFieldMeta'
  | 'setFieldValue'
  | 'setValues'
  | 'handleSubmit'
  | 'submitForm'
>

export type LockSearchOptions<TValues extends LockDateRange, TParams extends object> = {
  getDefaults: () => TValues
  getSchema: (t: TFunction) => ObjectSchema<Partial<LockDateRange>>
  toParams: (values: TValues) => TParams
  getQueryKey: (params: TParams) => QueryKey
}

export type LockSearchField = {
  name: string
  label: string
  placeholder?: string
  maxLength?: number
}

export type LockSearchCardProps = {
  form: LockSearchForm
  fields?: LockSearchField[]
  datesInPopup?: boolean
  onRefresh: () => void
  loading: boolean
}

export type LockTone = 'ok' | 'warning' | 'error' | 'neutral' | 'plain'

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
  isTotal?: boolean
}

export type KeyValueView = 'highest' | 'key'

export type LockCounterPanel = {
  id: 'policyStats' | 'errorCounters' | 'operationalStats'
  label: string
  keyLabel: string
  valueLabel: string
  filterPlaceholder: string
  emptyMessage: string
  detail?: 'share' | 'category'
}

export type LockKeyValuePanelProps = Omit<LockCounterPanel, 'id' | 'label'> & {
  entries: CounterMap
}

export type LockEntriesPageProps<T extends { id: string }> = {
  title: string
  canRead: boolean
  form: LockSearchForm
  fields?: LockSearchField[]
  datesInPopup?: boolean
  onRefresh: () => void
  rows: T[]
  loadedCount?: number
  columns: ColumnDef<T>[]
  renderExpandedRow?: (row: T) => ReactNode
  expandColumnWidth?: number
  tableClassName?: string
  paging: ReturnType<typeof usePaginationState>
  isFetching: boolean
  isError: boolean
  onRetry: () => void
}
