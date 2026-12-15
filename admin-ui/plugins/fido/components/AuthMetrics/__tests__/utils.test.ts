import type { JsonNode, MetricAggregationEntry, MetricDataEntry } from 'JansConfigApi'
import { AXIS_KEYS } from 'Plugins/fido/components/AuthMetrics/constants'
import { createDate } from '@/utils/dayjsUtils'
import {
  aggregationTypeForRange,
  buildChartRows,
  drawnEndMs,
  formatDateForApi,
  formatEndDateForApi,
  groupBySubType,
  parseMetricData,
  plainPoints,
  rangeForWindow,
  timeChartLayout,
  wholeDayRange,
  subTypePoints,
  sumCounts,
  toMetricPoints,
  toSeriesPoints,
  toUtcWallClockMs,
} from 'Plugins/fido/components/AuthMetrics/utils'

const ANCHOR = Date.UTC(2026, 7, 20, 0, 0, 0)
const DAY_MS = 86_400_000

const endOfRange = (days: number, anchorMs = ANCHOR) => anchorMs + days * DAY_MS - 60_000

const dailyRowsFrom = (startMs: number, days: number) =>
  Array.from({ length: days }, (_, day) => ({
    startDate: new Date(startMs + day * DAY_MS).toISOString(),
    data: { intervalCount: 1 },
  })) as MetricDataEntry[]

describe('formatDateForApi', () => {
  it('sends the selected wall-clock time, with no UTC conversion', () => {
    const picked = new Date(2026, 7, 20, 0, 0, 0)

    expect(formatDateForApi(picked)).toBe('2026-08-20T00:00:00')
  })

  it('emits no Z suffix, which would make the server read the value as UTC', () => {
    expect(formatDateForApi(new Date(2026, 7, 20, 23, 59, 0))).toBe('2026-08-20T23:59:00')
  })
})

describe('UTC handling of server timestamps', () => {
  const shapes = [
    ['bare, no offset', '2026-08-20T06:50:00'],
    ['Z suffix', '2026-08-20T06:50:00.000Z'],
    ['explicit +00:00', '2026-08-20T06:50:00+00:00'],
  ] as const

  it.each(shapes)('reads a %s timestamp as UTC', (_name, startDate) => {
    const [point] = toMetricPoints(
      [{ startDate, data: { intervalCount: 1 } } as MetricDataEntry],
      'HH:mm',
    )

    expect(point.label).toBe('06:50')
  })

  it('converts a non-UTC offset rather than dropping it, matching the server', () => {
    const [point] = toMetricPoints(
      [{ startDate: '2026-08-20T06:50:00+05:00', data: { intervalCount: 1 } } as MetricDataEntry],
      'HH:mm',
    )

    expect(point.label).toBe('01:50')
  })

  it('cuts daily buckets at UTC midnight, not the viewer local midnight', () => {
    const rows = buildChartRows(
      [
        {
          key: 'success',
          points: toMetricPoints(
            [
              { startDate: '2026-08-20T00:30:00Z', data: { intervalCount: 1 } } as MetricDataEntry,
              { startDate: '2026-08-20T23:30:00Z', data: { intervalCount: 2 } } as MetricDataEntry,
            ],
            'HH:mm',
          ),
        },
      ],
      'DAILY',
      ANCHOR,
      endOfRange(1),
    )

    expect(rows).toHaveLength(1)
    expect(rows[0].success).toBe(3)
    expect(rows[0][AXIS_KEYS.LABEL]).toBe('Aug-20')
  })
})

