import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import AuthMetricsPage from 'Plugins/fido/components/AuthMetrics/AuthMetricsPage'
import type { Granularity, MetricRange } from 'Plugins/fido/components/AuthMetrics/types'

type ChartsArgs = { range: MetricRange; granularity: Granularity }

const mockUseAuthMetricsCharts = jest.fn()

jest.mock('@/cedarling/hooks/usePermission', () => ({
  usePermission: () => ({ canRead: true }),
}))

jest.mock('Plugins/fido/components/AuthMetrics/hooks', () => ({
  ...jest.requireActual('Plugins/fido/components/AuthMetrics/hooks'),
  useAuthMetricsCharts: (args: ChartsArgs) => mockUseAuthMetricsCharts(args),
}))

const chartsResult = {
  authRows: [],
  acrRows: [],
  acrSeries: [],
  tokenRows: [],
  totals: { success: 0, failure: 0, attempts: 0, successRate: null, acrCount: 0 },
  isBusy: false,
  isError: false,
  isPartial: false,
  isTruncated: false,
}

const lastArgs = () => {
  const { calls } = mockUseAuthMetricsCharts.mock
  return calls[calls.length - 1][0]
}

const renderPage = () => render(<AuthMetricsPage />, { wrapper: AppTestWrapper })

describe('AuthMetricsPage', () => {
  beforeEach(() => {
    mockUseAuthMetricsCharts.mockReset()
    mockUseAuthMetricsCharts.mockReturnValue(chartsResult)
  })

  it('keeps the shown granularity until View is clicked', () => {
    renderPage()
    const initial = lastArgs()

    fireEvent.click(screen.getByRole('button', { name: '7 Days' }))
    fireEvent.click(screen.getByRole('option', { name: '3 Days' }))

    expect(lastArgs().granularity).toBe(initial.granularity)
    expect(lastArgs().range).toEqual(initial.range)
  })

  it('applies the picked granularity when View is clicked', () => {
    renderPage()

    fireEvent.click(screen.getByRole('button', { name: '7 Days' }))
    fireEvent.click(screen.getByRole('option', { name: '3 Days' }))
    fireEvent.click(screen.getByRole('button', { name: 'View' }))

    expect(lastArgs().granularity).toBe('DAYS_3')
  })

  it('applies the picked range and granularity together when View is clicked', () => {
    renderPage()
    const initial = lastArgs()

    fireEvent.click(screen.getByRole('button', { name: '24 Hours' }))
    fireEvent.click(screen.getByRole('option', { name: 'Hourly' }))
    fireEvent.click(screen.getByRole('button', { name: 'View' }))

    expect(lastArgs().granularity).toBe('HOURLY')
    expect(lastArgs().range.startDate.getTime()).toBeGreaterThan(initial.range.startDate.getTime())
  })
})
