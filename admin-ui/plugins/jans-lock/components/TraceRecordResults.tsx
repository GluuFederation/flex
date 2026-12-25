import React, { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { ColumnDef } from '@/components/GluuTable'
import { useLockListStyles } from '../hooks/useLockListStyles'
import type { TraceRecordRow, TraceResultsProps } from '../types'
import { DateTimeCell, LockBadge } from './LockBadges'
import TraceRecordDetail from './TraceRecordDetail'
import TraceResults from './TraceResults'

const ID_COLUMN_MIN_WIDTH = 200

const TraceRecordResults = (
  props: Omit<TraceResultsProps<TraceRecordRow>, 'columns' | 'renderExpandedRow'>,
) => {
  const { t } = useTranslation()
  const { classes } = useLockListStyles()

  const columns: ColumnDef<TraceRecordRow>[] = useMemo(
    () => [
      {
        key: 'receiptSequence',
        label: t('fields.lock_receipt_sequence'),
        sortable: false,
        width: 120,
      },
      {
        key: 'date',
        label: t('fields.lock_received_at'),
        sortable: false,
        width: 150,
        render: (_value, { date, time }) => <DateTimeCell date={date} time={time} />,
      },
      {
        key: 'producerId',
        label: t('fields.lock_producer'),
        sortable: false,
        render: (_value, { producerId }) => (
          <span className={classes.breakableCell}>{producerId}</span>
        ),
      },
      {
        key: 'recordId',
        label: t('fields.lock_record_id'),
        sortable: false,
        minWidth: ID_COLUMN_MIN_WIDTH,
        render: (_value, { recordId }) => <span className={classes.breakableCell}>{recordId}</span>,
      },
      {
        key: 'signatureValid',
        label: t('fields.lock_signature'),
        sortable: false,
        width: 120,
        render: (_value, { signatureValid }) => (
          <LockBadge tone={signatureValid ? 'ok' : 'error'}>
            {t(signatureValid ? 'options.lock_signature_valid' : 'options.lock_signature_invalid')}
          </LockBadge>
        ),
      },
      {
        key: 'flags',
        label: t('fields.lock_flags'),
        sortable: false,
        render: (_value, { flags }) => (
          <div className={classes.badgeGroup}>
            {flags.length > 0 ? (
              flags.map(({ label, tone }) => (
                <LockBadge key={label} tone={tone}>
                  {t(label)}
                </LockBadge>
              ))
            ) : (
              <LockBadge>{t('options.none')}</LockBadge>
            )}
          </div>
        ),
      },
    ],
    [t, classes],
  )

  const renderExpandedRow = useCallback(
    ({ record }: TraceRecordRow) => <TraceRecordDetail record={record} />,
    [],
  )

  return (
    <TraceResults<TraceRecordRow>
      {...props}
      columns={columns}
      renderExpandedRow={renderExpandedRow}
    />
  )
}

export default TraceRecordResults
