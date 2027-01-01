import type { ReactNode } from 'react'
import type {
  InvestigateExecutionsParams,
  InvestigateInvocationsParams,
  SearchRecordsParams,
  TraceExecutionItemResponse,
  TraceInvocationItemResponse,
  TraceRecordRef,
  TraceRecordResponse,
} from 'JansConfigApi'
import type { GluuDetailGridField } from '@/components/GluuDetailGrid'
import type { ColumnDef, PaginationConfig } from '@/components/GluuTable'
import type { usePaginationState } from '@/utils/pagingUtils'
import type { useTraceSearch } from '../hooks/useTraceSearch'
import type { LockDateRange, LockTone } from './lock-entry-types'

export type RecordSearchBy = 'policyStoreId' | 'bundleHash' | 'producerId' | 'recordId'

export type RecordSearchValues = LockDateRange & {
  searchBy: RecordSearchBy
  policyStoreId: string
  policyStoreVersion: string
  bundleHash: string
  recordId: string
  producerId: string
  eventKind: string
}

export type ExecutionSearchBy = 'person' | 'executionId'

export type ExecutionSearchValues = LockDateRange & {
  searchBy: ExecutionSearchBy
  personIssuer: string
  personSub: string
  executionId: string
  executionAuthority: string
}

export type InvocationSearchValues = LockDateRange & {
  resourceType: string
  resourceId: string
}

export type RecordSearchParams = Omit<SearchRecordsParams, 'start' | 'count'>

export type ExecutionSearchParams = Omit<InvestigateExecutionsParams, 'cursor' | 'count'>

export type InvocationSearchParams = Omit<InvestigateInvocationsParams, 'cursor' | 'count'>

type TraceSearch<TValues extends LockDateRange, TParams extends object> = ReturnType<
  typeof useTraceSearch<TValues, TParams>
>

export type TraceRecordLookup = {
  recordId: string
  producerId?: string
}

export type TraceRecordsTabProps = {
  canRead: boolean
  search: TraceSearch<RecordSearchValues, RecordSearchParams | TraceRecordLookup>
}

export type TraceExecutionsTabProps = {
  canRead: boolean
  search: TraceSearch<ExecutionSearchValues, ExecutionSearchParams>
}

export type TraceInvocationsTabProps = {
  canRead: boolean
  search: TraceSearch<InvocationSearchValues, InvocationSearchParams>
}

export type TraceExecutionDetailProps = {
  canRead: boolean
  executionId: string
  authority?: string
  execution?: TraceExecutionItemResponse
}

export type TraceExecutionLinkProps = {
  executionId?: string
  authority?: string
  execution?: TraceExecutionItemResponse
}

export type TraceExecutionState = {
  execution?: TraceExecutionItemResponse
}

export type TraceRecordDetailProps = {
  record: TraceRecordResponse
  hiddenFields: GluuDetailGridField[]
}

export type TraceInvocationDetailProps = {
  invocation: TraceInvocationItemResponse
  links: TraceLinkRow[]
  hiddenFields: GluuDetailGridField[]
}

export type TraceErrorContext = {
  scope: string
  ambiguous?: string
}

export type TraceFlag = {
  label: string
  tone: LockTone
}

export type TraceRecordRow = {
  id: string
  receiptSequence?: number
  date: string
  time: string
  producerId: string
  recordId: string
  signatureValid: boolean
  flags: TraceFlag[]
  record: TraceRecordResponse
}

export type TraceExecutionRow = {
  id: string
  date: string
  time: string
  executionId: string
  authority: string
  workload: string
  authentication: string
  execution: TraceExecutionItemResponse
}

export type TraceLinkName = 'decision' | 'bootstrap' | 'authentication'

export type TraceLink = {
  status: string
  reason?: string
  record?: TraceRecordRef
}

export type TraceLinkRow = TraceLink & { link: TraceLinkName }

export type TraceInvocationRow = {
  id: string
  date: string
  time: string
  action: string
  outcome: string
  workload: string
  executionId: string
  initiator: string
  links: TraceLinkRow[]
  invocation: TraceInvocationItemResponse
}

export type TraceColumn<T> = ColumnDef<T> & {
  fromTableWidth?: number
  belowTableWidth?: number
  doc_entry?: string
}

export type TraceResultsProps<T extends { id: string }> = {
  title?: string
  columns: TraceColumn<T>[]
  rows: T[]
  renderExpandedRow: (row: T, hiddenFields: GluuDetailGridField[]) => ReactNode
  pagination?: PaginationConfig
  onPagingSizeSync?: ReturnType<typeof usePaginationState>['onPagingSizeSync']
  emptyMessage: string
  errorMessage?: string
  onRetry: () => void
}