describe('rangeForWindow', () => {
  const at = (iso: string) => jest.useFakeTimers().setSystemTime(new Date(iso))

  const sent = ({ startDate, endDate }: ReturnType<typeof rangeForWindow>) => [
    formatDateForApi(startDate.toDate()),
    formatEndDateForApi(endDate.toDate()),
  ]

  afterEach(() => jest.useRealTimers())

  it.each([
    [2, '2026-12-14T00:00:00'],
    [5, '2026-12-11T00:00:00'],
    [7, '2026-12-09T00:00:00'],
    [21, '2026-11-25T00:00:00'],
    [30, '2026-11-16T00:00:00'],
  ])('covers the last %i whole days, today included', (amount, start) => {
    at('2026-12-15T09:17:40Z')

    expect(sent(rangeForWindow('day', amount))).toEqual([start, '2026-12-15T23:59:59'])
  })

  it.each([
    [3, '2026-12-15T07:00:00'],
    [6, '2026-12-15T04:00:00'],
    [12, '2026-12-14T22:00:00'],
    [24, '2026-12-14T10:00:00'],
  ])('covers the last %i hours, the running hour included', (amount, start) => {
    at('2026-12-15T09:17:40Z')

    expect(sent(rangeForWindow('hour', amount))).toEqual([start, '2026-12-15T09:59:59'])
  })

  it.each(['2026-12-15T00:05:00Z', '2026-12-15T19:30:00Z', '2026-12-15T23:55:00Z'])(
    'ends on the UTC day of the server at %s, whatever the date is for the viewer',
    (now) => {
      at(now)

      expect(sent(rangeForWindow('day', 7))).toEqual(['2026-12-09T00:00:00', '2026-12-15T23:59:59'])
    },
  )
})

describe('wholeDayRange', () => {
  it('widens both picked dates to full days', () => {
    const { startDate, endDate } = wholeDayRange(
      createDate('2026-12-14T10:00:00'),
      createDate('2026-12-15T09:59:59'),
    )

    expect(formatDateForApi(startDate.toDate())).toBe('2026-12-14T00:00:00')
    expect(formatEndDateForApi(endDate.toDate())).toBe('2026-12-15T23:59:59')
  })
})

describe('one point per hour or day', () => {
  const rowsFor = (amount: number, unit: 'hour' | 'day') => {
    const { startDate, endDate } = rangeForWindow(unit, amount)
    const anchorMs = toUtcWallClockMs(startDate.toDate())
    const points = toMetricPoints(
      [
        { startDate: new Date(anchorMs).toISOString(), data: { intervalCount: 1 } },
      ] as MetricDataEntry[],
      'HH:mm',
    )

    return buildChartRows(
      [{ key: 'success', points }],
      aggregationTypeForRange(startDate.toDate(), endDate.toDate()),
      anchorMs,
      drawnEndMs(endDate.toDate()),
    )
  }

  beforeEach(() => jest.useFakeTimers().setSystemTime(new Date('2026-12-15T09:17:40Z')))

  afterEach(() => jest.useRealTimers())

  it.each([3, 6, 12, 18, 24])('draws every hour of the last %i hours', (amount) => {
    const rows = rowsFor(amount, 'hour')

    expect(rows).toHaveLength(amount)
    expect(rows[amount - 1][AXIS_KEYS.LABEL]).toBe('Dec-15 09:00')
  })

  it.each([3, 5, 7, 10, 15, 21, 30])('draws every day of the last %i days', (amount) => {
    const labels = rowsFor(amount, 'day').map((row) => row[AXIS_KEYS.LABEL])

    expect(labels).toHaveLength(amount)
    expect(new Set(labels).size).toBe(amount)
    expect(labels[amount - 1]).toBe('Dec-15')
  })

  it('draws two days by the hour, so they are more than one straight line', () => {
    const rows = rowsFor(2, 'day')

    expect(rows).toHaveLength(34)
    expect(rows[0][AXIS_KEYS.LABEL]).toBe('Dec-14 00:00')
  })
})

const DEC_15 = Date.UTC(2026, 11, 15)

const daysTo = (lastMs: number, days: number) =>
  buildChartRows(
    [
      {
        key: 'success',
        points: toMetricPoints(dailyRowsFrom(lastMs - (days - 1) * DAY_MS, days), 'MMM-DD'),
      },
    ],
    'DAILY',
    lastMs - (days - 1) * DAY_MS,
    lastMs,
  )

