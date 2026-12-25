import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { GluuButton } from '@/components/GluuButton'
import type { GluuDetailGridField } from '@/components/GluuDetailGrid'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { formatDateTime, getMissingContentMessage } from '../helper'
import { useCopyText } from '../hooks/useCopyText'
import { useLockListStyles } from '../hooks/useLockListStyles'
import type { TraceRecord } from '../types'
import { LockBadge, StatusBadge } from './LockBadges'
import LockDetailGrid from './LockDetailGrid'

const TraceRecordDetail = ({ record }: { record: TraceRecord }) => {
  const { t } = useTranslation()
  const { classes, themeColors } = useLockListStyles()
  const copy = useCopyText()
  const assertion = useMemo(
    () => record.assertion && JSON.stringify(record.assertion, null, 2),
    [record],
  )

  const sections = useMemo((): { title: string; fields: GluuDetailGridField[] }[] => {
    const { verification = {}, ingestion = {}, content_digest: contentDigest } = record
    const { key_authorized: keyAuthorized } = verification
    return [
      {
        title: 'titles.lock_verification',
        fields: [
          {
            label: 'fields.lock_content_digest',
            value: contentDigest,
            doc_entry: 'trace.contentDigest',
            fullWidth: true,
          },
          {
            label: 'fields.lock_key_thumbprint',
            value: verification.key_thumbprint,
            doc_entry: 'trace.keyThumbprint',
            fullWidth: true,
          },
          { label: 'fields.lock_key_id', value: verification.key_id, doc_entry: 'trace.keyId' },
          {
            label: 'fields.lock_key_authorized',
            valueNode:
              keyAuthorized == null ? null : (
                <LockBadge tone={keyAuthorized ? 'ok' : 'error'}>
                  {t(keyAuthorized ? 'options.yes' : 'options.no')}
                </LockBadge>
              ),
            doc_entry: 'trace.keyAuthorized',
          },
          {
            label: 'fields.lock_algorithm',
            value: verification.algorithm,
            doc_entry: 'trace.algorithm',
          },
          {
            label: 'fields.lock_verified_at',
            value: formatDateTime(verification.verified_at),
            doc_entry: 'trace.verifiedAt',
          },
        ],
      },
      {
        title: 'titles.lock_ingestion',
        fields: [
          {
            label: 'fields.lock_receipt_hash',
            value: ingestion.receipt_hash,
            doc_entry: 'trace.receiptHash',
            fullWidth: true,
          },
          {
            label: 'fields.lock_prev_receipt_hash',
            value: ingestion.prev_receipt_hash,
            doc_entry: 'trace.prevReceiptHash',
            fullWidth: true,
          },
          {
            label: 'fields.lock_receipt_state',
            valueNode: ingestion.receipt_state ? (
              <StatusBadge value={ingestion.receipt_state} />
            ) : null,
            doc_entry: 'trace.receiptState',
          },
          {
            label: 'fields.lock_reserved_members',
            value: ingestion.reserved_members?.join(', ') || t('options.none'),
            doc_entry: 'trace.reservedMembers',
          },
        ],
      },
    ]
  }, [record, t])

  const copyButtons = [
    { label: 'actions.lock_copy_assertion', text: assertion },
    { label: 'actions.lock_copy_raw_assertion', text: record.assertion_raw },
  ].flatMap(({ label, text }) => (text ? [{ label, text }] : []))

  return (
    <div className={classes.panel}>
      <div className={classes.recordSections}>
        {sections.map(({ title, fields }) => (
          <div key={title}>
            <GluuText variant="h3" disableThemeColor className={classes.panelTitle}>
              {t(title)}
            </GluuText>
            <LockDetailGrid fields={fields} />
          </div>
        ))}
      </div>
      {copyButtons.length > 0 && (
        <div className={classes.copyButtons}>
          {copyButtons.map(({ label, text }) => (
            <GluuButton
              key={label}
              type="button"
              outlined
              onClick={() => void copy(text)}
              textColor={themeColors.fontColor}
              borderColor={themeColors.formFooter.cancel.borderColor}
            >
              {t(label)}
            </GluuButton>
          ))}
        </div>
      )}
      {assertion ? (
        <pre className={classes.assertion}>{assertion}</pre>
      ) : (
        <GluuText variant="p" disableThemeColor className={classes.tableDescription}>
          {getMissingContentMessage(record, t)}
        </GluuText>
      )}
    </div>
  )
}

export default TraceRecordDetail
