import { FLAT_LABEL_SPACE, TIME_CHART_LAYOUTS } from '../constants'
import { formatTooltipValue, labelAxisLayout } from '../utils'

describe('formatTooltipValue', () => {
  it('returns an empty string for null', () => {
    expect(formatTooltipValue(null)).toBe('')
  })

  it('returns an empty string for undefined', () => {
    expect(formatTooltipValue(undefined as never)).toBe('')
  })

  it('stringifies a string as-is', () => {
    expect(formatTooltipValue('hello')).toBe('hello')
  })

  it('stringifies a number', () => {
    expect(formatTooltipValue(42)).toBe('42')
  })

  it('stringifies a boolean', () => {
    expect(formatTooltipValue(true)).toBe('true')
  })

  it('JSON-stringifies an array', () => {
    expect(formatTooltipValue([1, 2])).toBe('[1,2]')
  })

  it('JSON-stringifies an object', () => {
    expect(formatTooltipValue({ a: 1 })).toBe('{"a":1}')
  })
})

describe('labelAxisLayout', () => {
  const FULL_YEAR = ['Dec 2025', ...Array.from({ length: 12 }, (_, index) => `M${index} 2026`)]
  const LAST_FOUR = FULL_YEAR.slice(-4)

  it('keeps a few labels flat and reserves no extra room', () => {
    const { labelSpan, xAxis } = labelAxisLayout(LAST_FOUR, TIME_CHART_LAYOUTS.DESKTOP)

    expect(labelSpan).toBe(0)
    expect(xAxis.angle).toBeUndefined()
  })

  it('makes a flat axis only as tall as one line of labels', () => {
    const { xAxis } = labelAxisLayout(LAST_FOUR, TIME_CHART_LAYOUTS.DESKTOP)

    expect(xAxis.height).toBe(TIME_CHART_LAYOUTS.DESKTOP.fontSize + FLAT_LABEL_SPACE)
  })

  it('tilts labels that do not fit flat and makes the axis tall enough for them', () => {
    const { labelSpan, xAxis } = labelAxisLayout(FULL_YEAR, TIME_CHART_LAYOUTS.DESKTOP)

    expect(xAxis).toMatchObject({ angle: -45, textAnchor: 'end' })
    expect(labelSpan).toBeGreaterThan(0)
    expect(xAxis.height).toBeGreaterThan(labelSpan)
  })

  describe('when the browser can measure text', () => {
    const PX_PER_CHAR = 5
    const measuredFonts: string[] = []
    class MeasuringCanvas {
      getContext() {
        return {
          font: '',
          measureText(text: string) {
            measuredFonts.push(this.font)
            return { width: text.length * PX_PER_CHAR }
          },
        }
      }
    }

    beforeEach(() => {
      measuredFonts.length = 0
      Object.defineProperty(globalThis, 'OffscreenCanvas', {
        value: MeasuringCanvas,
        configurable: true,
      })
    })

    afterEach(() => {
      Reflect.deleteProperty(globalThis, 'OffscreenCanvas')
    })

    it('sizes tilted labels from their measured text width', () => {
      const { fontSize } = TIME_CHART_LAYOUTS.DESKTOP
      const widest = Math.max(...FULL_YEAR.map((label) => label.length)) * PX_PER_CHAR

      expect(labelAxisLayout(FULL_YEAR, TIME_CHART_LAYOUTS.DESKTOP).labelSpan).toBe(
        Math.ceil((widest + fontSize) * Math.SQRT1_2),
      )
    })

    it("measures labels in the chart's own font", () => {
      const layout = { ...TIME_CHART_LAYOUTS.DESKTOP, fontFamily: 'Chart Sans' }

      labelAxisLayout(FULL_YEAR, layout)

      expect(measuredFonts).toContain(`${layout.fontSize}px Chart Sans`)
    })
  })

  it('tilts sooner on a phone', () => {
    expect(labelAxisLayout(LAST_FOUR, TIME_CHART_LAYOUTS.MOBILE).xAxis.angle).toBe(-45)
  })

  it('keeps labels flat when tilting is turned off', () => {
    expect(
      labelAxisLayout(FULL_YEAR, TIME_CHART_LAYOUTS.DESKTOP, false).xAxis.angle,
    ).toBeUndefined()
  })
})
