import React, { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import type { TraceExecutionItemResponse } from 'JansConfigApi'
import type { GluuDetailGridField } from '@/components/GluuDetailGrid'
import { StatusBadge } from '../components/LockBadges'
import { formatRecordRef } from '../helper'
import { useLockListStyles } from './useLockListStyles'

const RECORD_NOT_RECEIVED = 'record_not_received'

export const useExecutionFields = () => {
  const { t } = useTranslation()
  const { classes } = useLockListStyles()

  return useCallback(
    (execution?: TraceExecutionItemResponse): GluuDetailGridField[] => {
      const { status, reason, record } = execution?.authentication ?? {}
      return [
        { label: 'fields.s_id', value: execution?.session_id, doc_entry: 'trace.sessionId' },
        {
          label: 'fields.lock_session_issuer',
          value: execution?.session_issuer,
          doc_entry: 'trace.sessionIssuer',
        },
        {
          label: 'fields.lock_bootstrap_record',
          value: formatRecordRef(execution?.bootstrap_record, t),
          doc_entry: 'trace.bootstrapRecord',
        },
        {
          label: 'fields.authentication',
          valueNode: status ? (
            <div className={classes.linkStatus}>
              <StatusBadge value={status} />
              {reason && <span>{t('messages.lock_link_reason', { reason })}</span>}
            </div>
          ) : null,
          doc_entry: 'trace.authentication',
        },
        {
          label: 'fields.lock_authentication_record',
          value:
            formatRecordRef(record, t) ||
            (reason === RECORD_NOT_RECEIVED ? t('messages.lock_record_not_received') : ''),
          doc_entry: 'trace.authenticationRecord',
        },
      ]
    },
    [t, classes],
  )
}
