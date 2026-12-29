import { renderHook } from '@testing-library/react'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import { useLockListStyles } from 'Plugins/jans-lock/hooks/useLockListStyles'

describe('useLockListStyles', () => {
  it('keeps the same classes and colors between renders', () => {
    const { result, rerender } = renderHook(() => useLockListStyles(), { wrapper: AppTestWrapper })
    const { classes, themeColors } = result.current
    rerender()
    expect(result.current.classes).toBe(classes)
    expect(result.current.themeColors).toBe(themeColors)
  })
})
