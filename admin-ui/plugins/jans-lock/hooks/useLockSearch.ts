import { useCallback, useState } from 'react'
import { useFormik } from 'formik'
import { useQueryClient } from '@tanstack/react-query'
import { useAppNavigation } from '@/helpers/navigation'
import { usePaginationState } from '@/utils/pagingUtils'
import type { LockSearchOptions, LockSearchValues } from '../types'

export const useLockSearch = <TValues extends LockSearchValues, TParams extends object>({
  getDefaults,
  schema,
  toParams,
  getQueryKey,
  getRoute,
  exact = true,
}: LockSearchOptions<TValues, TParams>) => {
  const queryClient = useQueryClient()
  const { navigateToRoute } = useAppNavigation()
  const paging = usePaginationState()
  const { setPageNumber } = paging
  const [initialValues] = useState(getDefaults)
  const [initialParams] = useState(() => toParams(initialValues))
  const [params, setParams] = useState(initialParams)

  const search = useCallback(
    (values: TValues) => {
      const route = getRoute?.(values)
      if (route) {
        navigateToRoute(route)
        return
      }
      const next = toParams(values)
      setParams(next)
      void queryClient.invalidateQueries({ queryKey: getQueryKey(next), exact })
    },
    [getRoute, navigateToRoute, toParams, queryClient, getQueryKey, exact],
  )

  const form = useFormik<TValues>({
    initialValues,
    validationSchema: schema,
    onSubmit: (values) => {
      const { pattern, startDate, endDate } = appliedValues
      const onlyFilters =
        values.pattern !== pattern &&
        values.startDate?.valueOf() === startDate?.valueOf() &&
        values.endDate?.valueOf() === endDate?.valueOf()
      resetForm({ values })
      setPageNumber(0)
      if (!onlyFilters) search(values)
    },
  })
  const { resetForm, initialValues: appliedValues } = form

  const refresh = useCallback(() => {
    const values = getDefaults()
    resetForm({ values })
    setPageNumber(0)
    search(values)
  }, [getDefaults, resetForm, setPageNumber, search])

  return { form, params, searched: params !== initialParams, refresh, paging }
}
