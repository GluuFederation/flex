import type { Dayjs } from '@/utils/dayjsUtils'
import type { DateRangePreset } from 'Plugins/admin/components/MAU/types'
import type {
  GetMetricAggregationsParams,
  GetMetricEntriesParams,
  MetricAggregationEntry,
  MetricAggregationPagedResult,
  MetricDataEntry,
  MetricEntryPagedResult,
} from 'JansConfigApi'
import type { MetricRawData } from './JsonTypes'
import type { AGGREGATION_TYPES } from '../constants'

type AggregationType = (typeof AGGREGATION_TYPES)[keyof typeof AGGREGATION_TYPES]

type MetricRange = {
  startDate: Date
  endDate: Date
}

type PickedRange = {
  startDate: Dayjs
  endDate: Dayjs
}

type TimeWindowUnit = 'hour' | 'day'

type TimeWindowPreset = DateRangePreset & {
  unit: TimeWindowUnit
  windows: readonly number[]
}

type MetricDataValues = Record<string, number>

type MetricPoint = {
  timestamp: number
  label: string
  appType?: string
  metricType?: string
  subType?: string
  values: MetricDataValues
  raw: MetricRawData
}

type MetricQueryOptions = {
  enabled?: boolean
}

type NamedSeries = {
  key: string
  label?: string
  points: MetricPoint[]
}

type MetricChartRow = Record<string, number | string>

type EntriesFetcher = (
  params: GetMetricEntriesParams,
  signal?: AbortSignal,
) => Promise<MetricEntryPagedResult>

type AggregationsFetcher = (
  params: GetMetricAggregationsParams,
  signal?: AbortSignal,
) => Promise<MetricAggregationPagedResult>

type PagedWalk<Entry> = {
  entries: Entry[]
  totalCount: number
  isTruncated: boolean
}

type MetricSeriesResult = {
  aggregations: MetricAggregationEntry[]
  entries: MetricDataEntry[]
  totalCount: number
  isTruncated: boolean
}

export type {
  AggregationsFetcher,
  AggregationType,
  EntriesFetcher,
  MetricChartRow,
  MetricDataValues,
  MetricPoint,
  MetricQueryOptions,
  MetricRange,
  MetricSeriesResult,
  NamedSeries,
  PagedWalk,
  PickedRange,
  TimeWindowMenuProps,
  TimeWindowPreset,
  TimeWindowUnit,
}

type TimeWindowMenuOption = {
  value: number
  label: string
}

type TimeWindowMenuProps = {
  options: readonly TimeWindowMenuOption[]
  value: number
  onSelect: (value: number) => void
  onDismiss: () => void
  ariaLabel: string
}
