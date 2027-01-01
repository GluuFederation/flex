import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { GluuDetailGridField } from '@/components/GluuDetailGrid'
import type { TraceColumn } from '../types'

export const useTraceColumns = <T>(columns: TraceColumn<T>[]) => {
  const { t } = useTranslation()
  const [reachedWidth, setReachedWidth] = useState(Number.POSITIVE_INFINITY)

  const tableRef = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element) return
      const limits = columns.flatMap(({ fromTableWidth = 0, belowTableWidth = 0 }) => [
        fromTableWidth,
        belowTableWidth,
      ])
      const measure = () => {
        const width = element.clientWidth || Number.POSITIVE_INFINITY
        setReachedWidth(Math.max(...limits.filter((limit) => limit <= width)))
      }
      measure()
      const observer = new ResizeObserver(measure)
      observer.observe(element)
      return () => observer.disconnect()
    },
    [columns],
  )

  const [shownColumns, hiddenColumns] = useMemo(() => {
    const isShown = ({
      fromTableWidth = 0,
      belowTableWidth = Number.POSITIVE_INFINITY,
    }: TraceColumn<T>) => fromTableWidth <= reachedWidth && reachedWidth < belowTableWidth
    return [
      columns
        .filter(isShown)
        .map((column) => ({ ...column, label: t(column.label), sortable: false })),
      columns.filter((column) => column.doc_entry && !isShown(column)),
    ]
  }, [columns, reachedWidth, t])

  const getHiddenFields = useCallback(
    (row: T): GluuDetailGridField[] =>
      hiddenColumns.map(({ key, label, doc_entry, render }) => ({
        label,
        doc_entry,
        valueNode: render?.(row[key], row, 0) ?? String(row[key] ?? ''),
        grow: true,
      })),
    [hiddenColumns],
  )

  return { tableRef, shownColumns, getHiddenFields }
}
