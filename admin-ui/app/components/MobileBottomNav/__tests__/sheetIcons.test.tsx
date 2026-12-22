import { isValidElement } from 'react'
import { SHEET_ICON_BY_KEY } from '../sheetIcons'

describe('SHEET_ICON_BY_KEY', () => {
  it('maps every icon key to a valid React element', () => {
    for (const key of Object.keys(SHEET_ICON_BY_KEY)) {
      expect(isValidElement(SHEET_ICON_BY_KEY[key])).toBe(true)
    }
  })

  it('tags each icon with the shared icon className', () => {
    for (const key of Object.keys(SHEET_ICON_BY_KEY)) {
      const element = SHEET_ICON_BY_KEY[key] as { props: { className?: string } }
      expect(element.props.className).toBe('mobile-nav-icon')
    }
  })
})
