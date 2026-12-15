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
import type { JsonValue } from 'Routes/Apps/Gluu/types/common'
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

type MetricRawData = JsonValue | undefined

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

type NamedSeries = {
  key: string
  label?: string
  points: MetricPoint[]
}

type MetricChartRow = Record<string, number | string>

type ChartSeries = {
  key: string
  label: string
  color: string
  strokeWidth?: number
  dotRadius?: number
}

type MetricsChartProps = {
  title: string
  subtitle: string
  rows: MetricChartRow[]
  series: ChartSeries[]
  isStacked?: boolean
}

type TimeChartLayout = {
  margin: { top: number; right: number; bottom: number; left: number }
  fontSize: number
  yAxisWidth: number
  dotScale: number
  hasDots: boolean
  xAxis: {
    interval: 'equidistantPreserveEnd'
    padding: { left: number; right: number }
    zIndex: number
    minTickGap: number
    angle?: number
    textAnchor?: 'end'
    height?: number
  }
}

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

type MetricSeries = {
  points: MetricPoint[]
  isTruncated: boolean
}

type LoadedMetrics = {
  points: Record<string, MetricPoint[]>
  isError: boolean
  isPartial: boolean
  isTruncated: boolean
}

type MetricSeriesState = {
  isBusy: boolean
  loaded: LoadedMetrics | null
}

type AuthMetricsTotals = {
  attempts: number
  success: number
  failure: number
  successRate: number | null
  acrCount: number
}

type AuthMetricsView = {
  authRows: MetricChartRow[]
  acrRows: MetricChartRow[]
  acrSeries: NamedSeries[]
  tokenRows: MetricChartRow[]
  totals: AuthMetricsTotals
}

export type {
  AggregationsFetcher,
  AggregationType,
  AuthMetricsTotals,
  AuthMetricsView,
  ChartSeries,
  EntriesFetcher,
  LoadedMetrics,
  MetricChartRow,
  MetricDataValues,
  MetricPoint,
  MetricRawData,
  MetricRange,
  MetricsChartProps,
  MetricSeries,
  MetricSeriesResult,
  MetricSeriesState,
  NamedSeries,
  PagedWalk,
  PickedRange,
  TimeChartLayout,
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
