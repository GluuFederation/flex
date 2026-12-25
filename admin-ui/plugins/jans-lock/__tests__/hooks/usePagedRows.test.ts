import { act, renderHook } from '@testing-library/react'
import { usePaginationState } from '@/utils/pagingUtils'
import { usePagedRows } from 'Plugins/jans-lock/hooks/usePagedRows'

const numbers = (count: number) => Array.from({ length: count }, (_, index) => index + 1)

const renderPaging = (count: number) =>
  renderHook(({ rows }) => usePagedRows(rows, usePaginationState()), {
    initialProps: { rows: numbers(count) },
  })

describe('usePagedRows', () => {
  it('returns the rows of the current page and the total', () => {
    const { result } = renderPaging(23)
    expect(result.current.pageRows).toEqual(numbers(10))
    expect(result.current.pagination).toMatchObject({ page: 0, rowsPerPage: 10, totalItems: 23 })

    act(() => result.current.pagination.onPageChange(2))
    expect(result.current.pageRows).toEqual([21, 22, 23])
  })

  it('starts at the first page again when the page size changes', () => {
    const { result } = renderPaging(23)
    act(() => result.current.pagination.onPageChange(2))
    act(() => result.current.pagination.onRowsPerPageChange(5))
    expect(result.current.pageRows).toEqual(numbers(5))
    expect(result.current.pagination).toMatchObject({ page: 0, rowsPerPage: 5 })
  })

  it('falls back to the last page when rows disappear', () => {
    const { result, rerender } = renderPaging(21)
    act(() => result.current.pagination.onPageChange(2))
    rerender({ rows: numbers(20) })
    expect(result.current.pageRows).toEqual(numbers(20).slice(10))
    expect(result.current.pagination.page).toBe(1)
  })

  it('returns an empty first page when there are no rows', () => {
    const { result } = renderPaging(0)
    expect(result.current.pageRows).toEqual([])
    expect(result.current.pagination).toMatchObject({ page: 0, totalItems: 0 })
  })
})
