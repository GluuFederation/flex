import type { ReactNode } from 'react'
import type { FormikProps } from 'formik'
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

export type LockSearchValues = LockDateRange & { pattern?: string }

export type LockSearchOptions<TValues extends LockSearchValues, TParams extends object> = {
  getDefaults: () => TValues
  schema: ObjectSchema<Partial<LockDateRange>>
  toParams: (values: TValues) => TParams
  getQueryKey: (params: TParams) => QueryKey
  getRoute?: (values: TValues) => string | undefined
  pagedByServer?: boolean
}

export type LockSearchField = {
  name: string
  label: string
  placeholder?: string
  maxLength?: number
  required?: boolean
  withIcon?: boolean
  options?: LockSearchBy<string>['options']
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
  filters?: LockSearchField[]
  showDates?: boolean
  datesInPopup?: boolean
  datesOptional?: boolean
  isDefaultRange?: (range: LockDateRange) => boolean
  startDateLabel?: string
  endDateLabel?: string
  onRefresh: () => void
  refreshDisabled?: boolean
  loading: boolean
}

export type LockTone = 'ok' | 'warning' | 'error' | 'neutral' | 'plain'

export type LockBadgeProps = {
  tone?: LockTone
  wrap?: boolean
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

export type LockComponentStatus = {
  component: string
  state: string
}

type LockNodeRow = {
  date: string
  time: string
  service: string
  nodeName: string
}

export type LockNodeHealth = LockNodeRow & {
  id: string
  status: ServiceStatusValue
  components: LockComponentStatus[]
  notOkCount: number
}

export type LockTelemetryRow = LockNodeRow & {
  id: string
  status: string
  intervalSecs?: number
  policyStats: CounterMap
  errorCounters: CounterMap
  operationalStats: CounterMap
}

export type LockNodeColumn = Omit<ColumnDef<LockNodeRow>, 'render'> & {
  render?: (
    value: LockNodeHealth[keyof LockNodeHealth] | LockTelemetryRow[keyof LockTelemetryRow],
    row: LockNodeRow,
    rowIndex: number,
    context?: { isExpanded: boolean },
  ) => ReactNode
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
  form: LockSearchForm<EntrySearchValues>
  fields?: LockSearchField[]
  showDates?: boolean
  datesInPopup?: boolean
  onRefresh: () => void
  rows: T[]
  loadedCount?: number
  limit?: number
  limitMessage?: string
  emptyMessage?: string
  columns: ColumnDef<T>[]
  renderExpandedRow?: (row: T) => ReactNode
  expandColumnWidth?: number
  tableClassName?: string
  paging: ReturnType<typeof usePaginationState>
  isFetching: boolean
  isError: boolean
  onRetry: () => void
}
