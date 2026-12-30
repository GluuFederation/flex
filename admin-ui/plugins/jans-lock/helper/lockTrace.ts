import * as Yup from 'yup'
import type { TFunction } from 'i18next'
import type {
  TraceErrorResponse,
  TraceExecutionItemResponse,
  TraceFindingResponse,
  TraceIngestionResponse,
  TraceInvocationItemResponse,
  TraceRecordRef,
  TraceRecordResponse,
} from 'JansConfigApi'
import { ROUTES } from '@/helpers/navigation'
import { createDate, isCompleteDate, subtractDate, type Dayjs } from '@/utils/dayjsUtils'
import type {
  ExecutionSearchBy,
  ExecutionSearchParams,
  ExecutionSearchValues,
  InvocationSearchParams,
  InvocationSearchValues,
  RecordSearchBy,
  RecordSearchParams,
  RecordSearchValues,
  TraceErrorContext,
  TraceExecutionRow,
  TraceFindingRow,
  TraceFlag,
  TraceInvocationRow,
  TraceRecord,
  TraceRecordLookup,
  TraceRecordRow,
} from '../types'
import {
  TIME_FORMAT,
  getDateRangeFields,
  getFilledFields,
  isDateRangeInOrder,
  toDateAndTime,
  toUtcEnd,
  toUtcStart,
} from './lockEntries'

type TraceError = object | string | void | null

const PRECISE_TIME_FORMAT = 'HH:mm:ss.SSS'
const INVESTIGATION_DAYS = 7
const NOT_FOUND_ERRORS = ['record_not_found', 'execution_not_found']
const READ_SCOPE = 'https://jans.io/oauth/lock/trace.readonly'
const INVESTIGATE_SCOPE = 'https://jans.io/oauth/lock/trace.investigate'

const FLAGS: (TraceFlag & { key: keyof TraceIngestionResponse })[] = [
  { key: 'chain_link_failure_flag', label: 'options.lock_flag_chain_link_failure', tone: 'error' },
  { key: 'equivocation_flag', label: 'options.lock_flag_equivocation', tone: 'error' },
  { key: 'coverage_gap_flag', label: 'options.lock_flag_coverage_gap', tone: 'warning' },
  { key: 'policy_mismatch_flag', label: 'options.lock_flag_policy_mismatch', tone: 'warning' },
  { key: 'reserved_member_flag', label: 'options.lock_flag_reserved_member', tone: 'warning' },
  { key: 'late_flag', label: 'options.lock_flag_late', tone: 'warning' },
]

export const TRACE_URL_PARAMS = { EXECUTION: 'execution', AUTHORITY: 'authority' }

export const TRACE_ERROR_CONTEXTS = {
  record: { scope: READ_SCOPE, ambiguous: 'messages.lock_trace_ambiguous_record' },
  execution: { scope: READ_SCOPE, ambiguous: 'messages.lock_trace_ambiguous_execution' },
  investigation: { scope: INVESTIGATE_SCOPE },
}

const getEndOfToday = () => createDate().endOf('day').millisecond(0)

const getInvestigationRange = () => ({
  startDate: subtractDate(createDate(), INVESTIGATION_DAYS, 'day').startOf('day'),
  endDate: getEndOfToday(),
})

export const getRecordSearchDefaults = (): RecordSearchValues => ({
  searchBy: 'policyStoreId',
  startDate: createDate().startOf('day'),
  endDate: getEndOfToday(),
  policyStoreId: '',
  policyStoreVersion: '',
  bundleHash: '',
  recordId: '',
  producerId: '',
})

export const getExecutionSearchDefaults = (): ExecutionSearchValues => ({
  searchBy: 'person',
  ...getInvestigationRange(),
  personIssuer: '',
  personSub: '',
  executionId: '',
  executionAuthority: '',
})

export const getInvocationSearchDefaults = (): InvocationSearchValues => ({
  ...getInvestigationRange(),
  resourceType: '',
  resourceId: '',
})

export const isRecordLookup = (
  params: RecordSearchParams | TraceRecordLookup,
): params is TraceRecordLookup => 'recordId' in params

