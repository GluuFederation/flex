import type { JsonValue } from 'Routes/Apps/Gluu/types/common'

export type TooltipPayloadItem = {
  dataKey?:
    | string
    | number
    | ((obj: Record<string, string | number | boolean | null>) => string | number | boolean | null)
  value?: number | string | readonly (string | number)[]
  payload?: Record<string, string | number | boolean | null>
  color?: string
  name?: string | number
}

export type AxisStartTickProps = {
  y?: number
  payload?: { value: string | number }
  tickFormatter?: (value: never, index: number) => string
  index?: number
  fill?: string
  fontSize?: number
  fontFamily?: string
  inset?: number
}

export type TooltipDesignProps = {
  payload?: ReadonlyArray<TooltipPayloadItem>
  active?: boolean
  backgroundColor?: string
  textColor?: string
  isDark?: boolean
  formatter?: (value: JsonValue) => string
  title?: string
}
