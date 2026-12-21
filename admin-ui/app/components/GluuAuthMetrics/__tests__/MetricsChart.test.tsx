import React from 'react'
import { act, render } from '@testing-library/react'
import i18n from '@/i18n'
import { LANG_CODES } from '@/constants'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import { MetricsChart } from '@/components/GluuAuthMetrics/components'
import { SUCCESS_LINE } from '@/components/GluuAuthMetrics/MetricsChart.style'

const row = (day: number, success: number, failure: number) => ({
  __timestamp: Date.UTC(2026, 11, day),
  __label: `Dec-${day}`,
  success,
  failure,
})

const SERIES = [
  { key: 'success', label: 'Successful', color: 'green', ...SUCCESS_LINE },
  { key: 'failure', label: 'Failed', color: 'red' },
]

const ROWS = [row(11, 2, 0), row(12, 0, 0), row(13, 0, 0), row(14, 22, 5)]

const renderChart = () => {
  const { container } = render(
    <MetricsChart title="Activity" subtitle="Per day" rows={ROWS} series={SERIES} />,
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

describe('MetricsChart', () => {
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

  it('leaves out a series that could not be loaded instead of drawing it at zero', () => {
    const rows = ROWS.map(({ failure: _failure, ...loaded }) => loaded)
    const { container, queryByText } = render(
      <MetricsChart title="Activity" subtitle="Per day" rows={rows} series={SERIES} />,
      { wrapper: AppTestWrapper },
    )

    expect(container.querySelectorAll('path.recharts-line-curve')).toHaveLength(1)
    expect(queryByText('Failed')).not.toBeInTheDocument()
  })

  it.each([
    [false, 'No data available', "Couldn't load data"],
    [true, "Couldn't load data", 'No data available'],
  ])('with nothing to draw and isFailed %s says %s', (isFailed, shown, hidden) => {
    const { getByText, queryByText } = render(
      <MetricsChart title="ACR" subtitle="Per day" rows={[]} series={SERIES} isFailed={isFailed} />,
      { wrapper: AppTestWrapper },
    )

    expect(getByText(shown)).toBeInTheDocument()
    expect(queryByText(hidden)).not.toBeInTheDocument()
  })

  it('draws rates on a scale that always runs to 100%', () => {
    const { container } = render(
      <MetricsChart
        title="Rate"
        subtitle="Per day"
        rows={[{ __timestamp: 0, __label: 'Dec-11', rate: 40 }]}
        series={[{ key: 'rate', label: 'Rate', color: 'green' }]}
        isPercent
      />,
      { wrapper: AppTestWrapper },
    )

    const scale = [...container.querySelectorAll('.recharts-yAxis-tick-labels text')].map(
      (tick) => tick.textContent,
    )
    expect(scale).toEqual(['0%', '25%', '50%', '75%', '100%'])
    expect(container.querySelectorAll('.recharts-line-dot')).toHaveLength(1)
  })

  it('writes sign-in times in the format of the language the user picks', async () => {
    try {
      await act(() => i18n.changeLanguage(LANG_CODES.PT))
      const { container } = render(
        <MetricsChart
          title="Time"
          subtitle="Per day"
          rows={[{ __timestamp: 0, __label: 'Dec-11', duration: 1800 }]}
          series={[{ key: 'duration', label: 'Average', color: 'green' }]}
          isDuration
        />,
        { wrapper: AppTestWrapper },
      )

      const scale = [...container.querySelectorAll('.recharts-yAxis-tick-labels text')].map(
        (tick) => tick.textContent,
      )
      expect(scale).toContain('1.080 ms')
    } finally {
      await act(() => i18n.changeLanguage(LANG_CODES.EN))
    }
  })

  it('says it has no data when no period has a rate', () => {
    const { getByText } = render(
      <MetricsChart
        title="Rate"
        subtitle="Per day"
        rows={[{ __timestamp: 0, __label: 'Dec-11', rate: null }]}
        series={[{ key: 'rate', label: 'Rate', color: 'green' }]}
        isPercent
      />,
      { wrapper: AppTestWrapper },
    )

    expect(getByText('No data available')).toBeInTheDocument()
  })
})
