import React from 'react'
import { render } from '@testing-library/react'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import { AuthActivityChart } from 'Plugins/fido/components/AuthMetrics/components'

const row = (day: number, success: number, failure: number) => ({
  __timestamp: Date.UTC(2026, 11, day),
  __label: `Dec-${day}`,
  success,
  failure,
})

const renderChart = () => {
  const { container } = render(
    <AuthActivityChart rows={[row(11, 2, 0), row(12, 0, 0), row(13, 0, 0), row(14, 22, 0)]} />,
    { wrapper: AppTestWrapper },
  )

  const [success, failure] = [...container.querySelectorAll('path.recharts-line-curve')]
  const [successDot, failureDot] = [...container.querySelectorAll('.recharts-line-dots')].map(
    (dots) => dots.querySelector('circle'),
  )

  return {
    axisLine: container.querySelector('.recharts-xAxis line.recharts-cartesian-axis-line'),
    success,
    failure,
    successDot,
    failureDot,
  }
}

describe('AuthActivityChart', () => {
  beforeEach(() => {
    jest.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(800)
    jest.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(300)
  })

  afterEach(() => jest.restoreAllMocks())

  it('draws both lines over the x-axis line so a day with no logins stays visible', () => {
    const { axisLine, success, failure } = renderChart()

    expect(axisLine?.compareDocumentPosition(success)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(axisLine?.compareDocumentPosition(failure)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('keeps the successful line and dots visible where both values are the same', () => {
    const { success, failure, successDot, failureDot } = renderChart()

    expect(Number(success.getAttribute('stroke-width'))).toBeGreaterThan(
      Number(failure.getAttribute('stroke-width')),
    )
    expect(Number(successDot?.getAttribute('r'))).toBeGreaterThan(
      Number(failureDot?.getAttribute('r')),
    )
  })
})
