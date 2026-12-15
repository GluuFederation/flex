import {
  DATE_FORMATS,
  createDate,
  createUtcDate,
  toApiDatetime,
  toApiEndDatetime,
  type Dayjs,
} from '@/utils/dayjsUtils'
import type { ThemeConfig } from '@/context/theme/config'
import type { JsonObject, JsonValue } from 'Routes/Apps/Gluu/types/common'
import { getSecurityPalette } from '../SecurityMonitor/utils'
import type { MetricAggregationEntry, MetricDataEntry } from 'JansConfigApi'
import {
  AGGREGATION_TYPES,
  AXIS_KEYS,
  COUNT_KEY,
  DAILY_LABELS_MAX_DAYS,
  HOURLY_MAX_SPAN_DAYS,
  PERIOD_LABEL_FORMATS,
  PERIOD_STEP_MS,
  YEAR_LABEL_FORMAT,
  YEAR_SPAN_MS,
} from './constants'
import { COUNT_LABEL, TILTED_LABEL, TIME_CHART_LAYOUTS } from './AuthMetricsPage.style'
import type {
  AggregationType,
  MetricChartRow,
  MetricDataValues,
  MetricPoint,
  MetricRawData,
  NamedSeries,
  PickedRange,
  TimeChartLayout,
  TimeWindowUnit,
} from './types'

const formatDateForApi = (date: Date): string => toApiDatetime(createDate(date))

const formatEndDateForApi = (date: Date): string => toApiEndDatetime(createDate(date))

const toUtcWallClockMs = (date: Date): number => createUtcDate(formatDateForApi(date)).valueOf()

const drawnEndMs = (endDate: Date): number => Math.min(toUtcWallClockMs(endDate), Date.now())

const toWallClock = (utcDate: Dayjs): Dayjs => createDate(utcDate.format(DATE_FORMATS.API_DATETIME))

const rangeForWindow = (unit: TimeWindowUnit, amount: number): PickedRange => {
  const now = createUtcDate()

  return {
    startDate: toWallClock(now.subtract(amount - 1, unit).startOf(unit)),
    endDate: toWallClock(now.endOf(unit)),
  }
}

const wholeDayRange = (startDate: Dayjs, endDate: Dayjs): PickedRange => ({
  startDate: startDate.startOf('day'),
  endDate: endDate.endOf('day'),
})

const aggregationTypeForRange = (startDate: Date, endDate: Date): AggregationType =>
  Math.ceil(createDate(endDate).diff(createDate(startDate), 'day', true)) <= HOURLY_MAX_SPAN_DAYS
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
  const label = String(rows[0]?.[AXIS_KEYS.LABEL] ?? '')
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

const isRecord = (value: JsonValue | undefined): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const toDataObject = (data: MetricRawData): JsonValue | undefined => {
  if (typeof data !== 'string') return data
  try {
    return JSON.parse(data)
  } catch {
    return null
  }
}

const collectNumericValues = (
  value: JsonValue | undefined,
  prefix = '',
  acc: MetricDataValues = {},
): MetricDataValues => {
  if (!isRecord(value)) return acc

  for (const [key, leaf] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key

    if (typeof leaf === 'number' && Number.isFinite(leaf)) {
      acc[path] = leaf
    } else if (typeof leaf === 'string' && leaf.trim() !== '' && Number.isFinite(Number(leaf))) {
      acc[path] = Number(leaf)
    } else if (isRecord(leaf)) {
      collectNumericValues(leaf, path, acc)
    }
  }

  return acc
}

const parseMetricData = (data: MetricRawData): MetricDataValues =>
  collectNumericValues(toDataObject(data))

const toTimestamp = (value?: string): number => {
  if (!value) return 0
  const parsed = createUtcDate(value)
  return parsed.isValid() ? parsed.valueOf() : 0
}

const toMetricPoint = (
  entry: MetricAggregationEntry | MetricDataEntry,
  labelFormat: string,
  time: string | undefined,
): MetricPoint => {
  const timestamp = toTimestamp(time)

  return {
    timestamp,
    label: timestamp ? createUtcDate(time).format(labelFormat) : '',
    appType: entry.applicationType,
    metricType: entry.metricType,
    subType: entry.metricSubType,
    values: parseMetricData(entry.data as MetricRawData),
    raw: entry.data as MetricRawData,
  }
}

