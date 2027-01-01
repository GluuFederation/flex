import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { keepPreviousData } from '@tanstack/react-query'
import { useGetRecord, useSearchRecords } from 'JansConfigApi'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import {
  TRACE_ERROR_CONTEXTS,
  TRACE_ID_MAX_LENGTH,
  getNoMatchMessage,
  getTraceErrorMessage,
  isLastDays,
  isRecordLookup,
  isTraceNotFound,
  toRecordRows,
} from '../helper'
import type { LockSearchField, RecordSearchBy, TraceRecordsTabProps } from '../types'
import LockSearchCard from './LockSearchCard'
import TraceRecordResults from './TraceRecordResults'

const RECORD_ID_MAX_LENGTH = 128

const SEARCH_BY: { value: RecordSearchBy; label: string }[] = [
  { value: 'policyStoreId', label: 'fields.lock_policy_store_id' },
  { value: 'bundleHash', label: 'fields.lock_bundle_hash' },
  { value: 'producerId', label: 'fields.lock_producer_id' },
  { value: 'recordId', label: 'fields.lock_record_id' },
]

const EVENT_KIND_FIELD: LockSearchField = {
  name: 'eventKind',
  label: 'fields.lock_event_kind',
  options: [
    { value: '', label: 'options.all' },
    { value: 'AUTHORIZATION_DECISION', label: 'options.lock_kind_authorization_decision' },
    { value: 'CAPABILITY_INVOKED', label: 'options.lock_kind_capability_invoked' },
    { value: 'RUNTIME_EFFECT', label: 'options.lock_kind_runtime_effect' },
    { value: 'AUTHENTICATION_EVENT', label: 'options.lock_kind_authentication_event' },
    { value: 'EXECUTION_STARTED', label: 'options.lock_kind_execution_started' },
    { value: 'FIDO_CEREMONY', label: 'options.lock_kind_fido_ceremony' },
  ],
}

const VERSION_FIELD: LockSearchField = {
  name: 'policyStoreVersion',
  label: 'fields.version',
  placeholder: 'placeholders.lock_exact_match',
  maxLength: TRACE_ID_MAX_LENGTH,
}

const FILTERS: Record<RecordSearchBy, LockSearchField[]> = {
  policyStoreId: [VERSION_FIELD, EVENT_KIND_FIELD],
  bundleHash: [EVENT_KIND_FIELD],
  producerId: [EVENT_KIND_FIELD],
  recordId: [],
}

const SEARCH_FIELDS: Record<RecordSearchBy, LockSearchField[]> = {
  policyStoreId: [
    {
      name: 'policyStoreId',
      label: 'fields.lock_policy_store_id',
      maxLength: TRACE_ID_MAX_LENGTH,
      required: true,
    },
  ],
  bundleHash: [
    {
      name: 'bundleHash',
      label: 'fields.lock_bundle_hash',
      placeholder: 'placeholders.lock_bundle_hash',
      maxLength: TRACE_ID_MAX_LENGTH,
      required: true,
    },
  ],
  producerId: [
    {
      name: 'producerId',
      label: 'fields.lock_producer_id',
      maxLength: TRACE_ID_MAX_LENGTH,
      required: true,
    },
  ],
  recordId: [
    {
      name: 'recordId',
      label: 'fields.lock_record_id',
      maxLength: RECORD_ID_MAX_LENGTH,
      required: true,
    },
    {
      name: 'producerId',
      label: 'fields.lock_producer_id',
      placeholder: 'placeholders.lock_only_if_id_not_unique',
      maxLength: TRACE_ID_MAX_LENGTH,
    },
  ],
}

const TraceRecordsTab = ({ canRead, search }: TraceRecordsTabProps) => {
  const { t } = useTranslation()
  const { form, params, searched, limit, offsetPage, getPagination } = search
  const { searchBy } = form.values
  const lookup = isRecordLookup(params) ? params : undefined
  const filters = isRecordLookup(params) ? undefined : params

  const found = useSearchRecords(
    { ...filters, ...offsetPage },
    {
      query: {
        enabled: canRead && searched && !lookup,
        placeholderData: keepPreviousData,
      },
    },
  )
  const single = useGetRecord(
    encodeURIComponent(lookup?.recordId ?? ''),
    { producer_id: lookup?.producerId },
    { query: { enabled: canRead && lookup !== undefined } },
  )
  const { error, isFetching, refetch } = lookup ? single : found

  const rows = useMemo(() => {
    if (error) return []
    if (lookup) return toRecordRows(single.data && [single.data])
    return toRecordRows(found.data?.records?.slice(0, limit))
  }, [error, lookup, single.data, found.data, limit])
  const hasMore = !found.isPlaceholderData && (found.data?.records?.length ?? 0) > limit
  const pagination = useMemo(
    () => (lookup ? undefined : getPagination(rows.length, hasMore)),
    [lookup, getPagination, rows.length, hasMore],
  )

  const getEmptyMessage = () => {
    if (!searched) return t('messages.lock_trace_start')
    return lookup
      ? t('messages.lock_trace_no_record')
      : getNoMatchMessage(t, filters?.received_from, filters?.received_to)
  }

  return (
    <GluuLoader blocking={isFetching}>
      <LockSearchCard
        form={form}
        searchBy={{
          value: searchBy,
          options: SEARCH_BY,
          onChange: (value) => form.resetForm({ values: { ...form.values, searchBy: value } }),
        }}
        fields={SEARCH_FIELDS[searchBy]}
        filters={FILTERS[searchBy]}
        showDates={searchBy !== 'recordId'}
        datesOptional
        isDefaultRange={isLastDays}
        startDateLabel={t('fields.lock_received_from')}
        endDateLabel={t('fields.lock_received_to')}
        onRefresh={search.refresh}
        refreshDisabled={!searched}
        loading={isFetching}
      />
      <TraceRecordResults
        rows={rows}
        pagination={pagination}
        onPagingSizeSync={search.onPagingSizeSync}
        emptyMessage={getEmptyMessage()}
        errorMessage={
          error && !isTraceNotFound(error)
            ? getTraceErrorMessage(error, t, TRACE_ERROR_CONTEXTS.record)
            : undefined
        }
        onRetry={refetch}
      />
    </GluuLoader>
  )
}

export default TraceRecordsTab