export const toRecordSearchParams = ({
  searchBy,
  policyStoreId,
  policyStoreVersion,
  bundleHash,
  recordId,
  producerId,
  startDate,
  endDate,
}: RecordSearchValues): RecordSearchParams | TraceRecordLookup => {
  if (searchBy === 'recordId') {
    return { recordId: recordId.trim(), producerId: producerId.trim() || undefined }
  }
  return {
    ...(searchBy === 'bundleHash'
      ? getFilledFields({ bundle_hash: bundleHash })
      : getFilledFields({
          policy_store_id: policyStoreId,
          policy_store_version: policyStoreVersion,
        })),
    ...(startDate && { received_from: toUtcStart(startDate) }),
    ...(endDate && { received_to: toUtcEnd(endDate) }),
  }
}

export const toExecutionSearchParams = ({
  personIssuer,
  personSub,
  startDate,
  endDate,
}: ExecutionSearchValues): ExecutionSearchParams => ({
  person_issuer: personIssuer.trim(),
  person_sub: personSub.trim(),
  from: toUtcStart(startDate),
  to: toUtcEnd(endDate),
})

export const toInvocationSearchParams = ({
  resourceType,
  resourceId,
  startDate,
  endDate,
}: InvocationSearchValues): InvocationSearchParams => ({
  resource_type: resourceType.trim(),
  resource_id: resourceId.trim(),
  from: toUtcStart(startDate),
  to: toUtcEnd(endDate),
})

const getRequiredText = (t: TFunction) =>
  Yup.string().trim().required(t('messages.lock_field_required'))

const getRequiredTextFor = (t: TFunction, searchBy: RecordSearchBy | ExecutionSearchBy) =>
  Yup.string().when('searchBy', { is: searchBy, then: () => getRequiredText(t) })

const getDateUnless = (
  searchBy: RecordSearchBy | ExecutionSearchBy,
  date: Yup.MixedSchema<Dayjs | null | undefined>,
) =>
  Yup.mixed<Dayjs>()
    .nullable()
    .when('searchBy', { is: searchBy, otherwise: () => date })

export const getRecordSearchSchema = (t: TFunction) => {
  const optionalDate = Yup.mixed<Dayjs>()
    .nullable()
    .test('date', t('messages.date_invalid'), (date) => !date || isCompleteDate(date))
  return Yup.object({
    startDate: getDateUnless('recordId', optionalDate),
    endDate: getDateUnless(
      'recordId',
      optionalDate.test('order', t('messages.start_date_after_end'), isDateRangeInOrder),
    ),
    policyStoreId: getRequiredTextFor(t, 'policyStoreId'),
    bundleHash: getRequiredTextFor(t, 'bundleHash'),
    recordId: getRequiredTextFor(t, 'recordId'),
  })
}

export const getExecutionSearchSchema = (t: TFunction) => {
  const { startDate, endDate } = getDateRangeFields(t)
  return Yup.object({
    startDate: getDateUnless('executionId', startDate),
    endDate: getDateUnless('executionId', endDate),
    personIssuer: getRequiredTextFor(t, 'person'),
    personSub: getRequiredTextFor(t, 'person'),
    executionId: getRequiredTextFor(t, 'executionId'),
  })
}

export const getInvocationSearchSchema = (t: TFunction) =>
  Yup.object({
    ...getDateRangeFields(t),
    resourceType: getRequiredText(t),
    resourceId: getRequiredText(t),
  })

const getRefId = (ref: TraceRecordRef | undefined, index: number): string =>
  ref?.record_id ? `${ref.producer_id ?? ''}/${ref.record_id}` : `row-${index}`

export const toRecordRows = (records: TraceRecordResponse[] | undefined): TraceRecordRow[] =>
  (records ?? []).map((record, index) => {
    const { ingestion, verification } = record
    return {
      id: getRefId(record, index),
      receiptSequence: ingestion?.receipt_sequence,
      ...toDateAndTime(ingestion?.received_at, PRECISE_TIME_FORMAT),
      producerId: record.producer_id ?? '',
      recordId: record.record_id ?? '',
      signatureValid: verification?.signature_valid === true,
      flags: FLAGS.filter(({ key }) => ingestion?.[key] === true),
      record,
    }
  })

