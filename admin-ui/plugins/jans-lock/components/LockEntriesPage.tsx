import React, { useCallback } from 'react'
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

const NO_ROWS: never[] = []

const LockEntriesPage = <T extends { id: string }>({
  title,
  canRead,
  form,
  fields,
  datesInPopup,
  onRefresh,
  rows,
  loadedCount = rows.length,
  columns,
  renderExpandedRow,
  expandColumnWidth,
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
            datesInPopup={datesInPopup}
            onRefresh={onRefresh}
            loading={isFetching}
          />
          <div className={classes.tableCard}>
            {!isError && loadedCount >= SEARCH_LIMIT && (
              <GluuText variant="p" disableThemeColor role="status" className={classes.limitNotice}>
                {t('messages.lock_limit_reached', { limit: SEARCH_LIMIT })}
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
              emptyMessage={isFetching ? '\u00A0' : t('messages.lock_no_entries')}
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
