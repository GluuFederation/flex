import type { ReactNode } from 'react'

type GluuSummaryCardClasses = {
  summary: string
  summaryText: string
  summaryValue: string
}

export type GluuSummaryCardProps = {
  text: string
  value: number | string | null
  valueColor?: string
  tooltip?: string
  classes: GluuSummaryCardClasses
  children?: ReactNode
}
