import { useMemo } from 'react'
import useMediaQuery from '@mui/material/useMediaQuery'
import { MEDIA_QUERY_OPTIONS, MOBILE_MEDIA_QUERY } from '@/constants'
import { timeChartLayout } from '../utils'
import type { MetricChartRow, TimeChartLayout } from '../types'

const useTimeChartLayout = (rows: readonly MetricChartRow[], topCount: number): TimeChartLayout => {
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY, MEDIA_QUERY_OPTIONS)

  return useMemo(() => timeChartLayout(rows, isMobile, topCount), [rows, isMobile, topCount])
}

export { useTimeChartLayout }
