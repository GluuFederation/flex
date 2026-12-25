import React from 'react'
import { Link } from 'react-router-dom'
import { getExecutionRoute } from '../helper'
import { useLockListStyles } from '../hooks/useLockListStyles'
import type { TraceExecutionLinkProps } from '../types'

const TraceExecutionLink = ({ executionId, authority, execution }: TraceExecutionLinkProps) => {
  const { classes } = useLockListStyles()
  if (!executionId) return null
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
