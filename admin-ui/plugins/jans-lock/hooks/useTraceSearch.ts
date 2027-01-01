import { useCallback } from 'react'
import type { LockDateRange, LockSearchOptions } from '../types'
import { useLockSearch } from './useLockSearch'
import { useTracePaging } from './useTracePaging'

export const useTraceSearch = <TValues extends LockDateRange, TParams extends object>(
  options: LockSearchOptions<TValues, TParams>,
) => {
  const { form, params, searched, invalidate, paging } = useLockSearch({
    ...options,
    pagedByServer: true,
  })
  const { onPagingSizeSync, setPageNumber } = paging
  const tracePaging = useTracePaging(paging)

  const refresh = useCallback(() => {
    setPageNumber(0)
    invalidate(params)
  }, [setPageNumber, invalidate, params])

  return { form, params, searched, refresh, onPagingSizeSync, ...tracePaging }
}
