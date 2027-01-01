import React from 'react'
import { useTranslation } from 'react-i18next'
import { TRACE_COLUMN_MIN_WIDTH } from '../helper'
import { useLockListStyles } from '../hooks/useLockListStyles'
import type { TraceColumn, TraceFlag, TraceRecordRow, TraceResultsProps } from '../types'
import { DateTimeCell, LockBadge, TextCell } from './LockBadges'
import TraceRecordDetail from './TraceRecordDetail'
import TraceResults from './TraceResults'

const SEPARATE_FLAGS_WIDTH = 930

const SignatureBadge = ({ isValid }: { isValid: boolean }) => {
  const { t } = useTranslation()
  return (
    <LockBadge tone={isValid ? 'ok' : 'error'}>
      {t(isValid ? 'options.lock_signature_valid' : 'options.lock_signature_invalid')}
    </LockBadge>
  )
}

const FlagBadges = ({ flags }: { flags: TraceFlag[] }) => {
  const { t } = useTranslation()
  return flags.map(({ label, tone }) => (
    <LockBadge key={label} tone={tone}>
      {t(label)}
    </LockBadge>
  ))
}

const BadgeGroup = ({ children }: React.PropsWithChildren) => {
  const { classes } = useLockListStyles()
  return <div className={classes.badgeGroup}>{children}</div>
}

const NoFlagsBadge = () => {
  const { t } = useTranslation()
  return <LockBadge tone="plain">{t('options.none')}</LockBadge>
}

const COLUMNS: TraceColumn<TraceRecordRow>[] = [
  {
    key: 'receiptSequence',
    label: 'fields.lock_receipt_sequence',
    width: 110,
    fromTableWidth: 630,
    doc_entry: 'trace.receiptSequence',
  },
  {
    key: 'date',
    label: 'fields.lock_received_at',
    width: TRACE_COLUMN_MIN_WIDTH,
    render: (_value, { date, time }) => <DateTimeCell date={date} time={time} />,
  },
  {
    key: 'producerId',
    label: 'fields.lock_producer',
    fromTableWidth: 490,
    doc_entry: 'trace.producerId',
    render: (_value, { producerId }) => <TextCell value={producerId} />,
  },
  {
    key: 'recordId',
    label: 'fields.lock_record_id',
    fromTableWidth: 905,
    doc_entry: 'trace.recordId',
    render: (_value, { recordId }) => <TextCell value={recordId} />,
  },
  {
    key: 'signatureValid',
    label: 'fields.lock_signature',
    fromTableWidth: SEPARATE_FLAGS_WIDTH,
    render: (_value, { signatureValid }) => <SignatureBadge isValid={signatureValid} />,
  },
  {
    key: 'flags',
    label: 'fields.lock_flags',
    fromTableWidth: SEPARATE_FLAGS_WIDTH,
    render: (_value, { flags }) => (
      <BadgeGroup>{flags.length > 0 ? <FlagBadges flags={flags} /> : <NoFlagsBadge />}</BadgeGroup>
    ),
  },
  {
    key: 'flags',
    id: 'status',
    label: 'fields.status',
    width: TRACE_COLUMN_MIN_WIDTH,
    belowTableWidth: SEPARATE_FLAGS_WIDTH,
    render: (_value, { signatureValid, flags }) => (
      <BadgeGroup>
        <SignatureBadge isValid={signatureValid} />
        <FlagBadges flags={flags} />
      </BadgeGroup>
    ),
  },
]

const renderRecord: TraceResultsProps<TraceRecordRow>['renderExpandedRow'] = (
  { record },
  hiddenFields,
) => <TraceRecordDetail record={record} hiddenFields={hiddenFields} />

const TraceRecordResults = (
  props: Omit<TraceResultsProps<TraceRecordRow>, 'columns' | 'renderExpandedRow'>,
) => <TraceResults<TraceRecordRow> {...props} columns={COLUMNS} renderExpandedRow={renderRecord} />

export default TraceRecordResults
