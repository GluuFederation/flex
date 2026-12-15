import type {
  GetMetricAggregationsParams,
  GetMetricEntriesParams,
  MetricAggregationEntry,
  MetricAggregationPagedResult,
  MetricDataEntry,
  MetricEntryPagedResult,
} from 'JansConfigApi'
import type { MetricRawData } from './JsonTypes'
import type { AGGREGATION_TYPES, GRANULARITIES } from '../constants'

type Granularity = (typeof GRANULARITIES)[keyof typeof GRANULARITIES]

type AggregationType = (typeof AGGREGATION_TYPES)[keyof typeof AGGREGATION_TYPES]

type MetricRange = {
  startDate: Date
  endDate: Date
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
  Granularity,
  GranularityMenuProps,
  MetricChartRow,
  MetricDataValues,
  MetricPoint,
  MetricQueryOptions,
  MetricRange,
  MetricSeriesResult,
  NamedSeries,
  PagedWalk,
}

type GranularityMenuOption = {
  value: Granularity
  label: string
}

type GranularityMenuProps = {
  options: readonly GranularityMenuOption[]
  value: Granularity
  onSelect: (value: Granularity) => void
  onDismiss: () => void
  ariaLabel: string
}
