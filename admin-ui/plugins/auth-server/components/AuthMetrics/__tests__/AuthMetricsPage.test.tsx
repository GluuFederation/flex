import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import i18n from '@/i18n'
import { LANG_CODES } from '@/constants'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import AuthMetricsPage from 'Plugins/auth-server/components/AuthMetrics/AuthMetricsPage'
import { formatDateForApi, formatEndDateForApi } from '@/components/GluuAuthMetrics/utils'
import type { MetricRange } from '@/components/GluuAuthMetrics'

type ChartsArgs = { range: MetricRange }

const mockUseAuthMetricsCharts = jest.fn()
const mockRefetch = jest.fn()

jest.mock('@/cedarling/hooks/usePermission', () => ({
  usePermission: () => ({ canRead: true }),
}))

jest.mock('@/components/GluuAuthMetrics/hooks', () => ({
  ...jest.requireActual('@/components/GluuAuthMetrics/hooks'),
  useAuthMetricsCharts: (args: ChartsArgs) => mockUseAuthMetricsCharts(args),
}))

const chartsResult = {
  authRows: [],
  acrRows: [],
  acrSeries: [],
  successRateRows: [],
  tokenRows: [],
  registrationRows: [],
  durationRows: [],
  totals: { success: 0, failure: 0, attempts: 0, successRate: null, acrCount: 0 },
  failedCharts: {
    auth: false,
    rate: false,
    acr: false,
    tokens: false,
    registrations: false,
    timing: false,
  },
  isBusy: false,
  isError: false,
  isPartial: false,
  isTruncated: false,
  refetch: mockRefetch,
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

const dateField = (name: RegExp) => screen.getByRole('group', { name })

const typeDate = (name: RegExp, value: string) => {
  const input = dateField(name).closest('.MuiFormControl-root')?.querySelector('input')
  if (!input) throw new Error('no date input')
  fireEvent.change(input, { target: { value } })
}

const LAST_SEVEN_DAYS = ['2026-12-09T00:00:00', '2026-12-15T23:59:59']

describe('AuthMetricsPage', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-12-15T09:17:40Z') })
    mockRefetch.mockReset()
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
    ['30 Days', ['10 Days', '15 Days', '21 Days', '30 Days']],
  ])('lists how far back %s can go, with the full length selected', (preset, expected) => {
    renderPage()
    clickPreset(preset)

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(expected)
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent(preset)
  })

  it('names the preset button after the length picked from its menu', () => {
    renderPage()
    clickPreset('7 Days')
    pickWindow('3 Days')

    expect(screen.getByRole('button', { name: '3 Days' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('button', { name: '7 Days' })).not.toBeInTheDocument()
  })

  it('closes the length menu when its button is clicked again', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
    renderPage()
    const button = screen.getByRole('button', { name: '7 Days' })

    await user.click(button)
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(button).toHaveAttribute('aria-controls', screen.getByRole('listbox').id)

    await user.click(button)
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()

    await user.click(button)
    expect(screen.getByRole('listbox')).toBeInTheDocument()
  })

  it('keeps the picked length when its menu is opened again', () => {
    renderPage()
    clickPreset('7 Days')
    pickWindow('3 Days')
    clickPreset('3 Days')

    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('3 Days')

    clickView()
    expect(shownRange()).toEqual(['2026-12-13T00:00:00', '2026-12-15T23:59:59'])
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

  it('loads the data again when View is clicked on the range already shown', () => {
    renderPage()
    clickView()
    expect(mockRefetch).toHaveBeenCalledTimes(1)

    clickPreset('7 Days')
    pickWindow('5 Days')
    clickView()
    expect(mockRefetch).toHaveBeenCalledTimes(1)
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

  it('shows the totals in the format of the language the user picks', async () => {
    mockUseAuthMetricsCharts.mockReturnValue({
      ...chartsResult,
      totals: { attempts: 12345, success: 12004, failure: 341, successRate: 97.24, acrCount: 2 },
    })
    renderPage()
    try {
      await act(() => i18n.changeLanguage(LANG_CODES.PT))

      expect(screen.getByText('12.345')).toBeInTheDocument()
      expect(screen.getByText('97,2%')).toBeInTheDocument()
    } finally {
      await act(() => i18n.changeLanguage(LANG_CODES.EN))
    }
  })

  it.each([
    [9999, 1, '99.9%'],
    [9999, 0, '100.0%'],
  ])('shows the rate of %i successes and %i failures as %s', (success, failure, expected) => {
    const attempts = success + failure
    mockUseAuthMetricsCharts.mockReturnValue({
      ...chartsResult,
      totals: {
        attempts,
        success,
        failure,
        successRate: (success / attempts) * 100,
        acrCount: 1,
      },
    })
    renderPage()

    expect(screen.getByText(expected)).toBeInTheDocument()
  })

  it('shows the typed dates as whole UTC days when View is clicked', () => {
    renderPage()
    typeDate(/start date/i, '12/01/2026')
    typeDate(/end date/i, '12/05/2026')
    clickView()

    expect(shownRange()).toEqual(['2026-12-01T00:00:00', '2026-12-05T23:59:59'])
  })

  it('accepts the new day when the page stays open past midnight UTC', () => {
    renderPage()
    jest.setSystemTime(new Date('2026-12-16T00:05:00Z'))
    clickPreset('7 Days')

    expect(dateField(/end date/i)).toHaveAttribute('aria-invalid', 'false')
  })

  it('shows a dash for the success rate when nobody signed in', () => {
    renderPage()

    expect(screen.getByText('—')).toBeInTheDocument()
  })

  it('shows a dash for every figure that could not be loaded', () => {
    mockUseAuthMetricsCharts.mockReturnValue({
      ...chartsResult,
      isPartial: true,
      totals: { attempts: null, success: 42, failure: null, successRate: null, acrCount: 1 },
    })
    renderPage()

    expect(screen.getAllByText('—')).toHaveLength(3)
    expect(screen.getByText('42')).toBeInTheDocument()
  })

  it.each([
    ['isError', 'Metrics are unavailable.', false],
    ['isPartial', 'Some metrics could not be loaded,', true],
  ])('offers to try again after a failed load (%s)', (flag, message, keepsFigures) => {
    mockUseAuthMetricsCharts.mockReturnValue({ ...chartsResult, [flag]: true })
    renderPage()

    const card = screen.getByRole('alert')
    expect(card).toHaveTextContent("Couldn't load data")
    expect(card).toHaveTextContent(message)
    expect(screen.queryByText('Attempts') !== null).toBe(keepsFigures)

    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }))

    expect(mockRefetch).toHaveBeenCalledTimes(1)
  })

  it('marks only the chart whose data failed instead of saying it has no data', () => {
    mockUseAuthMetricsCharts.mockReturnValue({
      ...chartsResult,
      isPartial: true,
      failedCharts: {
        auth: false,
        rate: false,
        acr: false,
        tokens: true,
        registrations: false,
        timing: false,
      },
    })
    renderPage()

    const card = (title: string) => screen.getByText(title).closest('.card') as HTMLElement
    expect(card('Token Issuance')).toHaveTextContent("Couldn't load data")
    expect(card('Dynamic Client Registrations over time')).toHaveTextContent('No data available')
    expect(card('Sign-in Time')).toHaveTextContent('No data available')
  })

  it('tells assistive tools which preset is selected and whether its menu is open', () => {
    renderPage()
    const preset = (name: string) => screen.getByRole('button', { name })
    expect(preset('7 Days')).toHaveAttribute('aria-pressed', 'true')
    expect(preset('7 Days')).toHaveAttribute('aria-expanded', 'false')

    clickPreset('30 Days')

    expect(preset('7 Days')).toHaveAttribute('aria-pressed', 'false')
    expect(preset('30 Days')).toHaveAttribute('aria-pressed', 'true')
    expect(preset('30 Days')).toHaveAttribute('aria-expanded', 'true')
  })

  it('names each expand button after its chart', () => {
    renderPage()

    expect(
      screen
        .getAllByRole('button', { name: /^Expand/ })
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual([
      'Expand: Authentication Activity',
      'Expand: Authentications by ACR',
      'Expand: Success Rate Trend',
      'Expand: Sign-in Time',
      'Expand: Token Issuance',
      'Expand: Dynamic Client Registrations over time',
    ])
  })

  it('explains each figure with a help icon', () => {
    renderPage()

    expect(
      screen.getAllByRole('img', { name: /./ }).map((icon) => icon.getAttribute('aria-label')),
    ).toEqual([
      'Successful and failed authentications in the selected range.',
      'Authentications that succeeded.',
      'Authentications that failed, for example because of a wrong password.',
      'Successful authentications as a share of all attempts.',
      'Authentication methods (ACRs) with at least one successful authentication in the selected range.',
    ])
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
