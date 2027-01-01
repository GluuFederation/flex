import type { ColumnWidthInput, ColumnWidthPlan } from './types'

const sumOf = (values: number[]): number => values.reduce((total, value) => total + value, 0)

export const planColumnWidths = (
  inputs: ColumnWidthInput[],
  available: number,
  reserved: number,
): ColumnWidthPlan => {
  const flexible = inputs.flatMap((input, index) =>
    input.fixed == null ? [{ ...input, index }] : [],
  )
  const fixedTotal = reserved + sumOf(inputs.map((input) => input.fixed ?? 0))
  const prefTotal = sumOf(flexible.map((c) => c.pref))
  const minTotal = sumOf(flexible.map((c) => c.min))
  const space = Math.max(0, available - fixedTotal)
  const widths: (number | null)[] = inputs.map(() => null)

  if (space >= prefTotal) {
    const needTotal = sumOf(flexible.map((c) => c.need))
    const toNeeds = Math.min(space - prefTotal, needTotal)
    const rest = space - prefTotal - toNeeds
    flexible.forEach((c) => {
      const fromNeeds = needTotal > 0 ? (toNeeds * c.need) / needTotal : 0
      const fromRest = prefTotal > 0 ? (rest * c.pref) / prefTotal : 0
      widths[c.index] = c.pref + fromNeeds + fromRest
    })
  } else if (space > minTotal) {
    const deficit = prefTotal - space
    const room = prefTotal - minTotal
    flexible.forEach((c) => {
      widths[c.index] = c.pref - (deficit * (c.pref - c.min)) / room
    })
  } else {
    flexible.forEach((c) => {
      widths[c.index] = c.min
    })
  }

  return {
    widths: widths.map((w) => (w == null ? null : Math.floor(w))),
    tableMin: Math.ceil(fixedTotal + minTotal),
  }
}

export const withHeaderMin = (
  inputs: ColumnWidthInput[],
  headerMin: number[],
): ColumnWidthInput[] =>
  inputs.map((input, colIdx) => {
    if (input.fixed != null) return input
    const labelPx = headerMin[colIdx] ?? 0
    return { ...input, pref: Math.max(input.pref, labelPx), min: Math.max(input.min, labelPx) }
  })
