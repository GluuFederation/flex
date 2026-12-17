import { createUtcDate, toApiDatetime, toApiEndDatetime, type Dayjs } from '@/utils/dayjsUtils'
import type { ThemeConfig } from '@/context/theme/config'
import type { JsonNode, MetricAggregationEntry, MetricDataEntry } from 'JansConfigApi'
import {
  AGGREGATION_TYPES,
  AXIS_KEYS,
  DAILY_LABELS_MAX_DAYS,
  HOURLY_MAX_SPAN_DAYS,
  MAX_RATE_WITH_FAILURES,
  MONTHS_PER_YEAR,
  PERIOD_LABEL_FORMATS,
  PERIOD_STEP_MS,
  SERIES_KEYS,
  YEAR_LABEL_FORMAT,
} from './constants'
import { COUNT_LABEL, TILTED_LABEL, TIME_CHART_LAYOUTS } from './MetricsChart.style'
import type {
  AggregationType,
  MetricChartRow,
  MetricPoint,
  MetricRange,
  NamedSeries,
  PickedRange,
  TimeChartLayout,
  TimeWindowUnit,
} from './types'

const formatDateForApi = (date: Date): string => toApiDatetime(createUtcDate(date))

const formatEndDateForApi = (date: Date): string => toApiEndDatetime(createUtcDate(date))

const drawnEndMs = (endDate: Date, loadedAt: number): number =>
  Math.min(endDate.getTime(), loadedAt)

const isSameRange = (a: MetricRange, b: MetricRange): boolean =>
  a.startDate.getTime() === b.startDate.getTime() && a.endDate.getTime() === b.endDate.getTime()

const rangeForWindow = (unit: TimeWindowUnit, amount: number): PickedRange => {
  const now = createUtcDate()

  return {
    startDate: now.subtract(amount - 1, unit).startOf(unit),
    endDate: now.endOf(unit),
  }
}

const wholeDayRange = (startDate: Dayjs, endDate: Dayjs): PickedRange => ({
  startDate: startDate.startOf('day'),
  endDate: endDate.endOf('day'),
})

const toMetricRange = ({ startDate, endDate }: PickedRange): MetricRange => ({
  startDate: startDate.toDate(),
  endDate: endDate.toDate(),
})

const aggregationTypeForRange = (startDate: Date, endDate: Date): AggregationType =>
  Math.ceil(createUtcDate(endDate).diff(createUtcDate(startDate), 'day', true)) <=
  HOURLY_MAX_SPAN_DAYS
    ? AGGREGATION_TYPES.HOURLY
    : AGGREGATION_TYPES.DAILY

const tiltedLabelSpan = (label: string, fontSize: number): number =>
  Math.ceil((label.length * TILTED_LABEL.CHAR_WIDTH + 1) * fontSize * Math.SQRT1_2)

const countLabelSpan = (count: number, fontSize: number): number =>
  Math.ceil(String(count).length * COUNT_LABEL.CHAR_WIDTH * fontSize) + COUNT_LABEL.AXIS_SPACE

const isLongerThanMonth = (rows: readonly MetricChartRow[]): boolean =>
  Number(rows.at(-1)?.[AXIS_KEYS.TIMESTAMP]) - Number(rows[0]?.[AXIS_KEYS.TIMESTAMP]) >=
  DAILY_LABELS_MAX_DAYS * PERIOD_STEP_MS[AGGREGATION_TYPES.DAILY]

