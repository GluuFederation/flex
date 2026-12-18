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
}

export type GluuSummaryTitleProps = {
  text: string
  tooltip?: string
}
