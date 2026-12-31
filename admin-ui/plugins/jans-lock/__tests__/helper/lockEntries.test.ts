import type { TFunction } from 'i18next'
import { createDate } from '@/utils/dayjsUtils'
import {
  filterTelemetryRows,
  getEntryRangeParams,
  getEntrySearchDefaults,
  getEntrySearchSchema,
  getLogSearchParams,
  getSeverityTone,
  getMetricGroup,
  getStatusTone,
  isToday,
  sumValues,
  toKeyValueRows,
  toLogRows,
  toNodeHealth,
  toTelemetryRows,
} from 'Plugins/jans-lock/helper'

const t = ((key: string) => key) as TFunction

const errorOf = async (changes: object) => {
  try {
    await getEntrySearchSchema(t).validate({ ...getEntrySearchDefaults(), ...changes })
    return null
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}

describe('audit search defaults and parameters', () => {
  it('starts with the whole of today', () => {
    const { startDate, endDate, requestId } = getEntrySearchDefaults()
    expect(startDate?.format('HH:mm')).toBe('00:00')
    expect(startDate?.isSame(createDate(), 'day')).toBe(true)
    expect(endDate?.isSame(createDate().endOf('day').millisecond(0))).toBe(true)
    expect(requestId).toBe('')
  })

  it('knows whether the range is still today', () => {
    const { startDate, endDate } = getEntrySearchDefaults()
    expect(isToday({ startDate, endDate })).toBe(true)
    expect(isToday({ startDate: createDate().subtract(1, 'day'), endDate })).toBe(false)
    expect(isToday({ startDate, endDate: createDate().startOf('day').add(1, 'hour') })).toBe(false)
  })

  it('sends the range in UTC and includes the last minute', () => {
    const params = getEntryRangeParams({
      ...getEntrySearchDefaults(),
      startDate: createDate('2026-12-02T00:00:20.500Z'),
      endDate: createDate('2026-12-02T19:20:05Z'),
    })
    expect(params).toEqual({
      eventStartDate: '2026-12-02T00:00:00.000Z',
      eventEndDate: '2026-12-02T19:20:59.999Z',
      limit: 1000,
    })
  })

  it('adds only the filled log filters, without spaces around them', () => {
    const params = getLogSearchParams({
      ...getEntrySearchDefaults(),
      requestId: '  req-1 ',
      policyStoreVersion: '   ',
    })
    expect(params).toMatchObject({ requestId: 'req-1', limit: 1000 })
    expect(params).not.toHaveProperty('policyStoreId')
    expect(params).not.toHaveProperty('policyStoreVersion')
  })
})

describe('getEntrySearchSchema', () => {
  it('accepts the defaults', async () => {
    expect(await errorOf({})).toBeNull()
  })

  it.each([
    ['no start date', { startDate: null }, 'messages.both_dates_required'],
    ['no end date', { endDate: null }, 'messages.both_dates_required'],
    ['a half-typed date', { startDate: createDate().year(2) }, 'messages.both_dates_required'],
    [
      'a start after the end',
      { startDate: createDate('2026-12-03'), endDate: createDate('2026-12-02') },
      'messages.start_date_after_end',
    ],
  ])('rejects %s', async (_name, changes, message) => {
    expect(await errorOf(changes)).toBe(message)
  })
})

describe('getStatusTone', () => {
  it.each([
    ['success', 'ok'],
    ['running', 'ok'],
    ['OK', 'ok'],
    ['ALLOW', 'ok'],
    ['failure', 'error'],
    ['stopped', 'error'],
    ['DENY', 'error'],
    ['degraded', 'warning'],
    ['stale', 'warning'],
    ['unknown', 'warning'],
  ])('shows %s as %s', (value, tone) => {
    expect(getStatusTone(value)).toBe(tone)
  })
})

describe('getSeverityTone', () => {
  it.each([
    ['TRACE', 'neutral'],
    ['DEBUG', 'neutral'],
    ['INFO', 'neutral'],
    ['WARN', 'warning'],
    ['ERROR', 'error'],
    ['FATAL', 'error'],
  ])('shows %s as %s', (value, tone) => {
    expect(getSeverityTone(value)).toBe(tone)
  })
})

describe('toLogRows', () => {
  const entry = {
    inum: 'log-1',
    eventTime: '2026-12-02T10:02:09.402Z',
    principalId: 'user-0042',
    action: 'Jans::Action::"delete"',
    requestedResource: 'Jans::Document::"d-17"',
    decisionResult: 'DENY' as const,
  }

  it('builds a readable entry with local date and time', () => {
    const local = createDate(entry.eventTime)
    expect(toLogRows([entry])[0]).toMatchObject({
      id: 'log-1',
      serial: 1,
      date: local.format('DD-MM-YYYY'),
      time: local.format('HH:mm:ss'),
      logEntry: 'user-0042 delete Jans::Document::"d-17"',
      decision: 'DENY',
    })
  })

  it('reads a server time without a time zone as UTC', () => {
    const local = createDate('2026-12-02T22:02:09Z')
    expect(toLogRows([{ ...entry, eventTime: '2026-12-02T22:02:09' }])[0]).toMatchObject({
      date: local.format('DD-MM-YYYY'),
      time: local.format('HH:mm:ss'),
    })
  })

  it('puts the newest entry first and entries without a time last', () => {
    const rows = toLogRows([
      { inum: 'no-time' },
      { inum: 'old', eventTime: '2026-12-01T00:00:00Z' },
      { inum: 'new', eventTime: '2026-12-02T00:00:00Z' },
    ])
    expect(rows.map(({ id, serial }) => [id, serial])).toEqual([
      ['new', 1],
      ['old', 2],
      ['no-time', 3],
    ])
    expect(rows[2]).toMatchObject({ date: '', time: '', logEntry: '', decision: '' })
  })

  it('keeps an action that is not in Cedar form', () => {
    expect(toLogRows([{ action: 'read' }])[0].logEntry).toBe('read')
  })

  it('handles a missing response', () => {
    expect(toLogRows(undefined)).toEqual([])
  })
})

describe('toNodeHealth', () => {
  const report = {
    eventTime: '2026-12-02T10:00:00Z',
    service: 'Cedarling',
    nodeName: 'b',
    status: 'running',
    engineStatus: { core: 'success' },
  }

  it('keeps the newest report of every node, whatever order the server used', () => {
    const nodes = toNodeHealth([
      { ...report, status: 'degraded' },
      { ...report, eventTime: '2026-12-02T10:05:00Z' },
      { ...report, eventTime: '2026-12-02T09:55:00Z', status: 'unknown' },
      { ...report, service: 'Lock Server' },
    ])
    expect(nodes.map(({ service, status }) => [service, status])).toEqual([
      ['Cedarling', 'up'],
      ['Lock Server', 'up'],
    ])
    const local = createDate('2026-12-02T10:05:00Z')
    expect(nodes[0]).toMatchObject({
      date: local.format('DD-MM-YYYY'),
      time: local.format('HH:mm:ss'),
    })
  })

  it('reads a report time without a time zone as UTC', () => {
    expect(toNodeHealth([{ ...report, eventTime: '2026-12-02T22:00:00' }])[0].time).toBe(
      createDate('2026-12-02T22:00:00Z').format('HH:mm:ss'),
    )
  })

  it.each([
    ['running with every component fine', {}, 'up'],
    ['degraded', { status: 'Degraded' }, 'degraded'],
    ['stopped', { status: 'stopped' }, 'down'],
    ['unknown', { status: 'unknown' }, 'unknown'],
    ['without a status', { status: undefined }, 'unknown'],
    ['running with a failed component', { engineStatus: { data: 'failure' } }, 'degraded'],
    ['running without components', { engineStatus: undefined }, 'up'],
  ])('judges a node that is %s', (_name, changes, status) => {
    expect(toNodeHealth([{ ...report, ...changes }])[0].status).toBe(status)
  })

  it('lists stopped nodes first, then degraded, unknown and running ones, each by name', () => {
    const nodes = toNodeHealth([
      report,
      { ...report, nodeName: 'a' },
      { ...report, nodeName: 'c', status: 'starting' },
      { ...report, nodeName: 'd', status: 'degraded' },
      { ...report, nodeName: 'e', status: 'stopped' },
    ])
    expect(nodes.map(({ nodeName }) => nodeName)).toEqual(['e', 'd', 'c', 'a', 'b'])
  })

  it('counts the components that are not fine and lists them first', () => {
    const [node] = toNodeHealth([
      { ...report, engineStatus: { core: 'ok', data: 'stale', log: 'ok', jwt: 'error' } },
    ])
    expect(node).toMatchObject({ status: 'degraded', notOkCount: 2 })
    expect(node.components).toEqual([
      { component: 'data', state: 'stale' },
      { component: 'jwt', state: 'error' },
      { component: 'core', state: 'ok' },
      { component: 'log', state: 'ok' },
    ])
  })

  it('keeps a node without a service name', () => {
    expect(toNodeHealth([{ ...report, service: undefined }])[0]).toMatchObject({
      service: '',
      nodeName: 'b',
    })
  })

  it('reads an empty value from the server like a missing one', () => {
    const answer = '[{"service":null,"nodeName":null,"status":null,"engineStatus":{"core":null}}]'
    expect(toNodeHealth(JSON.parse(answer))[0]).toMatchObject({
      service: '',
      nodeName: '',
      status: 'unknown',
      components: [{ component: 'core', state: '' }],
      notOkCount: 1,
    })
  })

  it('handles a missing response', () => {
    expect(toNodeHealth(undefined)).toEqual([])
  })
})

describe('toTelemetryRows', () => {
  it('reads telemetry entries by creation date', () => {
    const [row] = toTelemetryRows([
      {
        inum: 't-1',
        creationDate: '2026-12-02T09:00:05Z',
        intervalSecs: 5,
        policyStats: { a: 2 },
      },
    ])
    expect(row).toMatchObject({
      date: createDate('2026-12-02T09:00:05Z').format('DD-MM-YYYY'),
      intervalSecs: 5,
      policyStats: { a: 2 },
      errorCounters: {},
    })
  })

  it('reads a creation date without a time zone as UTC', () => {
    const local = createDate('2026-12-02T22:00:05Z')
    expect(toTelemetryRows([{ creationDate: '2026-12-02T22:00:05' }])[0]).toMatchObject({
      date: local.format('DD-MM-YYYY'),
      time: local.format('HH:mm:ss'),
    })
  })
})

describe('filterTelemetryRows', () => {
  const rows = toTelemetryRows([
    { inum: 'a', service: 'Lock Server', nodeName: 'node-1', status: 'running' },
    { inum: 'b', service: 'Cedarling', nodeName: 'edge', status: 'degraded' },
    { inum: 'c' },
  ])
  const idsFor = (pattern: string) => filterTelemetryRows(rows, pattern).map(({ id }) => id)

  it.each([
    ['', ['a', 'b', 'c']],
    ['  ', ['a', 'b', 'c']],
    [' lock server ', ['a']],
    ['EDGE', ['b']],
    ['degraded', ['b']],
    ['server node', []],
  ])('finds "%s"', (pattern, ids) => {
    expect(idsFor(pattern)).toEqual(ids)
  })
})

describe('toKeyValueRows', () => {
  const counters = { beta: 57, alpha: 412, gamma: 57 }

  it('sorts numbers from high to low, equal ones by key', () => {
    expect(toKeyValueRows(counters, '', 'highest').map(({ key }) => key)).toEqual([
      'alpha',
      'beta',
      'gamma',
    ])
  })

  it('sorts by key', () => {
    expect(toKeyValueRows({ b: 2, a: 1 }, '', 'key').map(({ key }) => key)).toEqual(['a', 'b'])
  })

  it('filters by the name in any case and leaves the numbers out', () => {
    expect(toKeyValueRows({ Core: 12, data: 34 }, ' core ', 'key')).toEqual([
      { key: 'Core', value: 12 },
    ])
    expect(toKeyValueRows({ Core: 12, data: 34 }, '34', 'key')).toEqual([])
  })
})

describe('getMetricGroup', () => {
  it.each([
    ['authz.requests_total', 'authz'],
    ['policy_store_refresh.last.outcome', 'policy_store_refresh'],
    ['requests', ''],
    ['.hidden', ''],
    ['', ''],
  ])('takes the group of "%s" from the start of the name', (key, group) => {
    expect(getMetricGroup(key)).toBe(group)
  })
})

describe('sumValues', () => {
  it('adds the numbers and gives zero for none', () => {
    expect(sumValues([14, 3])).toBe(17)
    expect(sumValues([])).toBe(0)
  })
})
