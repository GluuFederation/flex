import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { GluuButton } from '@/components/GluuButton'
import { EMPTY_CELL_PLACEHOLDER, GluuTable, type ColumnDef } from '@/components/GluuTable'
import { ChevronIcon } from '@/components/SVG'
import { ContentCopyIcon, SearchIcon } from '@/components/icons'
import { ICON_SIZE, INPUT } from '@/constants'
import { useAppDispatch } from '@/redux/hooks'
import { updateToast } from 'Redux/features/toastSlice'
import { logger } from '@/utils/logger'
import { usePaginationState } from '@/utils/pagingUtils'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { getMetricGroup, sumValues, toKeyValueRows } from '../helper'
import { useLockListStyles, useLockToolbarStyles } from '../hooks/useLockListStyles'
import { usePagedRows } from '../hooks/usePagedRows'
import type { KeyValueRow, KeyValueView, LockKeyValuePanelProps } from '../types'
import { LockBadge } from './LockBadges'

const getRowKey = ({ key, isTotal }: KeyValueRow) => (isTotal ? 'total' : `entry-${key}`)

const LockKeyValuePanel = ({
  entries,
  keyLabel,
  valueLabel,
  filterPlaceholder,
  emptyMessage,
  detail,
}: LockKeyValuePanelProps) => {
  const { t, i18n } = useTranslation()
  const dispatch = useAppDispatch()
  const { classes, cx, themeColors } = useLockListStyles()
  const toolbarClasses = useLockToolbarStyles()
  const [pattern, setPattern] = useState('')
  const [view, setView] = useState<KeyValueView>(detail === 'category' ? 'key' : 'highest')
  const paging = usePaginationState()
  const { setPageNumber } = paging

  const rows = useMemo(() => toKeyValueRows(entries, pattern, view), [entries, pattern, view])
  const { pageRows, pagination } = usePagedRows(rows, paging)
  const tableRows = useMemo(
    () =>
      detail === 'share' && pageRows.length > 0
        ? [
            ...pageRows,
            {
              key: t('fields.lock_total'),
              value: sumValues(rows.map(({ value }) => value)),
              isTotal: true,
            },
          ]
        : pageRows,
    [detail, pageRows, rows, t],
  )

  const columns: ColumnDef<KeyValueRow>[] = useMemo(() => {
    const { format } = new Intl.NumberFormat(i18n.language)
    const { format: formatShare } = new Intl.NumberFormat(i18n.language, {
      style: 'percent',
      maximumSignificantDigits: 2,
    })
    const total = sumValues(Object.values(entries))
    const cellClass = detail ? classes.thirdCell : classes.halfCell
    const detailColumns: Record<'share' | 'category', ColumnDef<KeyValueRow>> = {
      share: {
        key: 'value',
        id: 'share',
        label: t('fields.share'),
        sortable: false,
        render: (_value, { value, isTotal }) => {
          const share = total > 0 ? value / total : 0
          return (
            <div className={cx(cellClass, isTotal && classes.totalCell)}>
              {isTotal ? (
                formatShare(share)
              ) : (
                <div className={classes.share}>
                  <div className={classes.shareTrack}>
                    <div className={classes.shareFill} style={{ width: `${share * 100}%` }} />
                  </div>
                  {formatShare(share)}
                </div>
              )}
            </div>
          )
        },
      },
      category: {
        key: 'key',
        id: 'category',
        label: t('fields.lock_category'),
        sortable: false,
        render: (_value, { key }) => {
          const group = getMetricGroup(key)
          return (
            <div className={cellClass}>
              {group ? (
                <LockBadge tone="plain">
                  {t(`options.lock_category_${group}`, { defaultValue: group })}
                </LockBadge>
              ) : (
                EMPTY_CELL_PLACEHOLDER
              )}
            </div>
          )
        },
      },
    }
    return [
      {
        key: 'key',
        label: t(keyLabel),
        sortable: false,
        render: (_value, { key, isTotal }) => (
          <div className={cx(classes.breakableCell, cellClass, isTotal && classes.totalCell)}>
            {key}
          </div>
        ),
      },
      ...(detail ? [detailColumns[detail]] : []),
      {
        key: 'value',
        label: t(valueLabel),
        sortable: false,
        render: (_value, { value, isTotal }) => (
          <div className={cx(cellClass, isTotal && classes.totalCell)}>{format(value)}</div>
        ),
      },
    ]
  }, [t, i18n.language, classes, cx, entries, keyLabel, valueLabel, detail])

  const sortOptions = [
    { value: 'highest', label: t('options.lock_sort_highest', { field: t(valueLabel) }) },
    {
      value: 'key',
      label: t(detail === 'category' ? 'fields.lock_category' : 'options.lock_sort_key'),
    },
  ]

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
            <span className={cx(toolbarClasses.searchIcon, classes.filterIcon)}>
              <SearchIcon className={toolbarClasses.searchIconSvg} />
            </span>
            <input
              type="text"
              value={pattern}
              onChange={({ target }) => {
                setPattern(target.value)
                setPageNumber(0)
              }}
              placeholder={t(filterPlaceholder)}
              className={cx(toolbarClasses.searchInput, classes.filterInput)}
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
              {sortOptions.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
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
          <ContentCopyIcon className={toolbarClasses.searchIconSvg} />
          {t('actions.lock_copy_json')}
        </GluuButton>
      </div>
      <GluuTable<KeyValueRow>
        columns={columns}
        data={tableRows}
        pagination={pagination}
        getRowKey={getRowKey}
        emptyMessage={t('messages.no_data')}
      />
    </div>
  )
}

export default LockKeyValuePanel
