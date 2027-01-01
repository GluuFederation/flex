import type { TFunction } from 'i18next'
import { createDate } from '@/utils/dayjsUtils'
import {
  TRACE_ERROR_CONTEXTS,
  executionSearchSchema,
  formatRecordRef,
  getExecutionRoute,
  getExecutionSearchDefaults,
  getExecutionSearchRoute,
  getLinkText,
  getLinksTone,
  getNoMatchMessage,
  getInvocationSearchDefaults,
  getRecordSearchDefaults,
  getTraceErrorMessage,
  invocationSearchSchema,
  isLastDays,
  isTraceNotFound,
  recordSearchSchema,
  toExecutionRows,
  toExecutionSearchParams,
  toInvocationRows,
  toInvocationSearchParams,
  toLinkRows,
  toRecordRows,
  toRecordSearchParams,
} from 'Plugins/jans-lock/helper'

const t = ((key: string, values?: object) =>
  values ? `${key} ${Object.values(values).join(' ')}` : key) as TFunction

const errorOf = async (validation: Promise<object>) => {
  try {
    await validation
    return null
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}

describe('TRACE search defaults', () => {
  it('knows whether the last 7 days are searched', () => {
    const range = getRecordSearchDefaults()
    expect(isLastDays(range)).toBe(true)
    expect(isLastDays({ ...range, startDate: createDate().startOf('day') })).toBe(false)
    expect(isLastDays({ ...range, endDate: null })).toBe(false)
  })

  it.each([getRecordSearchDefaults, getExecutionSearchDefaults, getInvocationSearchDefaults])(
    'stays within the latest time the date picker accepts with %p',
    (getDefaults) => {
      const latest = createDate().endOf('day').millisecond(0)
      expect(getDefaults().endDate?.isAfter(latest)).toBe(false)
    },
  )

  it.each([getRecordSearchDefaults, getExecutionSearchDefaults, getInvocationSearchDefaults])(
    'searches the last 7 days with %p',
    (getDefaults) => {
      const { startDate, endDate } = getDefaults()
      expect(endDate?.diff(startDate, 'day')).toBe(7)
    },
  )
})

describe('TRACE search parameters', () => {
  const dates = {
    startDate: createDate('2026-12-01T00:00:00Z'),
    endDate: createDate('2026-12-10T00:00:00Z'),
  }

  const record = { ...getRecordSearchDefaults(), ...dates }

  it('sends only the filled record filters, trimmed', () => {
    expect(
      toRecordSearchParams({ ...record, policyStoreId: ' ps-0001 ', policyStoreVersion: ' ' }),
    ).toEqual({
      policy_store_id: 'ps-0001',
      received_from: '2026-12-01T00:00:00.000Z',
      received_to: '2026-12-10T00:00:59.999Z',
    })
  })

  it('leaves out cleared dates and the fields of another way to search', () => {
    expect(
      toRecordSearchParams({
        ...record,
        searchBy: 'bundleHash',
        startDate: null,
        endDate: null,
        policyStoreId: 'ps-0001',
        policyStoreVersion: '1.4.0',
        bundleHash: 'sha256:9f',
      }),
    ).toEqual({ bundle_hash: 'sha256:9f' })
  })

  it('searches by producer and narrows a search by event kind', () => {
    const cleared = { ...record, startDate: null, endDate: null, policyStoreId: 'ps-0001' }
    const byProducer = {
      ...cleared,
      searchBy: 'producerId' as const,
      producerId: ' jans-auth ',
      eventKind: 'EXECUTION_STARTED',
    }
    expect(toRecordSearchParams(byProducer)).toEqual({
      producer_id: 'jans-auth',
      event_kind: 'EXECUTION_STARTED',
    })
    expect(toRecordSearchParams({ ...cleared, producerId: 'jans-auth' })).toEqual({
      policy_store_id: 'ps-0001',
    })
  })

  it('looks up one record by its ID', () => {
    const lookup = { ...record, searchBy: 'recordId' as const, recordId: ' rec-1 ' }
    expect(toRecordSearchParams(lookup)).toEqual({ recordId: 'rec-1', producerId: undefined })
    expect(toRecordSearchParams({ ...lookup, producerId: ' p-1' })).toEqual({
      recordId: 'rec-1',
      producerId: 'p-1',
    })
  })

  it('opens an execution only when the search is by its ID', () => {
    const values = { ...getExecutionSearchDefaults(), executionId: ' exec/1 ' }
    expect(getExecutionSearchRoute(values)).toBeUndefined()
    expect(getExecutionSearchRoute({ ...values, searchBy: 'executionId' })).toBe(
      getExecutionRoute('exec/1'),
    )
    expect(
      getExecutionSearchRoute({ ...values, searchBy: 'executionId', executionAuthority: 'a' }),
    ).toBe(getExecutionRoute('exec/1', 'a'))
  })

  it('sends the person and the period of an execution search', () => {
    expect(
      toExecutionSearchParams({
        ...getExecutionSearchDefaults(),
        ...dates,
        personIssuer: ' https://idp.example.org ',
        personSub: ' 7f3c9a ',
      }),
    ).toEqual({
      person_issuer: 'https://idp.example.org',
      person_sub: '7f3c9a',
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-10T00:00:59.999Z',
    })
  })

  it('sends the resource and the period of an invocation search', () => {
    expect(
      toInvocationSearchParams({ ...dates, resourceType: ' Report', resourceId: 'r-3 ' }),
    ).toEqual({
      resource_type: 'Report',
      resource_id: 'r-3',
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-10T00:00:59.999Z',
    })
  })
})

describe('TRACE search validation', () => {
  const recordError = (changes: object) =>
    errorOf(recordSearchSchema.validate({ ...getRecordSearchDefaults(), ...changes }))

  it.each(['policyStoreId', 'bundleHash', 'producerId', 'recordId'])(
    'needs only the %s when a record search is by it',
    async (searchBy) => {
      expect(await recordError({ searchBy, [searchBy]: ' ' })).toBe('messages.lock_field_required')
      expect(await recordError({ searchBy, [searchBy]: 'a' })).toBeNull()
    },
  )

  it('accepts cleared record dates and rejects incomplete ones', async () => {
    expect(await recordError({ policyStoreId: 'a', startDate: null, endDate: null })).toBeNull()
    expect(await recordError({ policyStoreId: 'a', startDate: createDate('nope') })).toBe(
      'messages.date_invalid',
    )
  })

  it('ignores the hidden dates when the search is by ID', async () => {
    const wrongDates = { startDate: createDate('nope'), endDate: null }
    expect(await recordError({ searchBy: 'recordId', recordId: 'a', ...wrongDates })).toBeNull()
    expect(
      await errorOf(
        executionSearchSchema.validate({
          ...getExecutionSearchDefaults(),
          searchBy: 'executionId',
          executionId: 'a',
          ...wrongDates,
        }),
      ),
    ).toBeNull()
  })

  it('rejects a record search whose start is after its end', async () => {
    const dates = { startDate: createDate('2026-12-03'), endDate: createDate('2026-12-02') }
    expect(await recordError({ policyStoreId: 'a', ...dates })).toBe(
      'messages.start_date_after_end',
    )
    expect(await recordError({ policyStoreId: 'a', ...dates, startDate: null })).toBeNull()
  })

  it('needs both parts of a person and of a resource', async () => {
    const person = { ...getExecutionSearchDefaults(), personIssuer: 'https://idp.example.org' }
    const resource = { ...getInvocationSearchDefaults(), resourceType: 'Report' }
    expect(await errorOf(executionSearchSchema.validate(person))).toBe(
      'messages.lock_field_required',
    )
    expect(await errorOf(executionSearchSchema.validate({ ...person, personSub: 'a' }))).toBeNull()
    expect(await errorOf(invocationSearchSchema.validate(resource))).toBe(
      'messages.lock_field_required',
    )
    expect(
      await errorOf(invocationSearchSchema.validate({ ...resource, resourceId: 'r-3' })),
    ).toBeNull()
  })
})

describe('TRACE rows', () => {
  it('turns records into rows with only the raised flags', () => {
    const [row] = toRecordRows([
      {
        producer_id: 'cedarling-fleet-1',
        record_id: 'rec-1',
        verification: { signature_valid: true },
        ingestion: {
          receipt_sequence: 108422,
          received_at: '2026-12-09T10:02:11.480Z',
          late_flag: true,
          equivocation_flag: true,
          coverage_gap_flag: false,
        },
      },
    ])
    expect(row).toMatchObject({
      id: 'cedarling-fleet-1/rec-1',
      receiptSequence: 108422,
      signatureValid: true,
    })
    expect(row.time).toMatch(/:02:11$/)
    expect(row.flags.map(({ label, tone }) => [label, tone])).toEqual([
      ['options.lock_flag_equivocation', 'error'],
      ['options.lock_flag_late', 'warning'],
    ])
  })

  it('treats a missing signature result as not valid', () => {
    expect(toRecordRows([{ record_id: 'rec-1' }])[0].signatureValid).toBe(false)
    expect(toRecordRows(undefined)).toEqual([])
  })

  it('keeps executions with the same ID from two authorities apart', () => {
    const rows = toExecutionRows([
      { trace_execution_id: 'exec-1', execution_authority: 'https://a.example.org' },
      { trace_execution_id: 'exec-1', execution_authority: 'https://b.example.org' },
    ])
    expect(new Set(rows.map(({ id }) => id)).size).toBe(2)
  })

  it('keeps two sign-in records of one execution apart', () => {
    const execution = { trace_execution_id: 'exec-1', execution_authority: 'a' }
    const rows = toExecutionRows([
      { ...execution, bootstrap_record: { producer_id: 'jans-auth', record_id: 'rec-1' } },
      { ...execution, bootstrap_record: { producer_id: 'jans-auth', record_id: 'rec-2' } },
      execution,
      execution,
    ])
    expect(new Set(rows.map(({ id }) => id)).size).toBe(4)
  })

  it('shortens the workload of an invocation to its name', () => {
    const [row, empty] = toInvocationRows([
      {
        workload_id: 'spiffe://example.org/agent/agent-17',
        initiator: { sub: '7f3c9a' },
        action: 'Acme::Action::"Pay"',
      },
      {},
    ])
    expect(row).toMatchObject({ workload: 'agent-17', initiator: '7f3c9a', action: 'Pay' })
    expect(empty).toMatchObject({ id: 'row-1', workload: '', links: [] })
  })

  it.each([
    ['ok', ['resolved', 'resolved', 'resolved']],
    ['warning', ['resolved', 'pending', 'removed']],
    ['error', ['pending', 'conflict', 'resolved']],
    ['plain', ['resolved', 'removed', 'resolved']],
  ])('shows the worst link status as %s', (tone, [decision, bootstrap, authentication]) => {
    const links = toLinkRows({
      decision: { status: decision },
      bootstrap: { status: bootstrap },
      authentication: { status: authentication },
    })
    expect(links.map(({ link }) => link)).toEqual(['decision', 'bootstrap', 'authentication'])
    expect(getLinksTone(links)).toBe(tone)
  })

  it('explains a link by its reason and its record', () => {
    const record = { producer_id: 'jans-auth', record_id: 'rec-4' }
    expect(getLinkText({ status: 'resolved', record }, t)).toBe(
      'messages.lock_record_ref jans-auth rec-4',
    )
    expect(getLinkText({ status: 'conflict', reason: 'token_mismatch', record }, t)).toBe(
      'messages.lock_reason_token_mismatch · messages.lock_record_ref jans-auth rec-4',
    )
    expect(getLinkText({ status: 'pending', reason: 'something_new' }, t)).toBe('something_new')
    expect(getLinkText({ status: 'pending' }, t)).toBe('')
  })

  it('names the period only when both dates were searched', () => {
    const from = '2026-12-01T00:00:00Z'
    expect(getNoMatchMessage(t, from, '2026-12-08T00:00:00Z')).toMatch(
      /^messages\.lock_trace_no_match_between .*12-2026 .*12-2026/,
    )
    expect(getNoMatchMessage(t, from)).toBe('messages.lock_trace_no_match')
  })
})

describe('TRACE references and routes', () => {
  it('names a record by its producer and ID', () => {
    expect(formatRecordRef({ producer_id: 'jans-auth', record_id: 'rec-4' }, t)).toBe(
      'messages.lock_record_ref jans-auth rec-4',
    )
    expect(formatRecordRef(undefined, t)).toBe('')
  })

  it('encodes the execution and its authority in the address', () => {
    expect(getExecutionRoute('exec/1 &a')).toBe('/jans-lock/trace?execution=exec%2F1+%26a')
    expect(getExecutionRoute('exec-1', 'https://idp.example.org')).toBe(
      '/jans-lock/trace?execution=exec-1&authority=https%3A%2F%2Fidp.example.org',
    )
  })
})

describe('TRACE errors', () => {
  const failure = (status: number, data?: object) =>
    Object.assign(new Error('failed'), { response: { status, data } })
  const messageOf = (error: Error, context = TRACE_ERROR_CONTEXTS.record) =>
    getTraceErrorMessage(error, t, context)

  it.each([
    [400, { reason: 'trace_disabled' }, 'messages.lock_trace_disabled'],
    [403, { error: 'client_not_bound' }, 'messages.lock_trace_client_not_bound'],
    [409, { error: 'ambiguous_identifier' }, 'messages.lock_trace_ambiguous_record'],
    [404, undefined, 'messages.lock_trace_unavailable'],
    [502, undefined, 'messages.lock_trace_no_answer'],
    [400, { error_description: 'Bad cursor' }, 'Bad cursor'],
    [500, undefined, 'messages.error_loading_data'],
  ])('explains status %s with %p', (status, data, message) => {
    expect(messageOf(failure(status, data))).toBe(message)
  })

  it.each([401, 403])('names the missing permission on status %s', (status) => {
    expect(messageOf(failure(status))).toBe(
      'messages.lock_trace_forbidden https://jans.io/oauth/lock/trace.readonly',
    )
    expect(getTraceErrorMessage(failure(status), t, TRACE_ERROR_CONTEXTS.investigation)).toBe(
      'messages.lock_trace_forbidden https://jans.io/oauth/lock/trace.investigate',
    )
  })

  it('has a general message when there is no response', () => {
    expect(messageOf(new Error('Network Error'))).toBe('messages.error_loading_data')
  })

  it('tells a missing record from a server without TRACE', () => {
    expect(isTraceNotFound(failure(404, { error: 'record_not_found' }))).toBe(true)
    expect(isTraceNotFound(failure(404, { error: 'execution_not_found' }))).toBe(true)
    expect(isTraceNotFound(failure(404))).toBe(false)
    expect(isTraceNotFound(null)).toBe(false)
  })
})