describe('timeChartLayout', () => {
  const HOURLY_LABEL = 'Dec-15 11:00'
  const rows = (count: number, label = 'Dec-15') =>
    Array.from({ length: count }, (_, index) => ({ __timestamp: index, __label: label }))

  it.each([3, 7, 10])('keeps the labels of %i points flat on a wide screen', (count) => {
    expect(timeChartLayout(rows(count), false).xAxis).not.toHaveProperty('angle')
  })

  it.each([12, 24, 30])('tilts the labels of %i points so each one fits', (count) => {
    expect(timeChartLayout(rows(count), false).xAxis).toHaveProperty('angle', -45)
  })

  it('tilts sooner on a phone so a full week still gets every date', () => {
    expect(timeChartLayout(rows(3), true).xAxis).not.toHaveProperty('angle')
    expect(timeChartLayout(rows(7), true).xAxis).toHaveProperty('angle', -45)
  })

  it('tilts long hourly labels sooner than short daily ones', () => {
    expect(timeChartLayout(rows(4, HOURLY_LABEL), false).xAxis).not.toHaveProperty('angle')
    expect(timeChartLayout(rows(7, HOURLY_LABEL), false).xAxis).toHaveProperty('angle', -45)
    expect(timeChartLayout(rows(4, HOURLY_LABEL), true).xAxis).toHaveProperty('angle', -45)
  })

  it('keeps the labels flat once the range is longer than a month', () => {
    expect(timeChartLayout(daysTo(DEC_15, 31), false).xAxis).toHaveProperty('angle', -45)
    expect(timeChartLayout(daysTo(DEC_15, 32), false).xAxis).not.toHaveProperty('angle')
    expect(timeChartLayout(daysTo(DEC_15, 168), true).xAxis).not.toHaveProperty('angle')
  })

  it('gives the labels of a long range more room than those of a short one', () => {
    const { interval, minTickGap } = timeChartLayout(daysTo(DEC_15, 168), false).xAxis

    expect(interval).toBe('equidistantPreserveEnd')
    expect(minTickGap).toBeGreaterThan(timeChartLayout(rows(7), false).xAxis.minTickGap)
  })

  it('starts the chart at the card text edge, with no space left of the count labels', () => {
    expect(timeChartLayout(rows(30), false).margin.left).toBe(0)
    expect(timeChartLayout(rows(24, HOURLY_LABEL), true).margin.left).toBe(0)
  })

  it('lines the plots of stacked cards up while the counts are short', () => {
    const small = timeChartLayout(rows(7), false, 5).yAxisWidth

    expect(timeChartLayout(rows(7), false, 335).yAxisWidth).toBe(small)
  })

  it('widens the count axis for long counts so they stay clear of the line', () => {
    const short = timeChartLayout(rows(7), false, 115).yAxisWidth
    const long = timeChartLayout(rows(7), false, 1_250_000).yAxisWidth

    expect(long).toBeGreaterThan(short)
  })

  it('widens the count axis for the first slanted label, which starts left of the plot', () => {
    const daily = timeChartLayout(rows(30), true).yAxisWidth
    const hourly = timeChartLayout(rows(24, HOURLY_LABEL), true).yAxisWidth

    expect(hourly).toBeGreaterThan(daily)
  })

  it('gives tilted labels only the height their text needs', () => {
    const daily = timeChartLayout(rows(30), false).xAxis.height ?? 0
    const hourly = timeChartLayout(rows(24, HOURLY_LABEL), false).xAxis.height ?? 0
    const hourlyOnPhone = timeChartLayout(rows(24, HOURLY_LABEL), true).xAxis.height ?? 0

    expect(daily).toBeLessThan(hourly)
    expect(hourlyOnPhone).toBeLessThan(hourly)
  })

  it('drops the dots once they would touch each other', () => {
    expect(timeChartLayout(rows(36), false).hasDots).toBe(true)
    expect(timeChartLayout(rows(48), false).hasDots).toBe(false)
    expect(timeChartLayout(rows(7), true).hasDots).toBe(true)
    expect(timeChartLayout(rows(30), true).hasDots).toBe(false)
  })
})

