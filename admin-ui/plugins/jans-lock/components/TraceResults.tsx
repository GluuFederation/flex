import React, { memo, useCallback } from 'react'
import useMediaQuery from '@mui/material/useMediaQuery'
import { GluuTable } from '@/components/GluuTable'
import { MOBILE_MEDIA_QUERY } from '@/constants'
import GluuLoadError from 'Routes/Apps/Gluu/GluuLoadError'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { useLockListStyles } from '../hooks/useLockListStyles'
import { useTraceColumns } from '../hooks/useTraceColumns'
import type { TraceResultsProps } from '../types'

const EXPAND_COLUMN_WIDTH = 56
const MOBILE_EXPAND_COLUMN_WIDTH = 36

const TraceResults = <T extends { id: string }>({
  title,
  columns,
  rows,
  renderExpandedRow,
  pagination,
  onPagingSizeSync,
  emptyMessage,
  errorMessage,
  onRetry,
}: TraceResultsProps<T>) => {
  const { classes, cx } = useLockListStyles()
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
  const { tableRef, shownColumns, getHiddenFields } = useTraceColumns(columns)

  const getRowKey = useCallback(({ id }: T) => id, [])

  const renderBoxedRow = useCallback(
    (row: T) => (
      <div className={classes.expandedArea}>
        <div className={classes.expandedContent}>
          {renderExpandedRow(row, getHiddenFields(row))}
        </div>
      </div>
    ),
    [classes, renderExpandedRow, getHiddenFields],
  )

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
        <div ref={tableRef}>
          <GluuTable<T>
            columns={shownColumns}
            data={rows}
            expandable
            expandColumnWidth={isMobile ? MOBILE_EXPAND_COLUMN_WIDTH : EXPAND_COLUMN_WIDTH}
            renderExpandedRow={renderBoxedRow}
            tableClassName={classes.compactTable}
            getRowKey={getRowKey}
            pagination={pagination}
            onPagingSizeSync={onPagingSizeSync}
            emptyMessage={emptyMessage}
          />
        </div>
      )}
    </div>
  )
}

export default memo(TraceResults) as typeof TraceResults