export const getMissingContentMessage = (
  { restricted, retention }: TraceRecord,
  t: TFunction,
): string => {
  if (restricted) return t('messages.lock_trace_content_restricted', { scope: INVESTIGATE_SCOPE })
  return t(
    retention ? 'messages.lock_trace_content_removed' : 'messages.lock_trace_content_missing',
  )
}

export const toExecutionRows = (
  items: TraceExecutionItemResponse[] | undefined,
): TraceExecutionRow[] =>
  (items ?? []).map((execution, index) => ({
    id: [
      execution.execution_authority,
      execution.trace_execution_id,
      getRefId(execution.bootstrap_record, index),
    ].join('/'),
    ...toDateAndTime(execution.started_at, TIME_FORMAT),
    executionId: execution.trace_execution_id ?? '',
    authority: execution.execution_authority ?? '',
    workload: execution.workload_id ?? '',
    authentication: execution.authentication?.status ?? '',
    execution,
  }))

export const toInvocationRows = (
  items: TraceInvocationItemResponse[] | undefined,
): TraceInvocationRow[] =>
  (items ?? []).map((invocation, index) => ({
    id: getRefId(invocation.invocation_record, index),
    ...toDateAndTime(invocation.invoked_at, TIME_FORMAT),
    action: invocation.action ?? '',
    outcome: invocation.outcome ?? '',
    workload: invocation.workload_id?.split('/').filter(Boolean).pop() ?? '',
    executionId: invocation.trace_execution_id ?? '',
    initiator: invocation.initiator?.sub ?? '',
    decision: invocation.decision?.status ?? '',
    bootstrap: invocation.bootstrap?.status ?? '',
    authentication: invocation.authentication?.status ?? '',
    invocation,
  }))

export const toFindingRows = (findings: TraceFindingResponse[] | undefined): TraceFindingRow[] =>
  (findings ?? []).map(({ link = '', status = '', reason = '' }) => ({ link, status, reason }))

export const getExecutionRoute = (executionId: string, authority?: string): string => {
  const params = new URLSearchParams({ [TRACE_URL_PARAMS.EXECUTION]: executionId })
  if (authority) params.set(TRACE_URL_PARAMS.AUTHORITY, authority)
  return `${ROUTES.JANS_LOCK_TRACE}?${params}`
}

export const getExecutionSearchRoute = ({
  searchBy,
  executionId,
  executionAuthority,
}: ExecutionSearchValues): string | undefined =>
  searchBy === 'executionId'
    ? getExecutionRoute(executionId.trim(), executionAuthority.trim())
    : undefined

export const formatRecordRef = (ref: TraceRecordRef | undefined, t: TFunction): string =>
  ref?.record_id
    ? t('messages.lock_record_ref', { producer: ref.producer_id ?? '', record: ref.record_id })
    : ''

const getErrorResponse = (error: TraceError) =>
  typeof error === 'object' && error !== null && 'response' in error
    ? (error.response as { status?: number; data?: TraceErrorResponse } | undefined)
    : undefined

export const isTraceNotFound = (error: TraceError): boolean =>
  NOT_FOUND_ERRORS.includes(getErrorResponse(error)?.data?.error ?? '')

export const getTraceErrorMessage = (
  error: TraceError,
  t: TFunction,
  { scope, ambiguous }: TraceErrorContext,
): string => {
  const { status, data } = getErrorResponse(error) ?? {}
  if (data?.reason === 'trace_disabled') return t('messages.lock_trace_disabled')
  if (data?.error === 'client_not_bound') return t('messages.lock_trace_client_not_bound')
  if (data?.error === 'ambiguous_identifier' && ambiguous) return t(ambiguous)
  if (status === 401 || status === 403) return t('messages.lock_trace_forbidden', { scope })
  if (status === 404) return t('messages.lock_trace_unavailable')
  if (status === 502) return t('messages.lock_trace_no_answer')
  return data?.error_description || t('messages.error_loading_data')
}
