import { planColumnWidths, withHeaderMin } from '../columnWidths'
import type { ColumnWidthInput } from '../types'

const col = (pref: number, min: number, need = 0): ColumnWidthInput => ({
  fixed: null,
  pref,
  min,
  need,
})

describe('planColumnWidths', () => {
  it('gives extra space to columns whose content still wraps before growing the rest', () => {
    const { widths, tableMin } = planColumnWidths([col(200, 120, 100), col(100, 80)], 500, 100)
    expect(widths).toEqual([300, 100])
    expect(tableMin).toBe(300)
  })

  it('shares leftover space by preferred width once wrapping content fits', () => {
    const { widths } = planColumnWidths([col(200, 120), col(100, 80)], 700, 100)
    expect(widths).toEqual([400, 200])
  })

  it('shrinks columns by how much room each has above its minimum', () => {
    const { widths } = planColumnWidths([col(300, 120), col(100, 100)], 450, 100)
    expect(widths).toEqual([250, 100])
  })

  it('stops at the minimums and reports the width the table needs to scroll', () => {
    const { widths, tableMin } = planColumnWidths([col(300, 120), col(100, 100)], 250, 100)
    expect(widths).toEqual([120, 100])
    expect(tableMin).toBe(320)
  })

  it('leaves fixed columns alone and takes their width out of the space', () => {
    const { widths, tableMin } = planColumnWidths(
      [{ fixed: 150, pref: 0, min: 0, need: 0 }, col(100, 80)],
      400,
      50,
    )
    expect(widths).toEqual([null, 200])
    expect(tableMin).toBe(280)
  })
})

describe('withHeaderMin', () => {
  it('keeps the measured widths but never goes below the header text', () => {
    const fixed: ColumnWidthInput = { fixed: 150, pref: 0, min: 0, need: 0 }
    expect(withHeaderMin([fixed, col(100, 80, 20), col(300, 200)], [500, 120, 90])).toEqual([
      fixed,
      col(120, 120, 20),
      col(300, 200),
    ])
  })
})
