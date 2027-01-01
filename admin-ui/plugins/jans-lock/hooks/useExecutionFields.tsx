import React, { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import type { TraceExecutionItemResponse } from 'JansConfigApi'
import type { GluuDetailGridField } from '@/components/GluuDetailGrid'
import { LinkStatus } from '../components/LockBadges'
import { formatRecordRef } from '../helper'

export const useExecutionFields = () => {
  const { t } = useTranslation()

  return useCallback(
    (execution?: TraceExecutionItemResponse): GluuDetailGridField[] => {
      const { status, reason, record } = execution?.authentication ?? {}
      return [
        {
          label: 'fields.s_id',
          value: execution?.session_id,
          doc_entry: 'trace.sessionId',
          grow: true,
        },
        {
          label: 'fields.lock_session_issuer',
          value: execution?.session_issuer,
          doc_entry: 'trace.sessionIssuer',
          grow: true,
        },
        {
          label: 'fields.lock_bootstrap_record',
          value: formatRecordRef(execution?.bootstrap_record, t),
          doc_entry: 'trace.bootstrapRecord',
          grow: true,
        },
        {
          label: 'fields.authentication',
          valueNode: status ? <LinkStatus link={{ status, reason, record }} /> : null,
          doc_entry: 'trace.authentication',
          grow: true,
        },
      ]
    },
    [t],
  )
}
