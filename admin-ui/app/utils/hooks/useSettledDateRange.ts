import { useEffect, useState } from 'react'
import type { Dayjs } from 'dayjs'
import { isAfterDate, isCompleteDate } from '@/utils/dayjsUtils'

const SETTLE_DELAY_MS = 400

export const useSettledDateRange = <T extends { startDate: Dayjs; endDate: Dayjs }>(
  range: T,
): T => {
  const [settledRange, setSettledRange] = useState(range)

  useEffect(() => {
    const { startDate, endDate } = range
    const isUsable =
      isCompleteDate(startDate) &&
      isCompleteDate(endDate) &&
      !isAfterDate(startDate, endDate, 'day')
    if (!isUsable) return undefined

    const timer = setTimeout(() => setSettledRange(range), SETTLE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [range])

  return settledRange
}