const timeChartLayout = (
  rows: readonly MetricChartRow[],
  isMobile: boolean,
  topCount = 0,
): TimeChartLayout => {
  const layout = isMobile ? TIME_CHART_LAYOUTS.MOBILE : TIME_CHART_LAYOUTS.DESKTOP
  const { fontSize, dotScale, margin } = layout
  const label = rows.reduce((longest, row) => {
    const current = String(row[AXIS_KEYS.LABEL] ?? '')
    return current.length > longest.length ? current : longest
  }, '')
  const isLong = isLongerThanMonth(rows)
  const isTilted = !isLong && rows.length * label.length > layout.maxFlatChars
  const labelSpan = tiltedLabelSpan(label, fontSize)

  return {
    margin,
    fontSize,
    yAxisWidth: Math.max(
      layout.minYAxisWidth,
      countLabelSpan(topCount, fontSize),
      isTilted ? labelSpan : 0,
    ),
    dotScale,
    hasDots: rows.length <= layout.maxDots,
    xAxis: {
      interval: 'equidistantPreserveEnd',
      padding: { left: 0, right: layout.endSpace },
      zIndex: 0,
      ...(isTilted
        ? {
            angle: TILTED_LABEL.ANGLE,
            textAnchor: 'end',
            minTickGap: layout.tiltedLabelGap,
            height: labelSpan + TILTED_LABEL.TICK_SPACE,
          }
        : { minTickGap: isLong ? layout.longLabelGap : layout.labelGap }),
    },
  }
}

const readCount = (data: JsonNode | undefined, key: string): number => {
  const count = Number(data?.[key])
  return Number.isFinite(count) ? count : 0
}

const toTimestamp = (value?: string): number => {
  if (!value) return 0
  const parsed = createUtcDate(value)
  return parsed.isValid() ? parsed.valueOf() : 0
}

const finishTime = (entry: MetricDataEntry): string | undefined => entry.endDate ?? entry.startDate

const readMean = (data: JsonNode | undefined): Pick<MetricPoint, 'mean'> => {
  const mean = data?.mean
  return typeof mean === 'number' ? { mean } : {}
}

const toSeriesPoints = (
  aggregations: readonly MetricAggregationEntry[],
  entries: readonly MetricDataEntry[],
): MetricPoint[] => [
  ...aggregations.map((entry) => ({
    timestamp: toTimestamp(entry.startDate),
    subType: entry.metricSubType,
    count: readCount(entry.data, 'count'),
    ...readMean(entry.data),
  })),
  ...entries.map((entry) => ({
    timestamp: toTimestamp(finishTime(entry)),
    subType: entry.metricSubType,
    count: readCount(entry.data, 'intervalCount'),
    ...readMean(entry.data),
  })),
]

const getSeriesColors = ({ badges, chart }: ThemeConfig) => ({
  success: badges.statusActive,
  failure: badges.statusInactive,
  accessToken: chart.blue,
  idToken: chart.lightBlue,
  refreshToken: chart.purple,
  authorizationCode: chart.cyan,
  registrations: chart.blue,
  duration: chart.purple,
})

const acrColorAt = (
  { badges, chart, textMuted, warningColor }: ThemeConfig,
  index: number,
): string => {
  const colors = [
    chart.blue,
    warningColor,
    textMuted,
    chart.purple,
    chart.cyan,
    badges.statusActive,
    badges.statusInactive,
  ]
  return colors[index % colors.length]
}

const plainPoints = (points: readonly MetricPoint[]): MetricPoint[] =>
  points.filter((point) => !point.subType)

const sumCounts = (points: readonly MetricPoint[]): number =>
  points.reduce((total, { count }) => total + count, 0)

const shortMonths = (language: string): string[] => {
  const { format } = new Intl.DateTimeFormat(language, { month: 'short', timeZone: 'UTC' })
  return Array.from({ length: MONTHS_PER_YEAR }, (_, month) =>
    format(Date.UTC(2000, month)).replace('.', ''),
  )
}

const monthRepeats = (startMs: number, endMs: number): boolean =>
  createUtcDate(endMs).startOf('month').diff(createUtcDate(startMs).startOf('month'), 'month') >=
  MONTHS_PER_YEAR

