import type { Dayjs } from '@/utils/dayjsUtils'
import type { DateRangePreset } from '@/components/GluuDateRangeSelector'
import type { MetricAggregationEntry, MetricDataEntry } from 'JansConfigApi'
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

type MetricPoint = {
  timestamp: number
  subType?: string
  count: number
}

type NamedSeries = {
  key: string
  label?: string
  points: MetricPoint[]
}

type MetricChartRow = Record<string, number | string | null>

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
  isPercent?: boolean
  isFailed?: boolean
}

type AcrShareSlice = ChartSeries & {
  value: number
}

type AcrShareChartProps = {
  title: string
  subtitle: string
  slices: AcrShareSlice[]
  isFailed?: boolean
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

type PagedWalk<Entry> = {
  entries: Entry[]
  isTruncated: boolean
}

type MetricSeriesResult = {
  aggregations: MetricAggregationEntry[]
  entries: MetricDataEntry[]
  isTruncated: boolean
}

type MetricSeries = {
  points: MetricPoint[]
  isTruncated: boolean
}

type LoadedMetrics = {
  points: Partial<Record<string, MetricPoint[]>>
  loadedAt: number
  isError: boolean
  isPartial: boolean
  isTruncated: boolean
}

type MetricSeriesState = {
  isBusy: boolean
  loaded: LoadedMetrics | null
  refetch: () => void
}

type AuthMetricsTotals = {
  attempts: number | null
  success: number | null
  failure: number | null
  successRate: number | null
  acrCount: number | null
}

type AuthMetricsView = {
  authRows: MetricChartRow[]
  acrRows: MetricChartRow[]
  acrSeries: NamedSeries[]
  successRateRows: MetricChartRow[]
  tokenRows: MetricChartRow[]
  totals: AuthMetricsTotals
  failedCharts: { auth: boolean; rate: boolean; acr: boolean; tokens: boolean }
}

export type {
  AcrShareChartProps,
  AggregationType,
  AuthMetricsView,
  ChartSeries,
  LoadedMetrics,
  MetricChartRow,
  MetricPoint,
  MetricRange,
  MetricsChartProps,
  MetricSeries,
  MetricSeriesResult,
  MetricSeriesState,
  NamedSeries,
  PagedWalk,
  PickedRange,
  TimeChartLayout,
  TimeWindowPreset,
  TimeWindowUnit,
}
