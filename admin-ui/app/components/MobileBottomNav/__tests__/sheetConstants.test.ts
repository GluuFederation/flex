import { SHEET } from '../sheetConstants'

describe('SHEET tokens', () => {
  it('layers the sheet stack above the app block-ui ceiling', () => {
    expect(SHEET.Z_SCRIM).toBeGreaterThan(10000)
    expect(SHEET.Z_SHEET).toBeGreaterThan(SHEET.Z_SCRIM)
    expect(SHEET.Z_BAR_ELEVATED).toBeGreaterThan(SHEET.Z_SHEET)
  })
})
