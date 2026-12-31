import { useCallback, useMemo, useState } from 'react'
import { useFormik } from 'formik'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { usePaginationState } from '@/utils/pagingUtils'
import type { LockSearchOptions, LockSearchValues } from '../types'

export const useLockSearch = <TValues extends LockSearchValues, TParams extends object>({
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
      setParams(next)
      void queryClient.invalidateQueries({ queryKey: getQueryKey(next), exact: true })
    },
    [toParams, queryClient, getQueryKey],
  )

  const form = useFormik<TValues>({
    initialValues,
    validationSchema,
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

  return { form, params, refresh, paging }
}
