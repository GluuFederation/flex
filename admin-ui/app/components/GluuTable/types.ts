import type { ReactNode } from 'react'
import type { ROW_ACTION_KIND } from './rowActions'

export type SortDirection = 'asc' | 'desc' | null

export type CellValue = string | number | boolean | null | undefined

export type ColumnKey<T> = Extract<keyof T, string>

type ExpandContext = {
  isExpanded: boolean
  rowKey: string | number
}

export type ColumnDef<T, K extends ColumnKey<T> = ColumnKey<T>> = {
  key: K
  id?: string
  label: string
  width?: string | number
  minWidth?: string | number
  maxWidth?: string | number
  sortable?: boolean
  align?: 'left' | 'center' | 'right'
  render?: (value: T[K], row: T, rowIndex: number, context?: ExpandContext) => ReactNode
}

export type RowActionKind = (typeof ROW_ACTION_KIND)[keyof typeof ROW_ACTION_KIND]

export type ActionDef<T> = {
  kind: RowActionKind
  icon: ReactNode | string
  tooltip?: string
  ariaLabel?: string
  id?: string | number
  onClick: (row: T) => void
  show?: (row: T) => boolean
  disabled?: (row: T) => boolean
  color?: string
}

export type PaginationConfig = {
  page: number
  rowsPerPage: number
  totalItems: number
  hasMore?: boolean
  rowsPerPageOptions?: number[]
  onPageChange: (page: number) => void
  onRowsPerPageChange: (rowsPerPage: number) => void
}

type OnPagingSizeSync = (newSize: number) => void

export type GluuTableProps<T> = {
  columns: ColumnDef<T>[]
  data: T[]
  loading?: boolean
  expandable?: boolean
  renderExpandedRow?: (item: T) => ReactNode
  pagination?: PaginationConfig
  actions?: ActionDef<T>[]
  getRowKey?: (item: T, index: number) => string | number
  emptyMessage?: string
  loadFailed?: boolean
  onRetry?: () => void
  stickyHeader?: boolean
  /** Optional class applied to the <table> for parent overrides (e.g. Audit) */
  tableClassName?: string
  /** Optional: override expand column width. Pass number (px) or string (e.g. "10%"). When provided, expand column uses this size. */
  expandColumnWidth?: number | string
  /** When provided with pagination, GluuTable listens for paging-size changes (Settings / visibility) and calls this so the parent can sync and refetch. */
  onPagingSizeSync?: OnPagingSizeSync
}

export type ColumnWidthInput = {
  fixed: number | null
  pref: number
  min: number
  need: number
}

export type ColumnWidthPlan = {
  widths: (number | null)[]
  tableMin: number
}
