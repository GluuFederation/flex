import * as Yup from 'yup'
import type { TFunction } from 'i18next'
import type {
  TraceErrorResponse,
  TraceExecutionItemResponse,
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
  LockDateRange,
  LockTone,
  RecordSearchBy,
  RecordSearchParams,
  RecordSearchValues,
  TraceErrorContext,
  TraceExecutionRow,
  TraceFlag,
  TraceInvocationRow,
  TraceLink,
  TraceLinkName,
  TraceLinkRow,
  TraceRecordLookup,
  TraceRecordRow,
} from '../types'
import {
  TIME_FORMAT,
  dateRangeFields,
  formatDateTime,
  getActionName,
  getFilledFields,
  getStatusTone,
  isDateRangeInOrder,
  isSameRange,
  toDateAndTime,
  toUtcEnd,
  toUtcStart,
} from './lockEntries'

type TraceError = object | string | void | null

const SEARCH_DAYS = 7
const LINK_NAMES: TraceLinkName[] = ['decision', 'bootstrap', 'authentication']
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

const CODE_LABELS: Record<string, string> = {
  success: 'options.lock_outcome_success',
  failure: 'options.lock_outcome_failure',
  resolved: 'options.lock_link_resolved',
  pending: 'options.lock_link_pending',
  conflict: 'options.lock_link_conflict',
  removed: 'options.lock_link_removed',
  committed: 'options.lock_receipt_committed',
  void: 'options.lock_receipt_void',
  receipt_sequence: 'options.lock_ordering_receipt_sequence',
  not_assessed: 'options.lock_completeness_not_assessed',
  record_not_received: 'messages.lock_reason_record_not_received',
  no_reference: 'messages.lock_reason_no_reference',
  execution_mismatch: 'messages.lock_reason_execution_mismatch',
  token_mismatch: 'messages.lock_reason_token_mismatch',
  session_mismatch: 'messages.lock_reason_session_mismatch',
  wrong_parent_kind: 'messages.lock_reason_wrong_parent_kind',
  multiple_candidates: 'messages.lock_reason_multiple_candidates',
  retention: 'messages.lock_reason_retention',
}

export const TRACE_ID_MAX_LENGTH = 255

export const TRACE_COLUMN_MIN_WIDTH = 90

export const PRECISE_TIME_FORMAT = 'HH:mm:ss.SSS'

export const LINK_LABELS: Record<TraceLinkName, string> = {
  decision: 'fields.lock_decision',
  bootstrap: 'fields.lock_bootstrap',
  authentication: 'fields.authentication',
}

export const TRACE_URL_PARAMS = { EXECUTION: 'execution', AUTHORITY: 'authority' }

export const TRACE_ERROR_CONTEXTS = {
  record: { scope: READ_SCOPE, ambiguous: 'messages.lock_trace_ambiguous_record' },
  execution: { scope: READ_SCOPE, ambiguous: 'messages.lock_trace_ambiguous_execution' },
  investigation: { scope: INVESTIGATE_SCOPE },
}

const getLastDays = () => ({
  startDate: subtractDate(createDate(), SEARCH_DAYS, 'day').startOf('day'),
  endDate: createDate().endOf('day').millisecond(0),
})

export const isLastDays = (range: LockDateRange): boolean => isSameRange(getLastDays(), range)

export const getRecordSearchDefaults = (): RecordSearchValues => ({
  searchBy: 'policyStoreId',
  ...getLastDays(),
  policyStoreId: '',
  policyStoreVersion: '',
  bundleHash: '',
  recordId: '',
  producerId: '',
  eventKind: '',
})

export const getExecutionSearchDefaults = (): ExecutionSearchValues => ({
  searchBy: 'person',
  ...getLastDays(),
  personIssuer: '',
  personSub: '',
  executionId: '',
  executionAuthority: '',
})

