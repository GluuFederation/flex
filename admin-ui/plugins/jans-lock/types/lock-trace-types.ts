import type { ReactNode } from 'react'
import type {
  InvestigateExecutionsParams,
  InvestigateInvocationsParams,
  SearchRecordsParams,
  TraceExecutionItemResponse,
  TraceInvocationItemResponse,
  TraceRecordResponse,
} from 'JansConfigApi'
import type { ActionDef, ColumnDef, PaginationConfig } from '@/components/GluuTable'
import type { usePaginationState } from '@/utils/pagingUtils'
import type { useTraceSearch } from '../hooks/useTraceSearch'
import type { LockDateRange, LockTone } from './lock-entry-types'

export type RecordSearchBy = 'policyStoreId' | 'bundleHash' | 'recordId'

export type RecordSearchValues = LockDateRange & {
  searchBy: RecordSearchBy
  policyStoreId: string
  policyStoreVersion: string
  bundleHash: string
  recordId: string
  producerId: string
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
  parentTitle: string
}

export type TraceExecutionLinkProps = {
  executionId?: string
  authority?: string
  execution?: TraceExecutionItemResponse
}

export type TraceExecutionState = {
  execution?: TraceExecutionItemResponse
}

export type TraceErrorContext = {
  scope: string
  ambiguous?: string
}

export type TraceFlag = {
  label: string
  tone: LockTone
}

export type TraceRecord = TraceRecordResponse & {
  restricted?: boolean
  retention?: { status?: string }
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
  record: TraceRecord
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

export type TraceInvocationRow = {
  id: string
  date: string
  time: string
  action: string
  outcome: string
  workload: string
  executionId: string
  initiator: string
  decision: string
  bootstrap: string
  authentication: string
  invocation: TraceInvocationItemResponse
}

export type TraceFindingRow = {
  link: string
  status: string
  reason: string
}

export type TraceResultsProps<T extends { id: string }> = {
  title?: string
  columns: ColumnDef<T>[]
  rows: T[]
  actions?: ActionDef<T>[]
  renderExpandedRow: (row: T) => ReactNode
  pagination?: PaginationConfig
  onPagingSizeSync?: ReturnType<typeof usePaginationState>['onPagingSizeSync']
  emptyMessage: string
  errorMessage?: string
  onRetry: () => void
}
