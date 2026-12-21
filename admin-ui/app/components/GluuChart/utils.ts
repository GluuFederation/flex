import type { JsonValue } from 'Routes/Apps/Gluu/types/common'
import { FLAT_LABEL_SPACE, TILTED_LABEL } from './constants'
import type { AxisLabelLayout, CountAxis, LabelAxis } from './types'

const CHART_TICK_COUNT = 6

const widestLabelWidth = (labels: readonly string[], layout: AxisLabelLayout): number => {
  const context =
    typeof OffscreenCanvas === 'undefined' ? null : new OffscreenCanvas(1, 1).getContext('2d')
  if (!context) {
    const longest = Math.max(0, ...labels.map((label) => label.length))
    return longest * TILTED_LABEL.CHAR_WIDTH * layout.fontSize
  }
  const fontFamily = layout.fontFamily ?? getComputedStyle(document.body).fontFamily
  context.font = `${layout.fontSize}px ${fontFamily}`
  return Math.max(0, ...labels.map((label) => context.measureText(label).width))
}

const tiltedLabelSpan = (labels: readonly string[], layout: AxisLabelLayout): number =>
  Math.ceil((widestLabelWidth(labels, layout) + layout.fontSize) * Math.SQRT1_2)

export const labelAxisLayout = (
  labels: readonly string[],
  layout: AxisLabelLayout,
  canTilt = true,
): LabelAxis => {
  const longest = labels.reduce((max, label) => (label.length > max.length ? label : max), '')

  if (!canTilt || labels.length * longest.length <= layout.maxFlatChars) {
    return {
      labelSpan: 0,
      xAxis: {
        interval: 'equidistantPreserveEnd',
        minTickGap: layout.labelGap,
        height: Math.ceil(layout.fontSize) + FLAT_LABEL_SPACE,
      },
    }
  }

  const labelSpan = tiltedLabelSpan(labels, layout)

  return {
    labelSpan,
    xAxis: {
      interval: 'equidistantPreserveEnd',
      minTickGap: layout.tiltedLabelGap,
      angle: TILTED_LABEL.ANGLE,
      textAnchor: 'end',
      height: labelSpan + TILTED_LABEL.TICK_SPACE,
    },
  }
}

const EMPTY_COUNT_MAX = 10

export const formatTooltipValue = (value: JsonValue): string => {
  if (value == null) return ''
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  return JSON.stringify(value)
}

export const buildCountAxis = (
  maxValue: number,
  tickCount: number = CHART_TICK_COUNT,
): CountAxis => {
  const intervals = Math.max(1, tickCount - 1)
  const top = maxValue > 0 ? maxValue : EMPTY_COUNT_MAX
  const step = Math.ceil(top / intervals)

  return {
    domain: [0, step * intervals],
    ticks: Array.from({ length: intervals + 1 }, (_, index) => index * step),
  }
}
