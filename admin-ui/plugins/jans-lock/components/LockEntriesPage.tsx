import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { GluuTable } from '@/components/GluuTable'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'
import SetTitle from 'Utils/SetTitle'
import { SEARCH_LIMIT } from '../helper'
import { useLockListStyles } from '../hooks/useLockListStyles'
import { usePagedRows } from '../hooks/usePagedRows'
import type { LockEntriesPageProps } from '../types'
import LockSearchCard from './LockSearchCard'

const EXPAND_COLUMN_WIDTH = 56
const NO_ROWS: never[] = []

const LockEntriesPage = <T extends { id: string }>({
  title,
  canRead,
  form,
  fields,
  showDates,
  datesInPopup,
  onRefresh,
  rows,
  loadedCount = rows.length,
  limit = SEARCH_LIMIT,
  limitMessage,
  emptyMessage,
  columns,
  renderExpandedRow,
  expandColumnWidth = EXPAND_COLUMN_WIDTH,
  tableClassName,
  paging,
  isFetching,
  isError,
  onRetry,
}: LockEntriesPageProps<T>) => {
  const { t } = useTranslation()
  const { classes } = useLockListStyles()
  const currentRows = isError ? NO_ROWS : rows
  const { pageRows, pagination } = usePagedRows(currentRows, paging)
  const getRowKey = useCallback(({ id }: T) => id, [])

  SetTitle(title)

  return (
    <GluuLoader blocking={isFetching}>
      <div className={classes.page}>
        <GluuViewWrapper canShow={canRead}>
          <GluuText variant="h1" className={classes.mobilePageTitle}>
            {title}
          </GluuText>
          <LockSearchCard
            form={form}
            fields={fields}
            showDates={showDates}
            datesInPopup={datesInPopup}
            onRefresh={onRefresh}
            loading={isFetching}
          />
          <div className={classes.tableCard}>
            {!isError && loadedCount >= limit && (
              <GluuText variant="p" disableThemeColor role="status" className={classes.limitNotice}>
                {limitMessage ?? t('messages.lock_limit_reached', { limit })}
              </GluuText>
            )}
            <GluuTable<T>
              columns={columns}
              data={pageRows}
              expandable={renderExpandedRow !== undefined}
              renderExpandedRow={renderExpandedRow}
              expandColumnWidth={expandColumnWidth}
              tableClassName={tableClassName}
              pagination={pagination}
              onPagingSizeSync={paging.onPagingSizeSync}
              getRowKey={getRowKey}
              emptyMessage={isFetching ? '\u00A0' : (emptyMessage ?? t('messages.lock_no_entries'))}
              loadFailed={isError}
              onRetry={onRetry}
            />
          </div>
        </GluuViewWrapper>
      </div>
    </GluuLoader>
  )
}

export default LockEntriesPage
