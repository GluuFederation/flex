import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { GluuButton } from '@/components/GluuButton'
import type { GluuDetailGridField } from '@/components/GluuDetailGrid'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { PRECISE_TIME_FORMAT, formatDateTime, getMissingContentMessage } from '../helper'
import { useCopyText } from '../hooks/useCopyText'
import { useLockListStyles } from '../hooks/useLockListStyles'
import type { TraceRecordDetailProps } from '../types'
import { CodeBadge, LockBadge } from './LockBadges'
import LockDetailGrid from './LockDetailGrid'

const TraceRecordDetail = ({ record, hiddenFields }: TraceRecordDetailProps) => {
  const { t } = useTranslation()
  const { classes, themeColors } = useLockListStyles()
  const copy = useCopyText()
  const assertion = useMemo(
    () => record.assertion && JSON.stringify(record.assertion, null, 2),
    [record],
  )

  const sections = useMemo(() => {
    const { verification = {}, ingestion = {}, content_digest: contentDigest } = record
    const { key_authorized: keyAuthorized } = verification
    const getHashField = (label: string, hash: string | undefined, doc_entry: string) => ({
      label,
      valueNode: hash ? <span className={classes.hash}>{hash}</span> : null,
      doc_entry,
      fullWidth: true,
    })
    return [
      {
        title: 'titles.lock_verification',
        fields: [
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
        hashes: [
          getHashField('fields.lock_content_digest', contentDigest, 'trace.contentDigest'),
          getHashField(
            'fields.lock_key_thumbprint',
            verification.key_thumbprint,
            'trace.keyThumbprint',
          ),
        ],
      },
      {
        title: 'titles.lock_ingestion',
        fields: [
          {
            label: 'fields.lock_received_at',
            value: formatDateTime(ingestion.received_at, PRECISE_TIME_FORMAT),
            doc_entry: 'trace.receivedAt',
          },
          {
            label: 'fields.lock_receipt_state',
            valueNode: ingestion.receipt_state ? (
              <CodeBadge code={ingestion.receipt_state} />
            ) : null,
            doc_entry: 'trace.receiptState',
          },
          {
            label: 'fields.lock_reserved_members',
            value: ingestion.reserved_members?.join(', ') || t('options.none'),
            doc_entry: 'trace.reservedMembers',
          },
        ],
        hashes: [
          getHashField('fields.lock_receipt_hash', ingestion.receipt_hash, 'trace.receiptHash'),
          getHashField(
            'fields.lock_prev_receipt_hash',
            ingestion.prev_receipt_hash,
            'trace.prevReceiptHash',
          ),
        ],
      },
    ]
  }, [record, classes.hash, t])

  const remainingFields = useMemo((): GluuDetailGridField[] => {
    const { human_principal: person, human_sponsor: initiator, retention } = record
    return [
      {
        label: 'fields.lock_person_issuer',
        value: person?.issuer,
        doc_entry: 'trace.personIssuer',
      },
      {
        label: 'fields.lock_person_subject',
        value: person?.sub,
        doc_entry: 'trace.personSubject',
      },
      {
        label: 'fields.lock_initiator_issuer',
        value: initiator?.issuer,
        doc_entry: 'trace.initiatorIssuer',
      },
      { label: 'fields.lock_initiator', value: initiator?.sub, doc_entry: 'trace.initiator' },
      {
        label: 'fields.lock_removed_at',
        value: formatDateTime(retention?.removed_at),
        doc_entry: 'trace.removedAt',
      },
    ]
  }, [record])

  const copyButtons = [
    { label: 'actions.lock_copy_assertion', text: assertion },
    { label: 'actions.lock_copy_raw_assertion', text: record.assertion_raw },
  ].flatMap(({ label, text }) => (text ? [{ label, text }] : []))

  return (
    <div className={classes.panel}>
      {hiddenFields.length > 0 && (
        <div className={classes.recordFields}>
          <LockDetailGrid fields={hiddenFields} />
        </div>
      )}
      <div className={classes.recordSections}>
        {sections.map(({ title, fields, hashes }) => (
          <div key={title}>
            <GluuText variant="h3" disableThemeColor className={classes.panelTitle}>
              {t(title)}
            </GluuText>
            <div className={classes.sectionFields}>
              <LockDetailGrid fields={fields} />
            </div>
            <LockDetailGrid fields={hashes} />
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
        <>
          <GluuText variant="p" disableThemeColor className={classes.tableDescription}>
            {getMissingContentMessage(record, t)}
          </GluuText>
          <LockDetailGrid fields={remainingFields} />
        </>
      )}
    </div>
  )
}

export default TraceRecordDetail
