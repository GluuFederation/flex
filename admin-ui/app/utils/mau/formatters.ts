import { shortMonths } from '@/utils/dayjsUtils'

export const formatMonth = (yyyymm: number, language: string): string => {
  const str = yyyymm.toString()
  if (str.length !== 6) return str
  const year = str.substring(0, 4)
  const monthNumber = Number.parseInt(str.substring(4, 6), 10)
  if (Number.isNaN(monthNumber) || monthNumber < 1 || monthNumber > 12) {
    return str
  }
  const monthName = shortMonths(language)[monthNumber - 1]
  return `${monthName} ${year}`
}

export const formatNumber = (num: number): string => {
  if (num >= 1000000) {
    return `${(num / 1000000).toFixed(1)}M`
  }
  if (num >= 1000) {
    return `${(num / 1000).toFixed(1)}K`
  }
  return num.toLocaleString()
}

export const calculatePercentChange = (current: number, previous: number): number => {
  if (previous === 0) {
    return current > 0 ? 100 : 0
  }
  return ((current - previous) / previous) * 100
}
