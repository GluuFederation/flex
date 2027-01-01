import React, { useState, useMemo, useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { ExpandMore as ExpandMoreIcon, RestartAltIcon } from '@/components/icons'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK } from '@/context/theme/constants'
import GluuText from '@/routes/Apps/Gluu/GluuText'
import GluuLoadError from '@/routes/Apps/Gluu/GluuLoadError'
import { GluuButton } from '@/components/GluuButton'
import { GluuSpinner } from '@/components/GluuSpinner'
import { useStyles } from './GluuTable.style'
import { T_KEYS, EMPTY_CELL_PLACEHOLDER } from './constants'
import type {
  CellValue,
  ColumnDef,
  ColumnKey,
  ColumnWidthInput,
  GluuTableProps,
  SortDirection,
} from './types'
import { planColumnWidths, withHeaderMin } from './columnWidths'
import { ChevronIcon } from '@/components/SVG'
import { ICON_SIZE, MOBILE_MEDIA_QUERY } from '@/constants'
import { REGEX_PX_LENGTH } from '@/utils/regex'
import { sortRowActions } from './rowActions'
import {
  getDefaultPagingSize,
  getRowsPerPageOptions,
  PAGING_SIZE_CHANGED_EVENT,
} from '@/utils/pagingUtils'

const TABLE_MIN_WIDTH = 1024
const TABLE_RESPONSIVE_BREAKPOINT = 1200
const MOBILE_TABLE_MIN_WIDTH = 560
const MIN_COL_WIDTH = 60
const EMPTY_TABLE_ESTIMATE = 15
const COLUMN_MIN_PCT = 10
const COLUMN_MAX_PCT = 30
const AUTO_COL_MIN_PX = 100
const AUTO_COL_MAX_PX = 520
const MOBILE_AUTO_COL_MAX_PX = 200
const AUTO_COL_CHAR_PX = 8
const AUTO_COL_PADDING_PX = 32
const CONTENT_MIN_PX = 120
const UNBREAKABLE_MAX_PX = 240

const TABLE_RESPONSIVE_QUERY = `(max-width: ${TABLE_RESPONSIVE_BREAKPOINT - 1}px)`

const useMediaMatch = (query: string): boolean => {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia(query).matches
  })
  useEffect(() => {
    if (typeof window === 'undefined') return
    const mql = window.matchMedia(query)
    const onChange = (e: MediaQueryListEvent) => setMatches(e.matches)
    setMatches(mql.matches)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [query])
  return matches
}

const useIsBelowResponsiveBreakpoint = (): boolean => useMediaMatch(TABLE_RESPONSIVE_QUERY)

const parseMinWidth = (col: { minWidth?: string | number }): string | number | undefined => {
  const mw = col.minWidth
  if (typeof mw === 'number' && mw > 0) return mw
  if (typeof mw === 'string') return mw.trim()
  return undefined
}

const parseMaxWidth = (col: { maxWidth?: string | number }): string | undefined => {
  const mw = col.maxWidth
  if (mw == null) return undefined
  if (typeof mw === 'number' && mw > 0) return `${mw}px`
  if (typeof mw === 'string' && mw.trim()) return mw.trim()
  return undefined
}

const parseColumnWidth = (col: { width?: string | number }): string | undefined =>
  typeof col.width === 'string' && col.width.trim() ? col.width.trim() : undefined

const colId = <T,>(col: { key: ColumnKey<T>; id?: string }): string => col.id ?? col.key

const headerMinWidthVar = (colIdx: number): string => `--gluu-col-min-${colIdx}`

const columnWidthVar = (colIdx: number): string => `--gluu-col-w-${colIdx}`

const TABLE_MIN_WIDTH_VAR = '--gluu-table-min'

const toPx = (value: string | number | undefined): number | undefined => {
  if (typeof value === 'number') return value > 0 ? value : undefined
  const match = typeof value === 'string' ? REGEX_PX_LENGTH.exec(value.trim()) : null
  const px = match ? parseFloat(match[1]) : 0
  return px > 0 ? px : undefined
}

const fixedWidthPx = (col: { width?: string | number }): number | undefined => toPx(col.width)

const actionsColumnWidth = (count: number): number => Math.max(100, count * 40 + 16)

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max)

const horizontalPadding = (el: Element): number => {
  const style = window.getComputedStyle(el)
  return (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0)
}

const paddingUpTo = (from: Element, to: Element): number => {
  let total = 0
  for (let el: Element | null = from; el && el !== to; el = el.parentElement) {
    total += horizontalPadding(el)
  }
  return total + horizontalPadding(to)
}

