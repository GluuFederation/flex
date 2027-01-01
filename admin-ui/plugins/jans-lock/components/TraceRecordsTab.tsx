import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { keepPreviousData } from '@tanstack/react-query'
import { useGetRecord, useSearchRecords } from 'JansConfigApi'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import {
  TRACE_ERROR_CONTEXTS,
  getTraceErrorMessage,
  isRecordLookup,
  isTraceNotFound,
  toRecordRows,
} from '../helper'
import type { LockSearchField, RecordSearchBy, TraceRecordsTabProps } from '../types'
import LockSearchCard from './LockSearchCard'
import TraceRecordResults from './TraceRecordResults'

const SEARCH_BY: { value: RecordSearchBy; label: string }[] = [
  { value: 'policyStoreId', label: 'fields.lock_policy_store_id' },
  { value: 'bundleHash', label: 'fields.lock_bundle_hash' },
  { value: 'recordId', label: 'fields.lock_record_id' },
]

const SEARCH_FIELDS: Record<RecordSearchBy, LockSearchField[]> = {
  policyStoreId: [
    { name: 'policyStoreId', label: 'fields.lock_policy_store_id', required: true },
    {
      name: 'policyStoreVersion',
      label: 'fields.version',
      placeholder: 'placeholders.lock_optional',
    },
  ],
  bundleHash: [
    {
      name: 'bundleHash',
      label: 'fields.lock_bundle_hash',
      placeholder: 'placeholders.lock_bundle_hash',
      required: true,
    },
  ],
  recordId: [
    { name: 'recordId', label: 'fields.lock_record_id', required: true },
    {
      name: 'producerId',
      label: 'fields.lock_producer_id',
      placeholder: 'placeholders.lock_only_if_id_not_unique',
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

  const getEmptyMessage = () => {
    if (!searched) return t('messages.lock_trace_start')
    return t(lookup ? 'messages.lock_trace_no_record' : 'messages.lock_trace_no_match')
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
        showDates={searchBy !== 'recordId'}
        datesOptional
        datesInPopup={false}
        startDateLabel={t('fields.lock_received_from')}
        endDateLabel={t('fields.lock_received_to')}
        onRefresh={search.refresh}
        refreshDisabled={!searched}
        loading={isFetching}
      />
      <TraceRecordResults
        rows={rows}
        pagination={lookup ? undefined : getPagination(rows.length, hasMore)}
        onPagingSizeSync={search.onPagingSizeSync}
        emptyMessage={getEmptyMessage()}
        errorMessage={
          error && !isTraceNotFound(error)
            ? getTraceErrorMessage(error, t, TRACE_ERROR_CONTEXTS.record)
            : undefined
        }
        onRetry={() => void refetch()}
      />
    </GluuLoader>
  )
}

export default TraceRecordsTab
