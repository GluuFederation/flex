import { act, renderHook } from '@testing-library/react'
import { createDate } from '@/utils/dayjsUtils'
import { useSettledDateRange } from '@/utils/hooks'

const range = (start: string, end: string) => ({
  startDate: createDate(start),
  endDate: createDate(end),
})

const initial = range('2026-09-16', '2026-12-16')

const renderWithInitial = () =>
  renderHook(({ picked }) => useSettledDateRange(picked), { initialProps: { picked: initial } })

const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms))

describe('useSettledDateRange', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('returns a new range only once typing has paused', () => {
    const { result, rerender } = renderWithInitial()
    const typed = range('2026-01-15', '2026-12-16')

    rerender({ picked: typed })
    wait(399)
    expect(result.current).toBe(initial)

    wait(1)
    expect(result.current).toBe(typed)
  })

  it('skips the complete dates passed on the way to the final one', () => {
    const { result, rerender } = renderWithInitial()
    const seen = new Set([result.current])
    const final = range('2026-11-16', '2026-12-16')

    rerender({ picked: range('2026-01-16', '2026-12-16') })
    wait(200)
    seen.add(result.current)
    rerender({ picked: final })
    wait(400)
    seen.add(result.current)

    expect([...seen]).toEqual([initial, final])
  })

  it.each([
    ['a year that is still being typed', range('0202-09-16', '2026-12-16')],
    ['an empty or impossible date', range('not a date', '2026-12-16')],
    ['an unfinished end date', range('2026-09-16', '0202-12-16')],
    ['a start after the end', range('2026-12-17', '2026-12-16')],
  ])('keeps the last range for %s', (_, picked) => {
    const { result, rerender } = renderWithInitial()

    rerender({ picked })
    wait(5000)

    expect(result.current).toBe(initial)
  })

  it('accepts a single day', () => {
    const { result, rerender } = renderWithInitial()
    const day = range('2026-12-16T18:00', '2026-12-16T09:00')

    rerender({ picked: day })
    wait(400)

    expect(result.current).toBe(day)
  })
})
