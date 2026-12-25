import React from 'react'
import { GluuDetailGrid, type GluuDetailGridField } from '@/components/GluuDetailGrid'
import { jansLockConstants } from '../helper'

const LockDetailGrid = ({ fields }: { fields: GluuDetailGridField[] }) => (
  <GluuDetailGrid
    fields={fields.filter(({ value, valueNode }) => value || valueNode)}
    defaultDocCategory={jansLockConstants.DOC_CATEGORY}
  />
)

export default LockDetailGrid