describe('drawnEndMs', () => {
  afterEach(() => jest.useRealTimers())

  it('stops at the current time when the range is still running', () => {
    jest.useFakeTimers().setSystemTime(Date.UTC(2026, 7, 20, 8, 52))

    expect(drawnEndMs(new Date(2026, 7, 20, 23, 59, 0))).toBe(Date.UTC(2026, 7, 20, 8, 52))
  })

  it('uses the range end once the range is over', () => {
    jest.useFakeTimers().setSystemTime(Date.UTC(2026, 7, 25))

    expect(drawnEndMs(new Date(2026, 7, 20, 23, 59, 0))).toBe(Date.UTC(2026, 7, 20, 23, 59))
  })
})

describe('parseMetricData', () => {
  it('parses a JSON string payload', () => {
    expect(parseMetricData('{"success":10,"failure":2}')).toEqual({ success: 10, failure: 2 })
  })

  it('reads an object payload directly', () => {
    expect(parseMetricData({ success: 10 })).toEqual({ success: 10 })
  })

  it('addresses nested values by dotted path', () => {
    expect(parseMetricData({ auth: { success: 3, nested: { latency: 12.5 } } })).toEqual({
      'auth.success': 3,
      'auth.nested.latency': 12.5,
    })
  })

  it('coerces quoted numbers, since counters often arrive as strings', () => {
    expect(parseMetricData('{"success":"42"}')).toEqual({ success: 42 })
  })

  it('skips non-numeric and non-finite values instead of emitting NaN', () => {
    expect(parseMetricData({ label: 'basic', ok: true, bad: 'abc', empty: '' })).toEqual({})
  })

  it.each([['{not json'], [null], [undefined], ['']])('returns no values for %p', (input) => {
    expect(parseMetricData(input)).toEqual({})
  })
})

describe('toMetricPoints', () => {
  const entry = (startDate: string, data: JsonNode): MetricAggregationEntry => ({
    startDate,
    applicationType: 'jans_auth',
    metricType: 'user_authentication_success',
    metricSubType: 'basic',
    data,
  })

  it('sorts chronologically regardless of response order', () => {
    const points = toMetricPoints(
      [entry('2026-08-03T00:00:00Z', { n: 3 }), entry('2026-08-01T00:00:00Z', { n: 1 })],
      'MMM-DD',
    )

    expect(points.map((p) => p.values.n)).toEqual([1, 3])
  })

  it('carries the identifying fields and retains the raw payload', () => {
    const [point] = toMetricPoints([entry('2026-08-01T00:00:00Z', { n: 1 })], 'MMM-DD')

    expect(point).toMatchObject({
      appType: 'jans_auth',
      metricType: 'user_authentication_success',
      subType: 'basic',
      values: { n: 1 },
      raw: { n: 1 },
    })
  })

  it('keeps an entry with no numeric values rather than dropping it silently', () => {
    const points = toMetricPoints([entry('2026-08-01T00:00:00Z', { label: 'basic' })], 'MMM-DD')

    expect(points).toHaveLength(1)
    expect(points[0]!.values).toEqual({})
    expect(points[0]!.raw).toEqual({ label: 'basic' })
  })

  it('returns nothing for a missing entry list', () => {
    expect(toMetricPoints(undefined, 'MMM-DD')).toEqual([])
  })
})

const entry = (startDate: string, count: number, metricSubType?: string): MetricDataEntry => ({
  startDate,
  metricSubType,
  data: { count: count * 10, intervalCount: count },
})

