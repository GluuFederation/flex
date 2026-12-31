import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { EMPTY_CELL_PLACEHOLDER } from '@/components/GluuTable'
import { DateBadge } from '../components/LockBadges'
import type { LockNodeColumn } from '../types'
import { useLockListStyles } from './useLockListStyles'

export const useNodeColumns = (): LockNodeColumn[] => {
  const { t } = useTranslation()
  const { classes, cx } = useLockListStyles()

  return useMemo(
    () => [
      {
        key: 'date',
        label: t('fields.date'),
        sortable: false,
        width: 150,
        render: (_value, { date }) => (date ? <DateBadge date={date} /> : EMPTY_CELL_PLACEHOLDER),
      },
      { key: 'time', label: t('fields.lock_time'), sortable: false, width: 90 },
      {
        key: 'service',
        label: t('fields.lock_service'),
        sortable: false,
        render: (_value, { service }) => (
          <div className={classes.breakableCell}>{service || EMPTY_CELL_PLACEHOLDER}</div>
        ),
      },
      {
        key: 'nodeName',
        label: t('fields.lock_node'),
        sortable: false,
        render: (_value, { nodeName }, _rowIndex, context) => (
          <div className={cx(classes.breakableCell, !context?.isExpanded && classes.oneLine)}>
            {nodeName || EMPTY_CELL_PLACEHOLDER}
          </div>
        ),
      },
    ],
    [t, classes, cx],
  )
}
