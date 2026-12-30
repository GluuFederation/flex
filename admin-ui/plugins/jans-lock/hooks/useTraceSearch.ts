import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { LockDateRange, LockSearchOptions } from '../types'
import { useLockSearch } from './useLockSearch'
import { useTracePaging } from './useTracePaging'

export const useTraceSearch = <TValues extends LockDateRange, TParams extends object>(
  options: LockSearchOptions<TValues, TParams>,
) => {
  const { getQueryKey } = options
  const queryClient = useQueryClient()
  const { form, params, searched, paging } = useLockSearch({ ...options, exact: false })
  const { onPagingSizeSync, setPageNumber } = paging
  const tracePaging = useTracePaging(paging)

  const refresh = useCallback(() => {
    setPageNumber(0)
    void queryClient.invalidateQueries({ queryKey: getQueryKey(params) })
  }, [setPageNumber, queryClient, getQueryKey, params])

  return { form, params, searched, refresh, onPagingSizeSync, ...tracePaging }
}
