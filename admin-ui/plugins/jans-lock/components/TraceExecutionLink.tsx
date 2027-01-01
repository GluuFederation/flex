import React from 'react'
import { Link } from 'react-router-dom'
import { EMPTY_CELL_PLACEHOLDER } from '@/components/GluuTable'
import { getExecutionRoute } from '../helper'
import { useLockListStyles } from '../hooks/useLockListStyles'
import type { TraceExecutionLinkProps } from '../types'

const TraceExecutionLink = ({ executionId, authority, execution }: TraceExecutionLinkProps) => {
  const { classes } = useLockListStyles()
  if (!executionId) return EMPTY_CELL_PLACEHOLDER
  return (
    <Link
      to={getExecutionRoute(executionId, authority)}
      state={{ execution }}
      className={classes.link}
    >
      {executionId}
    </Link>
  )
}

export default TraceExecutionLink