export const getInvocationSearchDefaults = (): InvocationSearchValues => ({
  ...getLastDays(),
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
  eventKind,
  startDate,
  endDate,
}: RecordSearchValues): RecordSearchParams | TraceRecordLookup => {
  if (searchBy === 'recordId') {
    return { recordId: recordId.trim(), producerId: producerId.trim() || undefined }
  }
  return {
    ...getFilledFields({
      policy_store_id: searchBy === 'policyStoreId' ? policyStoreId : '',
      policy_store_version: searchBy === 'policyStoreId' ? policyStoreVersion : '',
      bundle_hash: searchBy === 'bundleHash' ? bundleHash : '',
      producer_id: searchBy === 'producerId' ? producerId : '',
      event_kind: eventKind,
    }),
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

const requiredText = Yup.string().trim().required('messages.lock_field_required')

const requiredTextFor = (searchBy: RecordSearchBy | ExecutionSearchBy) =>
  Yup.string().when('searchBy', { is: searchBy, then: () => requiredText })

const dateUnless = (
  searchBy: RecordSearchBy | ExecutionSearchBy,
  date: Yup.MixedSchema<Dayjs | null | undefined>,
) =>
  Yup.mixed<Dayjs>()
    .nullable()
    .when('searchBy', { is: searchBy, otherwise: () => date })

const optionalDate = Yup.mixed<Dayjs>()
  .nullable()
  .test('date', 'messages.date_invalid', (date) => !date || isCompleteDate(date))

export const recordSearchSchema = Yup.object({
  startDate: dateUnless('recordId', optionalDate),
  endDate: dateUnless(
    'recordId',
    optionalDate.test('order', 'messages.start_date_after_end', isDateRangeInOrder),
  ),
  policyStoreId: requiredTextFor('policyStoreId'),
  bundleHash: requiredTextFor('bundleHash'),
  producerId: requiredTextFor('producerId'),
  recordId: requiredTextFor('recordId'),
})

export const executionSearchSchema = Yup.object({
  startDate: dateUnless('executionId', dateRangeFields.startDate),
  endDate: dateUnless('executionId', dateRangeFields.endDate),
  personIssuer: requiredTextFor('person'),
  personSub: requiredTextFor('person'),
  executionId: requiredTextFor('executionId'),
})

export const invocationSearchSchema = Yup.object({
  ...dateRangeFields,
  resourceType: requiredText,
  resourceId: requiredText,
})

const getRefId = (ref: TraceRecordRef | undefined, index: number): string =>
  ref?.record_id ? `${ref.producer_id ?? ''}/${ref.record_id}` : `row-${index}`

export const toRecordRows = (records: TraceRecordResponse[] | undefined): TraceRecordRow[] =>
  (records ?? []).map((record, index) => {
    const { ingestion, verification } = record
    return {
      id: getRefId(record, index),
      receiptSequence: ingestion?.receipt_sequence,
      ...toDateAndTime(ingestion?.received_at, TIME_FORMAT),
      producerId: record.producer_id ?? '',
      recordId: record.record_id ?? '',
      signatureValid: verification?.signature_valid === true,
      flags: FLAGS.filter(({ key }) => ingestion?.[key] === true),
      record,
    }
  })

export const getMissingContentMessage = (
  { restricted, retention }: TraceRecordResponse,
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

export const toLinkRows = (invocation: TraceInvocationItemResponse): TraceLinkRow[] =>
  LINK_NAMES.flatMap((link) => {
    const { status = '', reason, record } = invocation[link] ?? {}
    return status ? [{ link, status, reason, record }] : []
  })

export const getUnresolvedLinks = (links: TraceLinkRow[]): TraceLinkRow[] =>
  links.filter(({ status }) => getStatusTone(status) !== 'ok')

export const getLinksTone = (links: TraceLinkRow[]): LockTone => {
  const tones = links.map(({ status }) => getStatusTone(status))
  return (['error', 'warning', 'plain'] as const).find((tone) => tones.includes(tone)) ?? 'ok'
}

export const toInvocationRows = (
  items: TraceInvocationItemResponse[] | undefined,
): TraceInvocationRow[] =>
  (items ?? []).map((invocation, index) => ({
    id: getRefId(invocation.invocation_record, index),
    ...toDateAndTime(invocation.invoked_at, TIME_FORMAT),
    action: getActionName(invocation.action),
    outcome: invocation.outcome ?? '',
    workload: invocation.workload_id?.split('/').filter(Boolean).pop() ?? '',
    executionId: invocation.trace_execution_id ?? '',
    initiator: invocation.initiator?.sub ?? '',
    links: toLinkRows(invocation),
    invocation,
  }))

export const getCodeLabel = (code: string, t: TFunction): string => {
  const label = CODE_LABELS[code.toLowerCase()]
  return label ? t(label) : code
}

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

export const getLinkText = ({ reason, record }: TraceLink, t: TFunction): string =>
  [reason && getCodeLabel(reason, t), formatRecordRef(record, t)].filter(Boolean).join(' · ')

export const getNoMatchMessage = (t: TFunction, from?: string, to?: string): string =>
  from && to
    ? t('messages.lock_trace_no_match_between', {
        from: formatDateTime(from),
        to: formatDateTime(to),
      })
    : t('messages.lock_trace_no_match')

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
