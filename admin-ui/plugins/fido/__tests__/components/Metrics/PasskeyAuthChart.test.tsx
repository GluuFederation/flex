import React from 'react'
import { render, screen, within } from '@testing-library/react'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import PasskeyAuthChart from 'Plugins/fido/components/Metrics/components/PasskeyAuthChart'
import dayjs from 'dayjs'
import type { MetricsDateRange } from 'Plugins/fido/shared/api'

jest.mock('Plugins/fido/shared/api/useMetricsApi', () => ({
  useErrorsAnalytics: jest.fn(() => ({ data: undefined, isLoading: false })),
}))

const mockDateRange: MetricsDateRange = {
  startDate: dayjs('2024-01-01'),
  endDate: dayjs('2024-01-31'),
}

const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <AppTestWrapper>{children}</AppTestWrapper>
)

describe('PasskeyAuthChart', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders the chart title', () => {
    render(<PasskeyAuthChart dateRange={null} />, { wrapper: Wrapper })
    expect(screen.getByText('Passkey Authentication')).toBeInTheDocument()
  })

  it('renders mock legend items when no API data', () => {
    render(<PasskeyAuthChart dateRange={null} />, { wrapper: Wrapper })
    const legend = within(screen.getByTestId('chart-legend'))
    expect(legend.getByText(/Success Rate/i)).toBeInTheDocument()
    expect(legend.getByText(/Error Rate/i)).toBeInTheDocument()
    expect(legend.getByText(/Drop Off Rate/i)).toBeInTheDocument()
  })

  it('renders with a date range prop without crashing', () => {
    render(<PasskeyAuthChart dateRange={mockDateRange} />, { wrapper: Wrapper })
    expect(screen.getByText('Passkey Authentication')).toBeInTheDocument()
  })

  it('says there is no data when every rate is zero', () => {
    const { useErrorsAnalytics } = jest.requireMock('Plugins/fido/shared/api/useMetricsApi')
    useErrorsAnalytics.mockReturnValue({ data: undefined, isLoading: false })
    render(<PasskeyAuthChart dateRange={mockDateRange} />, { wrapper: Wrapper })
    expect(screen.getByText('No data available')).toBeInTheDocument()
  })

  it('shows no empty message when there are rates to draw', () => {
    const { useErrorsAnalytics } = jest.requireMock('Plugins/fido/shared/api/useMetricsApi')
    useErrorsAnalytics.mockReturnValue({
      data: { successRate: 0.8, failureRate: 0.1, dropOffRate: 0.1 },
      isLoading: false,
    })
    render(<PasskeyAuthChart dateRange={mockDateRange} />, { wrapper: Wrapper })
    expect(screen.queryByText('No data available')).not.toBeInTheDocument()
  })

  it('renders API-driven legend items when data is available', () => {
    const { useErrorsAnalytics } = jest.requireMock('Plugins/fido/shared/api/useMetricsApi')
    useErrorsAnalytics.mockReturnValue({
      data: { successRate: 0.8, failureRate: 0.1, dropOffRate: 0.1 },
      isLoading: false,
    })
    render(<PasskeyAuthChart dateRange={mockDateRange} />, { wrapper: Wrapper })
    expect(useErrorsAnalytics).toHaveBeenCalledWith(mockDateRange)
    const legend = within(screen.getByTestId('chart-legend'))
    expect(legend.getByText(/Success Rate\s*80%/i)).toBeInTheDocument()
    expect(legend.getByText(/Error Rate\s*10%/i)).toBeInTheDocument()
    expect(legend.getByText(/Drop Off Rate\s*10%/i)).toBeInTheDocument()
  })
})