const measureCellContent = (
  table: HTMLTableElement,
  mode: 'max' | 'min',
  count: number,
): number[] => {
  const widths = Array.from({ length: count }, () => 0)
  table.dataset.measure = mode
  table
    .querySelectorAll<HTMLElement>(':scope > tbody > tr > td > [data-cell-content]')
    .forEach((el) => {
      const colIdx = Number(el.dataset.cellContent)
      widths[colIdx] = Math.max(widths[colIdx] ?? 0, Math.ceil(el.getBoundingClientRect().width))
    })
  delete table.dataset.measure
  return widths
}

const measureColumnInputs = <T,>(
  table: HTMLTableElement,
  columns: ColumnDef<T>[],
  headerMin: number[],
): ColumnWidthInput[] => {
  const maxContent = measureCellContent(table, 'max', columns.length)
  const minContent = measureCellContent(table, 'min', columns.length)
  const firstCell = table.querySelector(':scope > tbody > tr > td > [data-cell-content]')
  const cellPadding = firstCell?.parentElement ? horizontalPadding(firstCell.parentElement) : 0
  return columns.map((col, colIdx) => {
    const declaredPx = fixedWidthPx(col)
    const declaredWidth = parseColumnWidth(col)
    if (declaredPx == null && declaredWidth != null && declaredWidth !== 'auto') {
      const th = table.querySelector<HTMLElement>(
        `:scope > thead > tr > th[data-col-index="${colIdx}"]`,
      )
      return { fixed: th?.getBoundingClientRect().width ?? 0, pref: 0, min: 0, need: 0 }
    }
    const userMin = toPx(col.minWidth) ?? 0
    const userMax = toPx(col.maxWidth) ?? Number.POSITIVE_INFINITY
    const content = maxContent[colIdx] > 0 ? maxContent[colIdx] + cellPadding : 0
    const rawUnbreakable = minContent[colIdx] > 0 ? minContent[colIdx] + cellPadding : 0
    const unbreakable = rawUnbreakable > UNBREAKABLE_MAX_PX ? 0 : rawUnbreakable
    const base =
      content > 0
        ? Math.min(content, declaredPx ?? AUTO_COL_MAX_PX)
        : (declaredPx ?? AUTO_COL_MIN_PX)
    const min = clamp(
      Math.max(headerMin[colIdx] ?? 0, unbreakable, Math.min(base, CONTENT_MIN_PX)),
      userMin,
      userMax,
    )
    const pref = clamp(Math.max(headerMin[colIdx] ?? 0, base, min), userMin, userMax)
    return {
      fixed: null,
      pref,
      min: Math.min(min, pref),
      need: Math.max(0, Math.min(content, userMax) - pref),
    }
  })
}

const measureReservedWidth = (table: HTMLTableElement): number =>
  Array.from(
    table.querySelectorAll<HTMLElement>(':scope > thead > tr > th[data-fixed-col]'),
  ).reduce((total, th) => total + th.getBoundingClientRect().width, 0)

const fixedColumnWidth = (col: { width?: string | number }, colIdx: number): string | undefined => {
  const px = fixedWidthPx(col)
  return px != null ? `max(${px}px, var(${headerMinWidthVar(colIdx)}, 0px))` : undefined
}

const estimateContentLength = (value: CellValue | CellValue[]): number => {
  if (value == null) return 1
  if (Array.isArray(value)) {
    if (value.length === 0) return 1
    return Math.max(...value.map((v) => String(v ?? '').length))
  }
  if (typeof value === 'boolean') return 3
  if (typeof value === 'number') return String(value).length
  return String(value).length
}

const computeContentBasedWidths = <T,>(
  columns: { key: ColumnKey<T>; id?: string; label: string }[],
  data: T[],
): Record<string, string> => {
  const totalCols = columns.length
  if (totalCols === 0) return {}

  const scores: number[] = columns.map((col) => {
    const headerLen = col.label.length
    let maxContentLen = headerLen
    for (const row of data) {
      const rawVal = row[col.key]
      const len = estimateContentLength(
        Array.isArray(rawVal) ? (rawVal as CellValue[]) : (rawVal as CellValue),
      )
      maxContentLen = Math.max(maxContentLen, len)
    }
    if (data.length === 0) {
      maxContentLen = Math.max(maxContentLen, EMPTY_TABLE_ESTIMATE)
    }
    return 1 + maxContentLen * 0.1
  })

  const totalScore = scores.reduce((a, b) => a + b, 0)
  const rawPcts = scores.map((s) => (s / totalScore) * 100)
  const clamped = rawPcts.map((p) => Math.max(COLUMN_MIN_PCT, Math.min(COLUMN_MAX_PCT, p)))
  const sumClamped = clamped.reduce((a, b) => a + b, 0)
  const pcts =
    sumClamped > 0 ? clamped.map((p) => (p / sumClamped) * 100) : clamped.map(() => 100 / totalCols)

  return Object.fromEntries(columns.map((col, i) => [colId(col), `${pcts[i].toFixed(1)}%`]))
}

