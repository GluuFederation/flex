import React from 'react'
import { render } from '@testing-library/react'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import { AcrShareChart } from 'Plugins/fido/components/AuthMetrics/components'

const SLICES = [
  { key: 'passkey', label: 'passkey', color: 'orange', value: 1 },
  { key: 'password', label: 'password', color: 'blue', value: 3 },
]

const renderChart = (slices = SLICES, isFailed = false) =>
  render(<AcrShareChart title="Share" subtitle="By method" slices={slices} isFailed={isFailed} />, {
    wrapper: AppTestWrapper,
  })

describe('AcrShareChart', () => {
  beforeEach(() => {
    jest.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(800)
    jest.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(300)
  })

  afterEach(() => jest.restoreAllMocks())

  it('draws one slice per ACR with its share on the ring and its count in the legend', () => {
    const { container, getAllByText } = renderChart()

    expect(container.querySelectorAll('.recharts-pie-sector')).toHaveLength(2)
    expect(getAllByText('passkey: 1 (25.0%)').length).toBeGreaterThan(0)
    expect(getAllByText('password: 3 (75.0%)').length).toBeGreaterThan(0)
    const ring = [...container.querySelectorAll('svg.recharts-surface text')].map(
      (label) => label.textContent,
    )
    expect(ring).toEqual(['25%', '75%'])
  })

  it.each([
    [false, 'No data available'],
    [true, "Couldn't load data"],
  ])('with no sign-ins and isFailed %s says %s', (isFailed, message) => {
    const { getByText } = renderChart([], isFailed)

    expect(getByText(message)).toBeInTheDocument()
  })
})
