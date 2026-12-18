import type { ReactNode } from 'react'
import type { Dayjs } from 'dayjs'

export type DateRangePreset = {
  labelKey: string
  value: number
}

export type GluuDateRangeSelectorProps = {
  headingKey: string
  presets: readonly DateRangePreset[]
  startDate: Dayjs
  endDate: Dayjs
  maxDate?: Dayjs
  selectedPreset: number | null
  selectedPresetLabel?: string
  onStartDateChange: (date: Dayjs | null) => void
  onEndDateChange: (date: Dayjs | null) => void
  onPresetSelect: (value: number) => void
  onApply: () => void
  isLoading?: boolean
  presetMenu?: ReactNode
  presetMenuAnchor?: number | null
  presetMenuId?: string
}
