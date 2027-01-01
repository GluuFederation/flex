import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { LINK_LABELS, formatRecordRef } from '../helper'
import { useLockListStyles } from '../hooks/useLockListStyles'
import type { TraceInvocationDetailProps } from '../types'
import { LinkStatus } from './LockBadges'
import LockDetailGrid from './LockDetailGrid'

const TraceInvocationDetail = ({ invocation, links, hiddenFields }: TraceInvocationDetailProps) => {
  const { t } = useTranslation()
  const { classes } = useLockListStyles()

  const fields = useMemo(
    () => [
      ...hiddenFields,
      { label: 'fields.lock_action', value: invocation.action, doc_entry: 'trace.action' },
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
        grow: true,
      },
      {
        label: 'fields.lock_invocation_record',
        value: formatRecordRef(invocation.invocation_record, t),
        doc_entry: 'trace.invocationRecord',
        grow: true,
      },
    ],
    [invocation, hiddenFields, t],
  )

  const linkFields = useMemo(
    () =>
      links.map((row) => ({
        label: LINK_LABELS[row.link],
        valueNode: <LinkStatus link={row} />,
        doc_entry: `trace.${row.link}`,
        grow: true,
      })),
    [links],
  )

  return (
    <div className={classes.panel}>
      <LockDetailGrid fields={fields} />
      {linkFields.length > 0 && (
        <div className={classes.links}>
          <GluuText variant="h3" disableThemeColor className={classes.panelTitle}>
            {t('fields.lock_links')}
          </GluuText>
          <LockDetailGrid fields={linkFields} />
        </div>
      )}
    </div>
  )
}

export default TraceInvocationDetail