const computeContentBasedPixelWidths = <T,>(
  columns: { key: ColumnKey<T>; id?: string; label: string }[],
  data: T[],
  maxPx: number,
): Record<string, number> => {
  if (columns.length === 0) return {}
  return Object.fromEntries(
    columns.map((col) => {
      let maxLen = col.label.length
      for (const row of data) {
        const rawVal = row[col.key]
        const len = estimateContentLength(
          Array.isArray(rawVal) ? (rawVal as CellValue[]) : (rawVal as CellValue),
        )
        if (len > maxLen) maxLen = len
      }
      if (data.length === 0) {
        maxLen = Math.max(maxLen, EMPTY_TABLE_ESTIMATE)
      }
      const px = Math.round(maxLen * AUTO_COL_CHAR_PX + AUTO_COL_PADDING_PX)
      const clamped = Math.max(AUTO_COL_MIN_PX, Math.min(maxPx, px))
      return [colId(col), clamped]
    }),
  )
}

const compareValues = (a: CellValue, b: CellValue, direction: 'asc' | 'desc'): number => {
  const emptyA = a == null || a === ''
  const emptyB = b == null || b === ''
  if (emptyA && emptyB) return 0
  if (emptyA) return direction === 'asc' ? -1 : 1
  if (emptyB) return direction === 'asc' ? 1 : -1
  let cmp: number
  if (typeof a === 'number' && typeof b === 'number') {
    cmp = a - b
  } else if (typeof a === 'boolean' && typeof b === 'boolean') {
    cmp = (a ? 1 : 0) - (b ? 1 : 0)
  } else {
    cmp = String(a).localeCompare(String(b), undefined, { numeric: true })
  }
  return direction === 'desc' ? -cmp : cmp
}

