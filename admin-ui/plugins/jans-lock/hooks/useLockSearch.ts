import { useCallback, useMemo, useState } from 'react'
import { useFormik } from 'formik'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { useAppNavigation } from '@/helpers/navigation'
import { usePaginationState } from '@/utils/pagingUtils'
import type { LockDateRange, LockSearchOptions } from '../types'

export const useLockSearch = <TValues extends LockDateRange, TParams extends object>({
  getDefaults,
  getSchema,
  toParams,
  getQueryKey,
  getRoute,
  exact = true,
}: LockSearchOptions<TValues, TParams>) => {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { navigateToRoute } = useAppNavigation()
  const paging = usePaginationState()
  const { setPageNumber } = paging
  const [initialValues] = useState(getDefaults)
  const [initialParams] = useState(() => toParams(initialValues))
  const [params, setParams] = useState(initialParams)
  const validationSchema = useMemo(() => getSchema(t), [getSchema, t])

  const search = useCallback(
    (values: TValues) => {
      const route = getRoute?.(values)
      if (route) {
        navigateToRoute(route)
        return
      }
      const next = toParams(values)
      setPageNumber(0)
      setParams(next)
      void queryClient.invalidateQueries({ queryKey: getQueryKey(next), exact })
    },
    [getRoute, navigateToRoute, toParams, setPageNumber, queryClient, getQueryKey, exact],
  )

  const form = useFormik<TValues>({
    initialValues,
    validationSchema,
    onSubmit: (values, { resetForm }) => {
      resetForm({ values })
      search(values)
    },
  })
  const { resetForm } = form

  const refresh = useCallback(() => {
    const values = getDefaults()
    resetForm({ values })
    search(values)
  }, [getDefaults, resetForm, search])

  return { form, params, searched: params !== initialParams, refresh, paging }
}
