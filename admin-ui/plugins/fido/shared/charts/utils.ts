import type { CountAxis } from './types'

const CHART_TICK_COUNT = 6

const EMPTY_COUNT_MAX = 10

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