const GluuTable = <T,>(props: Readonly<GluuTableProps<T>>) => {
  const {
    columns,
    data,
    loading = false,
    expandable = false,
    renderExpandedRow,
    pagination,
    actions: actionsProp,
    getRowKey,
    emptyMessage,
    loadFailed = false,
    onRetry,
    stickyHeader = false,
    tableClassName,
    onPagingSizeSync,
    expandColumnWidth,
  } = props
  const actions = useMemo(() => sortRowActions(actionsProp), [actionsProp])

  const { t } = useTranslation()
  const { state } = useTheme()
  const themeColors = useMemo(() => getThemeColor(state.theme), [state.theme])
  const isDark = state.theme === THEME_DARK
  const [expandedRows, setExpandedRows] = useState<Set<string | number>>(new Set())
  const [resizedColumnWidths, setResizedColumnWidths] = useState<Record<string, number>>({})
  const [sortState, setSortState] = useState<{ column: string | null; direction: SortDirection }>({
    column: null,
    direction: null,
  })

  const sortedData = useMemo(() => {
    if (!sortState.column || !sortState.direction) return data
    const dir = sortState.direction
    const sortCol = columns.find((c) => colId(c) === sortState.column)
    if (!sortCol) return data
    const colKey = sortCol.key as ColumnKey<T>
    const indexed = data.map((item, idx) => ({ item, idx }))
    indexed.sort((a, b) => {
      const cmp = compareValues(a.item[colKey] as CellValue, b.item[colKey] as CellValue, dir)
      return cmp !== 0 ? cmp : a.idx - b.idx
    })
    return indexed.map(({ item }) => item)
  }, [data, sortState, columns])

  const isBelowResponsiveBreakpoint = useIsBelowResponsiveBreakpoint()
  const isMobileViewport = useMediaMatch(MOBILE_MEDIA_QUERY)
  const computedWidths = useMemo(() => computeContentBasedWidths(columns, data), [columns, data])
  const computedPixelWidths = useMemo(
    () =>
      computeContentBasedPixelWidths(
        columns,
        data,
        isMobileViewport ? MOBILE_AUTO_COL_MAX_PX : AUTO_COL_MAX_PX,
      ),
    [columns, data, isMobileViewport],
  )
  const effectiveWidths = useMemo(() => {
    const out: Record<string, string> = {}
    for (const [colIdx, col] of columns.entries()) {
      const id = colId(col)
      const parentWidth = fixedColumnWidth(col, colIdx) ?? parseColumnWidth(col)
      if (parentWidth != null) {
        out[id] = parentWidth
        continue
      }
      if (isMobileViewport) {
        const autoPx = computedPixelWidths[id]
        out[id] =
          autoPx != null ? `${autoPx}px` : (computedWidths[id] ?? `${100 / columns.length}%`)
      } else {
        out[id] = computedWidths[id] ?? `${100 / columns.length}%`
      }
    }
    return out
  }, [columns, computedWidths, computedPixelWidths, isMobileViewport])

  const columnCssWidths = useMemo(() => {
    const out: Record<string, string> = {}
    for (const [colIdx, col] of columns.entries()) {
      const id = colId(col)
      const resized = resizedColumnWidths[id]
      out[id] =
        resized != null ? `${resized}px` : `var(${columnWidthVar(colIdx)}, ${effectiveWidths[id]})`
    }
    return out
  }, [columns, resizedColumnWidths, effectiveWidths])

  const styleParams = useMemo(
    () => ({ isDark, themeColors, stickyHeader }),
    [isDark, themeColors, stickyHeader],
  )
  const { classes, cx } = useStyles(styleParams)
  const alignClass = (align: ColumnDef<T>['align']): string =>
    align === 'left'
      ? classes.alignLeft
      : align === 'right'
        ? classes.alignRight
        : classes.alignCenter
  const justifyClass = (align: ColumnDef<T>['align']): string =>
    align === 'left'
      ? classes.justifyLeft
      : align === 'right'
        ? classes.justifyRight
        : classes.justifyCenter

  const showLoadError = loadFailed && !!onRetry && sortedData.length === 0

  const tableRef = useRef<HTMLTableElement>(null)

  const columnPlanRef = useRef<{ inputs: ColumnWidthInput[]; reserved: number } | null>(null)
  const resizedWidthsRef = useRef(resizedColumnWidths)
  resizedWidthsRef.current = resizedColumnWidths

  const applyColumnWidths = useCallback(() => {
    const table = tableRef.current
    const plan = columnPlanRef.current
    const available = table?.parentElement?.clientWidth ?? 0
    if (!table || !plan || available <= 0) return
    const inputs = plan.inputs.map((input, colIdx) => {
      const col = columns[colIdx]
      const resized = col ? resizedWidthsRef.current[colId(col)] : undefined
      return resized != null ? { ...input, fixed: resized } : input
    })
    const { widths, tableMin } = planColumnWidths(inputs, available, plan.reserved)
    widths.forEach((width, colIdx) => {
      if (width == null) table.style.removeProperty(columnWidthVar(colIdx))
      else table.style.setProperty(columnWidthVar(colIdx), `${width}px`)
    })
    table.style.setProperty(TABLE_MIN_WIDTH_VAR, `${tableMin}px`)
  }, [columns])

  useLayoutEffect(() => {
    const table = tableRef.current
    if (!table) return
    let active = true
    const labels = Array.from(table.querySelectorAll<HTMLElement>('thead [data-header-label]'))
    const measure = () => {
      if (!active) return
      const headerMin = columns.map(() => 0)
      labels.forEach((label) => {
        const colIdx = Number(label.dataset.headerLabel)
        const col = columns[colIdx]
        if (!col) return
        const th = label.closest('th')
        const padding = th && label.parentElement ? paddingUpTo(label.parentElement, th) : 0
        const labelPx = Math.ceil(label.getBoundingClientRect().width + padding)
        headerMin[colIdx] = labelPx
        if (fixedWidthPx(col) == null) return
        const width = `${labelPx}px`
        if (table.style.getPropertyValue(headerMinWidthVar(colIdx)) !== width) {
          table.style.setProperty(headerMinWidthVar(colIdx), width)
        }
      })
      const previous = columnPlanRef.current?.inputs
      const keepsWidths = data.length === 0 && previous?.length === columns.length
      columnPlanRef.current = {
        inputs: keepsWidths
          ? withHeaderMin(previous, headerMin)
          : measureColumnInputs(table, columns, headerMin),
        reserved: measureReservedWidth(table),
      }
      applyColumnWidths()
    }
    measure()
    document.fonts?.ready.then(measure)
    const labelObserver = new ResizeObserver(measure)
    labels.forEach((label) => labelObserver.observe(label))
    const containerObserver = new ResizeObserver(() => {
      if (active) applyColumnWidths()
    })
    if (table.parentElement) containerObserver.observe(table.parentElement)
    return () => {
      active = false
      labelObserver.disconnect()
      containerObserver.disconnect()
    }
  }, [
    columns,
    data,
    showLoadError,
    actions.length,
    expandable,
    expandColumnWidth,
    applyColumnWidths,
  ])

  useLayoutEffect(() => {
    applyColumnWidths()
  }, [resizedColumnWidths, applyColumnWidths])
  const headerCellRefs = useRef<Map<string, HTMLTableCellElement>>(new Map())

  const setHeaderCellRef = useCallback((colKey: string, el: HTMLTableCellElement | null) => {
    if (el) {
      headerCellRefs.current.set(colKey, el)
    } else {
      headerCellRefs.current.delete(colKey)
    }
  }, [])

  const handleResizeStart = useCallback(
    (colKey: string, clientX: number, resizeHandle: HTMLElement) => {
      const th = headerCellRefs.current.get(colKey) ?? resizeHandle.closest('th')
      if (!th) return
      const colIndex = columns.findIndex((c) => colId(c) === colKey)
      const nextCol = colIndex >= 0 ? columns[colIndex + 1] : undefined
      const nextTh = nextCol ? headerCellRefs.current.get(colId(nextCol)) : undefined

      const startWidthI = th.getBoundingClientRect().width
      const startWidthNext = nextTh?.getBoundingClientRect().width ?? 0
      let totalDelta = 0
      let lastClientX = clientX

      const onMove = (ev: { clientX: number }) => {
        totalDelta += ev.clientX - lastClientX
        lastClientX = ev.clientX

        if (nextCol) {
          const minPx = MIN_COL_WIDTH
          let newWidthI = startWidthI + totalDelta
          let newWidthNext = startWidthNext - totalDelta
          if (newWidthI < minPx) {
            newWidthI = minPx
            newWidthNext = startWidthI + startWidthNext - minPx
          } else if (newWidthNext < minPx) {
            newWidthNext = minPx
            newWidthI = startWidthI + startWidthNext - minPx
          }
          setResizedColumnWidths((prev) => ({
            ...prev,
            [colKey]: Math.round(newWidthI),
            [colId(nextCol)]: Math.round(newWidthNext),
          }))
        } else {
          const newWidthI = Math.max(MIN_COL_WIDTH, startWidthI + totalDelta)
          setResizedColumnWidths((prev) => ({ ...prev, [colKey]: Math.round(newWidthI) }))
        }
      }

      const onUp = () => {
        document.body.style.cursor = ''
        document.body.style.userSelect = ''
        window.removeEventListener('mousemove', onMoveMouse)
        window.removeEventListener('mouseup', onUpMouse)
        window.removeEventListener('touchmove', onMoveTouch)
        window.removeEventListener('touchend', onUpTouch)
      }
      const onMoveMouse = (ev: MouseEvent) => onMove(ev)
      const onUpMouse = () => onUp()
      const onMoveTouch = (ev: TouchEvent) => {
        ev.preventDefault()
        if (ev.touches.length > 0) onMove(ev.touches[0])
      }
      const onUpTouch = () => onUp()
      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'
      window.addEventListener('mousemove', onMoveMouse)
      window.addEventListener('mouseup', onUpMouse)
      window.addEventListener('touchmove', onMoveTouch as EventListener, { passive: false })
      window.addEventListener('touchend', onUpTouch)
    },
    [columns],
  )

  useEffect(() => {
    setExpandedRows(new Set())
  }, [data])

  const rowsPerPageRef = useRef(pagination?.rowsPerPage ?? 0)
  rowsPerPageRef.current = pagination?.rowsPerPage ?? 0
  useEffect(() => {
    if (!pagination || !onPagingSizeSync) return
    const notifyIfChanged = (newSize: number) => {
      if (newSize !== rowsPerPageRef.current) onPagingSizeSync(newSize)
    }
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<number>).detail
      const newSize = detail != null && Number.isInteger(detail) ? detail : getDefaultPagingSize()
      notifyIfChanged(newSize)
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        notifyIfChanged(getDefaultPagingSize())
      }
    }
    window.addEventListener(PAGING_SIZE_CHANGED_EVENT, handler)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.removeEventListener(PAGING_SIZE_CHANGED_EVENT, handler)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [pagination, onPagingSizeSync])

  const totalCols = (expandable ? 1 : 0) + columns.length + (actions.length ? 1 : 0)
  const defaultEmptyMessage = useMemo(() => t(T_KEYS.MESSAGES_NO_DATA), [t])

  const naturalMinWidth = useMemo(() => {
    if (columns.length === 0) return undefined
    let sum = 0
    for (const col of columns) {
      if (typeof col.width === 'number') {
        sum += col.width
      } else if (isMobileViewport) {
        sum += computedPixelWidths[colId(col)] ?? AUTO_COL_MIN_PX
      } else {
        sum += AUTO_COL_MIN_PX
      }
    }
    if (expandable) {
      sum += typeof expandColumnWidth === 'number' ? expandColumnWidth : 72
    }
    if (actions.length) {
      sum += actionsColumnWidth(actions.length)
    }
    if (!isBelowResponsiveBreakpoint) return sum
    return Math.max(sum, isMobileViewport ? MOBILE_TABLE_MIN_WIDTH : TABLE_MIN_WIDTH)
  }, [
    columns,
    expandable,
    expandColumnWidth,
    actions,
    computedPixelWidths,
    isBelowResponsiveBreakpoint,
    isMobileViewport,
  ])

  const toggleRow = useCallback((key: string | number) => {
    setExpandedRows((prev) => {
      const next = new Set(prev)
      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
      }
      return next
    })
  }, [])

  const resolveRowKey = useCallback(
    (item: T, index: number): string | number => {
      if (getRowKey) return getRowKey(item, index)
      const row = item as { id?: string | number }
      return row.id ?? index
    },
    [getRowKey],
  )

  const handleSort = useCallback((columnKey: string) => {
    setSortState((prev) => {
      const isSameColumn = prev.column === columnKey
      const nextDirection: SortDirection = isSameColumn && prev.direction === 'asc' ? 'desc' : 'asc'
      return { column: columnKey, direction: nextDirection }
    })
  }, [])

  const resetSort = useCallback(() => setSortState({ column: null, direction: null }), [])

  const renderActionCell = useCallback(
    (row: T) => {
      if (!actions.length) return null
      return (
        <div className={classes.actionsCell}>
          {actions.map((action, idx) => {
            if (action.show && !action.show(row)) return null
            const actionLabel = action.ariaLabel ?? action.tooltip ?? t(T_KEYS.FIELDS_ACTIONS)
            const isDisabled = action.disabled?.(row) ?? false
            return (
              <button
                key={action.id ?? idx}
                type="button"
                className={cx(classes.actionButton, isDisabled && classes.actionButtonDisabled)}
                style={action.color && !isDisabled ? { color: action.color } : undefined}
                title={action.tooltip}
                aria-label={actionLabel}
                disabled={isDisabled}
                onClick={() => action.onClick(row)}
              >
                {typeof action.icon === 'string' ? (
                  <i className={`${action.icon} ${classes.actionIcon}`} />
                ) : (
                  action.icon
                )}
              </button>
            )
          })}
        </div>
      )
    },
    [actions, classes, t],
  )

  const isFirstPage = pagination ? pagination.page === 0 : false
  const isLastPage = pagination
    ? !pagination.hasMore && (pagination.page + 1) * pagination.rowsPerPage >= pagination.totalItems
    : false

  const loadingOverlay = loading && (
    <div className={classes.loadingOverlay}>
      <GluuSpinner size={32} aria-label={t(T_KEYS.MESSAGES_LOADING)} />
    </div>
  )

  if (showLoadError && onRetry) {
    return (
      <div className={classes.root}>
        {loadingOverlay}
        <GluuLoadError message={t(T_KEYS.MESSAGES_LOAD_FAILED)} onRetry={onRetry} />
      </div>
    )
  }

  return (
    <div className={classes.root}>
      {loadingOverlay}

      <div className={classes.borderWrapper}>
        <div className={classes.wrapper} data-gluu-table>
          <table
            ref={tableRef}
            className={[classes.table, tableClassName].filter(Boolean).join(' ')}
            style={
              naturalMinWidth != null
                ? { minWidth: `var(${TABLE_MIN_WIDTH_VAR}, ${naturalMinWidth}px)` }
                : undefined
            }
          >
            <colgroup>
              {expandable && <col style={{ width: expandColumnWidth ?? 72 }} />}
              {columns.map((col, colIdx) => {
                const w = columnCssWidths[colId(col)]
                const minW = parseMinWidth(col)
                const maxW = parseMaxWidth(col)
                return (
                  <col
                    key={`${colId(col)}-${colIdx}`}
                    style={{
                      width: w,
                      ...(minW != null && { minWidth: minW }),
                      ...(maxW != null && { maxWidth: maxW }),
                    }}
                  />
                )
              })}
              {actions.length > 0 && <col style={{ width: actionsColumnWidth(actions.length) }} />}
            </colgroup>
            <thead>
              <tr>
                {expandable && (
                  <th
                    data-fixed-col
                    className={`${classes.headerCell} ${classes.headerCellExpand}`}
                    style={
                      expandColumnWidth != null
                        ? {
                            width: expandColumnWidth,
                            minWidth: expandColumnWidth,
                            maxWidth: expandColumnWidth,
                          }
                        : undefined
                    }
                  />
                )}
                {columns.map((col, colIdx) => {
                  const isSortable = col.sortable !== false
                  const id = colId(col)
                  const isActive = sortState.column === id
                  const hasResizeHandle = colIdx < columns.length - 1 || actions.length > 0
                  return (
                    <th
                      ref={(el) => setHeaderCellRef(id, el)}
                      key={`${id}-${colIdx}`}
                      data-col-index={colIdx}
                      className={cx(
                        classes.headerCell,
                        alignClass(col.align),
                        isSortable && classes.headerCellSortable,
                        hasResizeHandle &&
                          (isSortable
                            ? classes.headerCellSortableResizable
                            : classes.headerCellResizable),
                      )}
                      style={{
                        width: columnCssWidths[id],
                        ...(parseMinWidth(col) != null && { minWidth: parseMinWidth(col) }),
                        ...(parseMaxWidth(col) != null && { maxWidth: parseMaxWidth(col) }),
                      }}
                      aria-sort={
                        isActive
                          ? sortState.direction === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : undefined
                      }
                    >
                      {isSortable ? (
                        <button
                          type="button"
                          className={cx(classes.sortableHeader, justifyClass(col.align))}
                          onClick={() => handleSort(id)}
                        >
                          <span data-header-label={colIdx}>{col.label}</span>
                          <span
                            className={classes.sortIconWrap}
                            data-sort-icon
                            style={{
                              transform:
                                isActive && sortState.direction === 'asc'
                                  ? 'rotate(180deg)'
                                  : 'rotate(0deg)',
                            }}
                          >
                            <ChevronIcon width={ICON_SIZE.SM} height={ICON_SIZE.SM} />
                          </span>
                        </button>
                      ) : (
                        <GluuText variant="span" disableThemeColor data-header-label={colIdx}>
                          {col.label}
                        </GluuText>
                      )}
                      {isSortable && (
                        <button
                          type="button"
                          className={classes.sortResetButton}
                          data-sort-reset
                          onClick={resetSort}
                          disabled={!isActive}
                          aria-label={t(T_KEYS.TOOLTIPS_RESET_SORT)}
                          title={t(T_KEYS.TOOLTIPS_RESET_SORT)}
                        >
                          <RestartAltIcon className={classes.sortResetIcon} />
                        </button>
                      )}
                      {hasResizeHandle && (
                        <div
                          role="separator"
                          aria-orientation="vertical"
                          aria-label="Resize column"
                          className={classes.resizeHandle}
                          onMouseDown={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            handleResizeStart(id, e.clientX, e.currentTarget)
                          }}
                          onTouchStart={(e) => {
                            e.preventDefault()
                            if (e.touches.length > 0) {
                              handleResizeStart(id, e.touches[0].clientX, e.currentTarget)
                            }
                          }}
                        />
                      )}
                    </th>
                  )
                })}
                {actions.length > 0 && (
                  <th
                    data-fixed-col
                    className={`${classes.headerCell} ${classes.headerCellActions}`}
                    style={{ width: actionsColumnWidth(actions.length) }}
                  >
                    <GluuText variant="span" disableThemeColor>
                      {t(T_KEYS.FIELDS_ACTIONS)}
                    </GluuText>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {sortedData.length === 0 ? (
                <tr>
                  <td colSpan={totalCols} className={classes.emptyRow}>
                    <GluuText variant="span" disableThemeColor>
                      {emptyMessage ?? defaultEmptyMessage}
                    </GluuText>
                  </td>
                </tr>
              ) : (
                sortedData.map((row, rowIdx) => {
                  const rowKey = resolveRowKey(row, rowIdx)
                  const isExpanded = expandedRows.has(rowKey)
                  return (
                    <React.Fragment key={rowKey}>
                      <tr className={classes.row}>
                        {expandable && (
                          <td
                            className={`${classes.cell} ${classes.cellExpand}`}
                            style={
                              expandColumnWidth != null
                                ? {
                                    width: expandColumnWidth,
                                    minWidth: expandColumnWidth,
                                    maxWidth: expandColumnWidth,
                                  }
                                : undefined
                            }
                          >
                            <div className={classes.cellExpandInner}>
                              <button
                                type="button"
                                className={classes.expandButton}
                                data-expand-button
                                aria-expanded={isExpanded}
                                aria-label={t(
                                  isExpanded ? T_KEYS.MESSAGES_COLLAPSE : T_KEYS.MESSAGES_EXPAND,
                                  { defaultValue: isExpanded ? 'Collapse row' : 'Expand row' },
                                )}
                                title={
                                  isExpanded
                                    ? t(T_KEYS.MESSAGES_COLLAPSE, { defaultValue: 'Collapse' })
                                    : t(T_KEYS.MESSAGES_EXPAND, { defaultValue: 'Expand' })
                                }
                                onClick={() => toggleRow(rowKey)}
                                style={{ color: themeColors.fontColor }}
                              >
                                <ExpandMoreIcon
                                  className={`${classes.expandIcon} ${isExpanded ? classes.expandIconOpen : ''}`}
                                  sx={{ fontSize: ICON_SIZE.MD, color: 'inherit' }}
                                />
                              </button>
                            </div>
                          </td>
                        )}
                        {columns.map((col, colIdx) => {
                          const key = col.key as ColumnKey<T>
                          const value = (row as T)[key]
                          const id = colId(col)
                          const isFirstLineColumn = expandable && colIdx <= 1
                          return (
                            <td
                              key={`${id}-${colIdx}`}
                              className={cx(
                                classes.cell,
                                alignClass(col.align),
                                isFirstLineColumn && classes.cellFirst,
                              )}
                              style={{
                                width: columnCssWidths[id],
                                ...(parseMinWidth(col) != null && { minWidth: parseMinWidth(col) }),
                                ...(parseMaxWidth(col) != null && { maxWidth: parseMaxWidth(col) }),
                              }}
                            >
                              <div data-cell-content={colIdx}>
                                {col.render ? (
                                  col.render(value, row, rowIdx, {
                                    isExpanded,
                                    rowKey,
                                  })
                                ) : (
                                  <GluuText variant="span" disableThemeColor>
                                    {value === null || value === undefined || value === ''
                                      ? EMPTY_CELL_PLACEHOLDER
                                      : String(value)}
                                  </GluuText>
                                )}
                              </div>
                            </td>
                          )
                        })}
                        {actions.length > 0 && (
                          <td className={cx(classes.cell, classes.cellCentered)}>
                            {renderActionCell(row)}
                          </td>
                        )}
                      </tr>
                      {expandable && isExpanded && renderExpandedRow != null && (
                        <tr>
                          <td colSpan={totalCols} className={classes.expandedPanel}>
                            {renderExpandedRow(row)}
                          </td>
                        </tr>
                      )}
                      <tr className={classes.dividerRow} aria-hidden="true">
                        <td colSpan={totalCols} className={classes.dividerCell} data-divider-cell />
                      </tr>
                    </React.Fragment>
                  )
                })
              )}
            </tbody>
          </table>

          {pagination && (
            <div className={classes.paginationBar}>
              <GluuText variant="span" disableThemeColor>
                {t(T_KEYS.FIELDS_ROWS_PER_PAGE)}:
              </GluuText>
              <div className={classes.paginationSelectWrap}>
                <select
                  className={classes.paginationSelect}
                  aria-label={t(T_KEYS.FIELDS_ROWS_PER_PAGE)}
                  value={pagination.rowsPerPage}
                  onChange={(e) => pagination.onRowsPerPageChange(Number(e.target.value))}
                >
                  {(pagination.rowsPerPageOptions ?? getRowsPerPageOptions()).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                <span
                  className={classes.paginationSelectIcon}
                  style={{
                    color: themeColors.formFooter?.back?.backgroundColor ?? themeColors.fontColor,
                  }}
                >
                  <ChevronIcon width={18} height={18} />
                </span>
              </div>

              <GluuText variant="span" disableThemeColor>
                {pagination.totalItems === 0
                  ? `0-0 ${t(T_KEYS.FIELDS_OF)} 0`
                  : `${pagination.page * pagination.rowsPerPage + 1}-${Math.min((pagination.page + 1) * pagination.rowsPerPage, pagination.totalItems)} ${t(T_KEYS.FIELDS_OF)} ${pagination.totalItems}${pagination.hasMore ? '+' : ''}`}
              </GluuText>

              <div className={classes.paginationNav}>
                <GluuButton
                  type="button"
                  className={`${classes.paginationButton} ${isFirstPage ? classes.paginationButtonDisabled : ''}`}
                  disabled={isFirstPage}
                  onClick={() => pagination.onPageChange(pagination.page - 1)}
                  title={t(T_KEYS.MESSAGES_PREVIOUS_PAGE)}
                  backgroundColor="transparent"
                  borderColor="transparent"
                  textColor={
                    isFirstPage
                      ? themeColors.textMuted
                      : (themeColors.formFooter?.back?.backgroundColor ?? themeColors.fontColor)
                  }
                  minHeight={40}
                >
                  <ChevronIcon width={20} height={20} direction="left" />
                </GluuButton>
                <GluuButton
                  type="button"
                  className={`${classes.paginationButton} ${isLastPage ? classes.paginationButtonDisabled : ''}`}
                  disabled={isLastPage}
                  onClick={() => pagination.onPageChange(pagination.page + 1)}
                  title={t(T_KEYS.MESSAGES_NEXT_PAGE)}
                  backgroundColor="transparent"
                  borderColor="transparent"
                  textColor={
                    isLastPage
                      ? themeColors.textMuted
                      : (themeColors.formFooter?.back?.backgroundColor ?? themeColors.fontColor)
                  }
                  minHeight={40}
                >
                  <ChevronIcon width={20} height={20} direction="right" />
                </GluuButton>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default React.memo(GluuTable) as typeof GluuTable
