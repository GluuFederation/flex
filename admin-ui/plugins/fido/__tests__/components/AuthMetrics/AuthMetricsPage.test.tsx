import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import AuthMetricsPage from 'Plugins/fido/components/AuthMetrics/AuthMetricsPage'
import { formatDateForApi, formatEndDateForApi } from 'Plugins/fido/components/AuthMetrics/utils'
import type { MetricRange } from 'Plugins/fido/components/AuthMetrics/types'

type ChartsArgs = { range: MetricRange }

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

const shownRange = () => {
  const { calls } = mockUseAuthMetricsCharts.mock
  const { range } = calls[calls.length - 1][0]
  return [formatDateForApi(range.startDate), formatEndDateForApi(range.endDate)]
}

const renderPage = () => render(<AuthMetricsPage />, { wrapper: AppTestWrapper })

const clickPreset = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

const pickWindow = (name: string) => fireEvent.click(screen.getByRole('option', { name }))

const clickView = () => fireEvent.click(screen.getByRole('button', { name: 'View' }))

const LAST_SEVEN_DAYS = ['2026-12-09T00:00:00', '2026-12-15T23:59:59']

describe('AuthMetricsPage', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-12-15T09:17:40Z') })
    mockUseAuthMetricsCharts.mockReset()
    mockUseAuthMetricsCharts.mockReturnValue(chartsResult)
  })

  afterEach(() => jest.useRealTimers())

  it('opens on the last seven days', () => {
    renderPage()

    expect(shownRange()).toEqual(LAST_SEVEN_DAYS)
  })

  it.each([
    ['24 Hours', ['3 Hours', '6 Hours', '12 Hours', '18 Hours', '24 Hours']],
    ['7 Days', ['2 Days', '3 Days', '5 Days', '7 Days']],
    ['30 Days', ['7 Days', '10 Days', '15 Days', '21 Days', '30 Days']],
  ])('lists how far back %s can go, with the full length selected', (preset, expected) => {
    renderPage()
    clickPreset(preset)

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(expected)
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent(preset)
  })

  it('keeps the shown range until View is clicked', () => {
    renderPage()
    clickPreset('7 Days')
    pickWindow('5 Days')

    expect(shownRange()).toEqual(LAST_SEVEN_DAYS)
  })

  it.each([
    ['7 Days', '5 Days', '2026-12-11T00:00:00', '2026-12-15T23:59:59'],
    ['30 Days', '21 Days', '2026-11-25T00:00:00', '2026-12-15T23:59:59'],
    ['24 Hours', '6 Hours', '2026-12-15T04:00:00', '2026-12-15T09:59:59'],
  ])('shows %s cut to %s when View is clicked', (preset, option, start, end) => {
    renderPage()
    clickPreset(preset)
    pickWindow(option)
    clickView()

    expect(shownRange()).toEqual([start, end])
  })

  it('shows the full preset when no shorter option is picked', () => {
    renderPage()
    clickPreset('24 Hours')
    clickView()

    expect(shownRange()).toEqual(['2026-12-14T10:00:00', '2026-12-15T09:59:59'])
  })

  it('shows the totals grouped for the language, with the rate to one decimal', () => {
    mockUseAuthMetricsCharts.mockReturnValue({
      ...chartsResult,
      totals: { attempts: 1234, success: 1200, failure: 34, successRate: 97.24, acrCount: 2 },
    })
    renderPage()

    expect(screen.getByText('1,234')).toBeInTheDocument()
    expect(screen.getByText('97.2%')).toBeInTheDocument()
  })

  it('shows a dash for the success rate when nobody signed in', () => {
    renderPage()

    expect(screen.getByText('—')).toBeInTheDocument()
  })

  it('counts back from the moment View is clicked', () => {
    renderPage()
    clickPreset('24 Hours')
    pickWindow('3 Hours')
    jest.setSystemTime(new Date('2026-12-15T11:30:00Z'))
    clickView()

    expect(shownRange()).toEqual(['2026-12-15T09:00:00', '2026-12-15T11:59:59'])
  })
})