describe('plainPoints and subTypePoints', () => {
  const points = toMetricPoints(
    [entry('2026-08-19T06:00:00Z', 6), entry('2026-08-19T06:00:00Z', 6, 'basic')],
    'MMM-DD',
  )

  it('keeps only the untagged rows for a total', () => {
    expect(sumCounts(plainPoints(points))).toBe(6)
  })

  it('keeps only the tagged rows for a breakdown', () => {
    expect(subTypePoints(points).map((point) => point.subType)).toEqual(['basic'])
  })
})

describe('buildChartRows', () => {
  const AUG_19 = Date.UTC(2026, 7, 19)
  const at = (iso: string, count: number) => toMetricPoints([entry(iso, count)], 'MMM-DD')[0]

  it('sums five-minute rows into the requested bucket', () => {
    const rows = buildChartRows(
      [
        {
          key: 'success',
          points: [at('2026-08-19T06:05:00Z', 2), at('2026-08-19T06:55:00Z', 3)],
        },
      ],
      'HOURLY',
      AUG_19,
      endOfRange(1, AUG_19),
    )

    expect(rows).toHaveLength(24)
    expect(rows[6].success).toBe(5)
  })

  it('zero-fills a series that has no row in a bucket, so its line stays connected', () => {
    const rows = buildChartRows(
      [
        { key: 'success', points: [at('2026-08-19T06:00:00Z', 4)] },
        { key: 'failure', points: [] },
      ],
      'HOURLY',
      AUG_19,
      endOfRange(1, AUG_19),
    )

    expect(rows[0].failure).toBe(0)
  })

  it('orders buckets chronologically regardless of input order', () => {
    const rows = buildChartRows(
      [
        {
          key: 'success',
          points: [at('2026-08-20T06:00:00Z', 1), at('2026-08-19T06:00:00Z', 2)],
        },
      ],
      'DAILY',
      AUG_19,
      endOfRange(2, AUG_19),
    )

    expect(rows.map((row) => row.success)).toEqual([2, 1])
  })

  it('keeps the axis fields intact when a series is named after one', () => {
    const rows = buildChartRows(
      [
        { key: 'label', points: [at('2026-08-19T06:00:00Z', 7)] },
        { key: 'timestamp', points: [at('2026-08-19T06:00:00Z', 9)] },
      ],
      'DAILY',
      AUG_19,
      endOfRange(1, AUG_19),
    )

    expect(typeof rows[0]![AXIS_KEYS.LABEL]).toBe('string')
    expect(rows[0]![AXIS_KEYS.TIMESTAMP]).toBeGreaterThan(0)
    expect(rows[0]!.label).toBe(7)
    expect(rows[0]!.timestamp).toBe(9)
  })

  describe('buckets with no recorded data', () => {
    const NOV_16 = Date.UTC(2026, 10, 16)
    const DEC_2 = Date.UTC(2026, 11, 2)

    it('draws the whole 30-day range, with zero for days the server has nothing for', () => {
      const rows = buildChartRows(
        [{ key: 'success', points: toMetricPoints(dailyRowsFrom(DEC_2, 14), 'HH:mm') }],
        'DAILY',
        NOV_16,
        endOfRange(30, NOV_16),
      )

      expect(rows).toHaveLength(30)
      expect(rows[0]).toMatchObject({ [AXIS_KEYS.LABEL]: 'Nov-16', success: 0 })
      expect(rows[16]).toMatchObject({ [AXIS_KEYS.LABEL]: 'Dec-02', success: 1 })
      expect(rows.reduce((sum, row) => sum + Number(row.success), 0)).toBe(14)
    })

    it('adds the year once the same day can appear twice', () => {
      const labelsOver = (days: number) =>
        daysTo(DEC_2, days).map((row) => String(row[AXIS_KEYS.LABEL]))

      expect(labelsOver(365).at(-1)).toBe('Dec-02')
      expect(labelsOver(400).at(-1)).toBe('Dec-02-2026')
      expect(new Set(labelsOver(400)).size).toBe(400)
    })

    it('stays empty when no series has any data, so the card can say so', () => {
      expect(
        buildChartRows([{ key: 'success', points: [] }], 'DAILY', NOV_16, endOfRange(30, NOV_16)),
      ).toEqual([])
    })

    it('keeps a point that is newer than the drawn end', () => {
      const rows = buildChartRows(
        [{ key: 'success', points: toMetricPoints(dailyRowsFrom(ANCHOR, 3), 'HH:mm') }],
        'DAILY',
        ANCHOR,
        endOfRange(2),
      )

      expect(rows.map((row) => row.success)).toEqual([1, 1, 1])
    })
  })
})

