import { useMemo } from 'react'
import { getRowsPerPageOptions } from '@/utils/pagingUtils'
import type { usePaginationState } from '@/utils/pagingUtils'

type PagingState = Omit<ReturnType<typeof usePaginationState>, 'onPagingSizeSync'>

export const usePagedRows = <T>(
  rows: T[],
  { limit, setLimit, pageNumber, setPageNumber }: PagingState,
) => {
  const lastPage = Math.max(0, Math.ceil(rows.length / limit) - 1)
  const page = Math.min(pageNumber, lastPage)

  const pageRows = useMemo(() => rows.slice(page * limit, (page + 1) * limit), [rows, page, limit])

  const pagination = useMemo(
    () => ({
      page,
      rowsPerPage: limit,
      totalItems: rows.length,
      rowsPerPageOptions: getRowsPerPageOptions(),
      onPageChange: setPageNumber,
      onRowsPerPageChange: (rowsPerPage: number) => {
        setLimit(rowsPerPage)
        setPageNumber(0)
      },
    }),
    [page, limit, rows.length, setLimit, setPageNumber],
  )

  return { pageRows, pagination }
}
