import React, { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { GluuButton } from '@/components/GluuButton'
import { GluuTable, type ColumnDef } from '@/components/GluuTable'
import { ChevronIcon } from '@/components/SVG'
import { SearchIcon } from '@/components/icons'
import { ICON_SIZE, INPUT } from '@/constants'
import { useAppDispatch } from '@/redux/hooks'
import { updateToast } from 'Redux/features/toastSlice'
import { logger } from '@/utils/logger'
import { getRowsPerPageOptions } from '@/utils/pagingUtils'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { toKeyValueRows } from '../helper'
import { useLockListStyles, useLockToolbarStyles } from '../hooks/useLockListStyles'
import { usePagedRows } from '../hooks/usePagedRows'
import type { KeyValueRow, KeyValueView, LockKeyValuePanelProps } from '../types'

const [DEFAULT_ROWS_PER_PAGE] = getRowsPerPageOptions()

const getRowKey = ({ key }: KeyValueRow) => key

const LockKeyValuePanel = ({ entries, valueLabel, emptyMessage }: LockKeyValuePanelProps) => {
  const { t, i18n } = useTranslation()
  const dispatch = useAppDispatch()
  const { classes, cx, themeColors } = useLockListStyles()
  const toolbarClasses = useLockToolbarStyles()
  const [pattern, setPattern] = useState('')
  const [view, setView] = useState<KeyValueView>('')
  const [pageNumber, setPageNumber] = useState(0)
  const [limit, setLimit] = useState(DEFAULT_ROWS_PER_PAGE)

  const rows = useMemo(() => toKeyValueRows(entries, pattern, view), [entries, pattern, view])
  const { pageRows, pagination } = usePagedRows(rows, {
    limit,
    setLimit,
    pageNumber,
    setPageNumber,
  })

  const columns: ColumnDef<KeyValueRow>[] = useMemo(() => {
    const { format } = new Intl.NumberFormat(i18n.language)
    return [
      {
        key: 'key',
        label: t('fields.lock_key'),
        sortable: false,
        align: 'left',
        render: (_value, { key }) => <span className={classes.breakableCell}>{key}</span>,
      },
      {
        key: 'value',
        label: t(valueLabel),
        sortable: false,
        align: 'right',
        render: (_value, { value }) => format(value),
      },
    ]
  }, [t, i18n.language, classes, valueLabel])

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(entries, null, 2))
      dispatch(updateToast(true, 'success', t('messages.copied')))
    } catch (error) {
      logger.error(
        'Failed to copy Lock entry data:',
        error instanceof Error ? error : String(error),
      )
      dispatch(updateToast(true, 'error', t('messages.copy_failed')))
    }
  }, [entries, dispatch, t])

  if (Object.keys(entries).length === 0) {
    return (
      <GluuText variant="p" disableThemeColor className={classes.emptyPanel}>
        {t(emptyMessage)}
      </GluuText>
    )
  }

  return (
    <div className={classes.panel}>
      <div className={cx(toolbarClasses.container, classes.panelToolbar)}>
        <label className={cx(toolbarClasses.fieldGroupSearch, toolbarClasses.fieldLabel)}>
          {t('fields.lock_filter')}:
          <span className={toolbarClasses.searchWrapper}>
            <span className={toolbarClasses.searchIcon}>
              <SearchIcon className={toolbarClasses.searchIconSvg} />
            </span>
            <input
              type="text"
              value={pattern}
              onChange={({ target }) => {
                setPattern(target.value)
                setPageNumber(0)
              }}
              placeholder={t('placeholders.lock_filter_entries')}
              className={toolbarClasses.searchInput}
            />
          </span>
        </label>
        <label className={cx(toolbarClasses.fieldGroup, toolbarClasses.fieldLabel)}>
          {t('fields.sort_by')}:
          <span className={toolbarClasses.filterSelectWrapper}>
            <select
              value={view}
              onChange={({ target }) => {
                setView(target.value as KeyValueView)
                setPageNumber(0)
              }}
              className={toolbarClasses.filterSelect}
            >
              <option value="">{t('options.none')}</option>
              <option value="highest">{t('options.lock_sort_highest')}</option>
              <option value="key">{t('options.lock_sort_key')}</option>
            </select>
            <span className={toolbarClasses.filterSelectChevron}>
              <ChevronIcon width={ICON_SIZE.MD} height={ICON_SIZE.MD} direction="down" />
            </span>
          </span>
        </label>
        <GluuButton
          type="button"
          outlined
          onClick={handleCopy}
          minHeight={INPUT.HEIGHT}
          textColor={themeColors.fontColor}
          borderColor={themeColors.formFooter.cancel.borderColor}
        >
          {t('actions.lock_copy_json')}
        </GluuButton>
      </div>
      <GluuTable<KeyValueRow>
        columns={columns}
        data={pageRows}
        pagination={pagination}
        getRowKey={getRowKey}
        emptyMessage={t('messages.no_data')}
      />
    </div>
  )
}

export default LockKeyValuePanel
