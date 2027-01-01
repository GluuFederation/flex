import { useCallback, useState } from 'react'
import type { PaginationConfig } from '@/components/GluuTable'
import { getRowsPerPageOptions } from '@/utils/pagingUtils'
import type { PagingState } from '../types'

export const useTracePaging = ({ limit, setLimit, pageNumber, setPageNumber }: PagingState) => {
  const [cursors, setCursors] = useState<string[]>([])

  const getPagination = useCallback(
    (rowCount: number, hasMore: boolean, nextCursor = ''): PaginationConfig => ({
      page: pageNumber,
      rowsPerPage: limit,
      totalItems: pageNumber * limit + rowCount,
      hasMore,
      rowsPerPageOptions: getRowsPerPageOptions(),
      onPageChange: (page) => {
        if (page > pageNumber) setCursors([...cursors.slice(0, pageNumber), nextCursor])
        setPageNumber(page)
      },
      onRowsPerPageChange: (rowsPerPage) => {
        setLimit(rowsPerPage)
        setPageNumber(0)
      },
    }),
    [cursors, limit, pageNumber, setLimit, setPageNumber],
  )

  return {
    limit,
    offsetPage: { start: pageNumber * limit, count: limit + 1 },
    cursorPage: {
      count: limit,
      ...(pageNumber > 0 && { cursor: cursors[pageNumber - 1] }),
    },
    getPagination,
  }
}
