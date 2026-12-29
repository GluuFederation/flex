import { useCallback, useMemo, useState } from 'react'
import { useFormik } from 'formik'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { usePaginationState } from '@/utils/pagingUtils'
import type { LockDateRange, LockSearchOptions } from '../types'

export const useLockSearch = <TValues extends LockDateRange, TParams extends object>({
  getDefaults,
  getSchema,
  toParams,
  getQueryKey,
}: LockSearchOptions<TValues, TParams>) => {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const paging = usePaginationState()
  const { setPageNumber } = paging
  const [initialValues] = useState(getDefaults)
  const [params, setParams] = useState(() => toParams(initialValues))
  const validationSchema = useMemo(() => getSchema(t), [getSchema, t])

  const search = useCallback(
    (values: TValues) => {
      const next = toParams(values)
      setPageNumber(0)
      setParams(next)
      void queryClient.invalidateQueries({ queryKey: getQueryKey(next), exact: true })
    },
    [toParams, setPageNumber, queryClient, getQueryKey],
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

  return { form, params, refresh, paging }
}