const toMetricPoints = (
  entries: readonly (MetricAggregationEntry | MetricDataEntry)[] | undefined,
  labelFormat: string,
): MetricPoint[] =>
  (entries ?? [])
    .map((entry) => toMetricPoint(entry, labelFormat, entry.startDate))
    .sort((a, b) => a.timestamp - b.timestamp)

const finishTime = (entry: MetricDataEntry): string | undefined => entry.endDate ?? entry.startDate

const toRawPoints = (
  entries: readonly MetricDataEntry[] | undefined,
  labelFormat: string,
): MetricPoint[] =>
  (entries ?? []).map((entry) => toMetricPoint(entry, labelFormat, finishTime(entry)))

const toAggregationPoints = (
  entries: readonly MetricAggregationEntry[] | undefined,
  labelFormat: string,
): MetricPoint[] =>
  toMetricPoints(entries, labelFormat).map((point) => ({
    ...point,
    values: { ...point.values, [COUNT_KEY]: point.values.count ?? 0 },
  }))

const toSeriesPoints = (
  aggregations: readonly MetricAggregationEntry[] | undefined,
  entries: readonly MetricDataEntry[] | undefined,
  labelFormat: string,
): MetricPoint[] =>
  [...toAggregationPoints(aggregations, labelFormat), ...toRawPoints(entries, labelFormat)].sort(
    (a, b) => a.timestamp - b.timestamp,
  )

const getSeriesColors = (themeColors: ThemeConfig) => {
  const { chart } = getSecurityPalette(themeColors)

  return {
    success: chart.success,
    failure: chart.failures,
    accessToken: themeColors.chart.blue,
    idToken: themeColors.chart.lightBlue,
    refreshToken: themeColors.chart.purple,
    authorizationCode: themeColors.chart.cyan,
  }
}

const acrColorAt = (themeColors: ThemeConfig, index: number): string => {
  const { errorCategories } = getSecurityPalette(themeColors)
  return errorCategories[index % errorCategories.length]
}

const plainPoints = (points: readonly MetricPoint[]): MetricPoint[] =>
  points.filter((point) => !point.subType)

const subTypePoints = (points: readonly MetricPoint[]): MetricPoint[] =>
  points.filter((point) => !!point.subType)

const countOf = (point: MetricPoint): number => point.values[COUNT_KEY] ?? 0

const sumCounts = (points: readonly MetricPoint[]): number =>
  points.reduce((total, point) => total + countOf(point), 0)

const buildChartRows = (
  series: readonly NamedSeries[],
  aggregationType: AggregationType,
  anchorMs: number,
  endMs: number,
): MetricChartRow[] => {
  if (series.every(({ points }) => points.length === 0)) return []

  const step = PERIOD_STEP_MS[aggregationType]
  const labelFormat =
    endMs - anchorMs >= YEAR_SPAN_MS ? YEAR_LABEL_FORMAT : PERIOD_LABEL_FORMATS[aggregationType]
  const emptyRow = (bucket: number): MetricChartRow => ({
    [AXIS_KEYS.TIMESTAMP]: bucket,
    [AXIS_KEYS.LABEL]: createUtcDate(bucket).format(labelFormat),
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
      row[key] = (typeof row[key] === 'number' ? row[key] : 0) + countOf(point)
      rows.set(bucket, row)
    }
  }

  const zeroed = Object.fromEntries(series.map(({ key }) => [key, 0]))

  return [...rows.values()]
    .sort((a, b) => Number(a[AXIS_KEYS.TIMESTAMP]) - Number(b[AXIS_KEYS.TIMESTAMP]))
    .map((row) => ({ ...zeroed, ...row }))
}

const groupBySubType = (points: readonly MetricPoint[]): NamedSeries[] => {
  const groups = new Map<string, MetricPoint[]>()

  for (const point of subTypePoints(points)) {
    const key = point.subType as string
    const group = groups.get(key)

    if (group) {
      group.push(point)
    } else {
      groups.set(key, [point])
    }
  }

  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, grouped]) => ({ key, points: grouped }))
}

export {
  acrColorAt,
  aggregationTypeForRange,
  buildChartRows,
  drawnEndMs,
  finishTime,
  formatDateForApi,
  formatEndDateForApi,
  getSeriesColors,
  groupBySubType,
  parseMetricData,
  plainPoints,
  rangeForWindow,
  subTypePoints,
  sumCounts,
  toMetricPoints,
  timeChartLayout,
  toSeriesPoints,
  toUtcWallClockMs,
  wholeDayRange,
}