describe('groupBySubType', () => {
  it('splits each acr into its own series, sorted so colours stay stable', () => {
    const points = toMetricPoints(
      [
        entry('2026-08-19T06:00:00Z', 1, 'simple_password_auth'),
        entry('2026-08-19T06:00:00Z', 2, 'basic'),
        entry('2026-08-19T06:00:00Z', 3),
      ],
      'MMM-DD',
    )

    expect(groupBySubType(points).map((series) => series.key)).toEqual([
      'basic',
      'simple_password_auth',
    ])
  })
})

describe('aggregationTypeForRange', () => {
  it('uses hourly periods for a window the hourly menu covers', () => {
    expect(
      aggregationTypeForRange(new Date(2026, 7, 20, 0, 0, 0), new Date(2026, 7, 20, 23, 59, 0)),
    ).toBe('HOURLY')
  })

  it('uses daily periods once the window spans more than two days', () => {
    expect(
      aggregationTypeForRange(new Date(2026, 7, 14, 0, 0, 0), new Date(2026, 7, 20, 23, 59, 0)),
    ).toBe('DAILY')
  })

  it('uses daily periods for a thirty day window', () => {
    expect(
      aggregationTypeForRange(new Date(2026, 6, 22, 0, 0, 0), new Date(2026, 7, 20, 23, 59, 0)),
    ).toBe('DAILY')
  })
})

describe('toSeriesPoints', () => {
  const aggregate: MetricAggregationEntry = {
    startDate: '2026-08-19T00:00:00',
    endDate: '2026-08-19T23:59:59.999',
    data: { kind: 'counter', count: 22 },
  }

  const raw: MetricDataEntry = {
    startDate: '2026-08-20T06:00:00',
    data: { count: 9000, intervalCount: 4 },
  }

  it('reads an aggregated period count as the interval count', () => {
    const [point] = toSeriesPoints([aggregate], [], 'MMM-DD')

    expect(sumCounts([point])).toBe(22)
  })

  it('keeps the interval count of a raw row, not its running total', () => {
    const [point] = toSeriesPoints([], [raw], 'MMM-DD')

    expect(sumCounts([point])).toBe(4)
  })

  it('places a raw row in the period it finishes in, as the server does', () => {
    const crossing: MetricDataEntry = {
      startDate: '2026-08-20T08:56:58.989',
      endDate: '2026-08-20T09:01:58.994',
      data: { intervalCount: 2 },
    }

    const [point] = toSeriesPoints([], [crossing], 'HH:mm')

    expect(point.timestamp).toBe(Date.UTC(2026, 7, 20, 9, 1, 58, 994))
    expect(point.label).toBe('09:01')
  })

  it('places an aggregated period at its start', () => {
    const [point] = toSeriesPoints([aggregate], [], 'MMM-DD')

    expect(point.timestamp).toBe(Date.UTC(2026, 7, 19, 0, 0, 0))
  })

  it('merges aggregated periods and raw rows in time order', () => {
    const points = toSeriesPoints([aggregate], [raw], 'MMM-DD')

    expect(points.map((point) => point.timestamp)).toEqual([
      Date.UTC(2026, 7, 19, 0, 0, 0),
      Date.UTC(2026, 7, 20, 6, 0, 0),
    ])
    expect(sumCounts(points)).toBe(26)
  })

  it('returns nothing when both sources are missing', () => {
    expect(toSeriesPoints(undefined, undefined, 'MMM-DD')).toEqual([])
  })
})
