import React, { memo, useMemo } from 'react'
import { GluuDetailGrid, type GluuDetailGridField } from '@/components/GluuDetailGrid'
import { jansLockConstants } from '../helper'
import { TextCell } from './LockBadges'

const withBreaks = (field: GluuDetailGridField): GluuDetailGridField =>
  typeof field.value === 'string' && field.value.includes('/')
    ? { ...field, valueNode: field.valueNode ?? <TextCell value={field.value} /> }
    : field

const LockDetailGrid = ({ fields }: { fields: GluuDetailGridField[] }) => {
  const shownFields = useMemo(
    () => fields.filter(({ value, valueNode }) => value || valueNode).map(withBreaks),
    [fields],
  )
  return <GluuDetailGrid fields={shownFields} defaultDocCategory={jansLockConstants.DOC_CATEGORY} />
}

export default memo(LockDetailGrid)
