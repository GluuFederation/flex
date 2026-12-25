import React, { useCallback } from 'react'
import { GluuTable } from '@/components/GluuTable'
import GluuLoadError from 'Routes/Apps/Gluu/GluuLoadError'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { useLockListStyles } from '../hooks/useLockListStyles'
import type { TraceResultsProps } from '../types'

const TraceResults = <T extends { id: string }>({
  title,
  columns,
  rows,
  actions,
  renderExpandedRow,
  pagination,
  onPagingSizeSync,
  emptyMessage,
  errorMessage,
  onRetry,
}: TraceResultsProps<T>) => {
  const { classes, cx } = useLockListStyles()

  const getRowKey = useCallback(({ id }: T) => id, [])

  return (
    <div className={classes.tableCard}>
      {title && (
        <GluuText
          variant="h2"
          disableThemeColor
          className={cx(classes.tableTitle, classes.resultsTitle)}
        >
          {title}
        </GluuText>
      )}
      {errorMessage ? (
        <GluuLoadError message={errorMessage} onRetry={onRetry} />
      ) : (
        <GluuTable<T>
          columns={columns}
          data={rows}
          actions={actions}
          expandable
          renderExpandedRow={renderExpandedRow}
          getRowKey={getRowKey}
          pagination={pagination}
          onPagingSizeSync={onPagingSizeSync}
          emptyMessage={emptyMessage}
        />
      )}
    </div>
  )
}

export default TraceResults