const buildChartRows = (
  series: readonly NamedSeries[],
  aggregationType: AggregationType,
  anchorMs: number,
  endMs: number,
  language = 'en',
): MetricChartRow[] => {
  if (series.every(({ points }) => points.length === 0)) return []

  const step = PERIOD_STEP_MS[aggregationType]
  const labelFormat = monthRepeats(anchorMs, endMs)
    ? YEAR_LABEL_FORMAT
    : PERIOD_LABEL_FORMATS[aggregationType]
  const months = shortMonths(language)
  const labelFor = (bucket: number): string => {
    const date = createUtcDate(bucket)
    return date.format(labelFormat.replace('MMM', `[${months[date.month()]}]`))
  }
  const emptyRow = (bucket: number): MetricChartRow => ({
    [AXIS_KEYS.TIMESTAMP]: bucket,
    [AXIS_KEYS.LABEL]: labelFor(bucket),
  })
  const rows = new Map<number, MetricChartRow>()

  for (let bucket = anchorMs; bucket <= endMs; bucket += step) {
    rows.set(bucket, emptyRow(bucket))
  }

  for (const { key, points } of series) {
    for (const point of points) {
      if (!point.timestamp) continue
      const bucket = anchorMs + Math.floor((point.timestamp - anchorMs) / step) * step
      const row = rows.get(bucket) ?? emptyRow(bucket)
      row[key] = (typeof row[key] === 'number' ? row[key] : 0) + point.count
      rows.set(bucket, row)
    }
  }

  const zeroed = Object.fromEntries(series.map(({ key }) => [key, 0]))

  return [...rows.values()]
    .sort((a, b) => Number(a[AXIS_KEYS.TIMESTAMP]) - Number(b[AXIS_KEYS.TIMESTAMP]))
    .map((row) => ({ ...zeroed, ...row }))
}

const capSuccessRate = (rate: number, failure: number | null): number =>
  Math.min(rate, failure ? MAX_RATE_WITH_FAILURES : 100)

const toSuccessRateRows = (rows: readonly MetricChartRow[]): MetricChartRow[] =>
  rows.flatMap((row) => {
    const success = row[SERIES_KEYS.SUCCESS]
    const failure = row[SERIES_KEYS.FAILURE]
    if (typeof success !== 'number' || typeof failure !== 'number') return []
    const attempts = success + failure

    return [
      {
        [AXIS_KEYS.TIMESTAMP]: row[AXIS_KEYS.TIMESTAMP],
        [AXIS_KEYS.LABEL]: row[AXIS_KEYS.LABEL],
        [SERIES_KEYS.SUCCESS_RATE]: attempts
          ? capSuccessRate((success / attempts) * 100, failure)
          : null,
      },
    ]
  })

const toDurationRows = (
  points: readonly MetricPoint[],
  toRows: (series: NamedSeries[]) => MetricChartRow[],
): MetricChartRow[] => {
  const totals = points.map(({ mean = 0, ...point }) => ({
    ...point,
    count: mean * point.count,
  }))
  const counts = points.map((point) => ({
    ...point,
    count: point.mean === undefined ? 0 : point.count,
  }))

  return toRows([
    { key: 'total', points: totals },
    { key: 'count', points: counts },
  ]).map((row) => ({
    [AXIS_KEYS.TIMESTAMP]: row[AXIS_KEYS.TIMESTAMP],
    [AXIS_KEYS.LABEL]: row[AXIS_KEYS.LABEL],
    [SERIES_KEYS.DURATION]: row.count ? Number(row.total) / Number(row.count) : null,
  }))
}

const groupBySubType = (points: readonly MetricPoint[]): NamedSeries[] => {
  const groups = new Map<string, MetricPoint[]>()

  for (const point of points) {
    if (!point.subType) continue
    const group = groups.get(point.subType)

    if (group) group.push(point)
    else groups.set(point.subType, [point])
  }

  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, grouped]) => ({ key, points: grouped }))
}

export {
  acrColorAt,
  aggregationTypeForRange,
  buildChartRows,
  capSuccessRate,
  drawnEndMs,
  finishTime,
  formatDateForApi,
  formatEndDateForApi,
  getSeriesColors,
  groupBySubType,
  isSameRange,
  plainPoints,
  rangeForWindow,
  sumCounts,
  timeChartLayout,
  toDurationRows,
  toMetricRange,
  toSeriesPoints,
  toSuccessRateRows,
  wholeDayRange,
}
