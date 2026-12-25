import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { TraceInvocationItemResponse } from 'JansConfigApi'
import { GluuTable, type ColumnDef } from '@/components/GluuTable'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { formatRecordRef, toFindingRows } from '../helper'
import { useLockListStyles } from '../hooks/useLockListStyles'
import type { TraceFindingRow } from '../types'
import { StatusBadge } from './LockBadges'
import LockDetailGrid from './LockDetailGrid'

const TraceInvocationDetail = ({ invocation }: { invocation: TraceInvocationItemResponse }) => {
  const { t } = useTranslation()
  const { classes, cx } = useLockListStyles()
  const findings = useMemo(() => toFindingRows(invocation.findings), [invocation])

  const fields = useMemo(
    () => [
      {
        label: 'fields.lock_invocation_record',
        value: formatRecordRef(invocation.invocation_record, t),
        doc_entry: 'trace.invocationRecord',
      },
      {
        label: 'fields.lock_workload',
        value: invocation.workload_id,
        doc_entry: 'trace.workload',
      },
      {
        label: 'fields.lock_execution_authority',
        value: invocation.execution_authority,
        doc_entry: 'trace.executionAuthority',
      },
      {
        label: 'fields.lock_initiator_issuer',
        value: invocation.initiator?.issuer,
        doc_entry: 'trace.initiatorIssuer',
      },
      {
        label: 'fields.lock_decision_record',
        value: formatRecordRef(invocation.decision?.record, t),
        doc_entry: 'trace.decisionRecord',
      },
      {
        label: 'fields.lock_bootstrap_record',
        value: formatRecordRef(invocation.bootstrap?.record, t),
        doc_entry: 'trace.bootstrapRecord',
      },
      {
        label: 'fields.lock_authentication_record',
        value: formatRecordRef(invocation.authentication?.record, t),
        doc_entry: 'trace.authenticationRecord',
      },
    ],
    [invocation, t],
  )

  const columns: ColumnDef<TraceFindingRow>[] = useMemo(
    () => [
      { key: 'link', label: t('fields.lock_link'), sortable: false },
      {
        key: 'status',
        label: t('fields.status'),
        sortable: false,
        render: (_value, { status }) => <StatusBadge value={status} />,
      },
      { key: 'reason', label: t('fields.lock_reason'), sortable: false },
    ],
    [t],
  )

  return (
    <div className={classes.panel}>
      <LockDetailGrid fields={fields} />
      {findings.length > 0 && (
        <>
          <GluuText
            variant="h3"
            disableThemeColor
            className={cx(classes.panelTitle, classes.findingsTitle)}
          >
            {t('titles.lock_findings')}
          </GluuText>
          <GluuTable<TraceFindingRow> columns={columns} data={findings} />
        </>
      )}
    </div>
  )
}

export default TraceInvocationDetail
