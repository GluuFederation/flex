import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import MauPage from 'Plugins/admin/components/MAU/MauPage'
import { useMauStats } from 'Plugins/admin/components/MAU/hooks'
import { GluuDatePicker } from '@/components/GluuDatePicker'
import { ResponsiveContainer } from 'recharts'
import { createDate, formatDate } from '@/utils/dayjsUtils'

jest.mock('@/components/GluuDatePicker', () => ({ GluuDatePicker: jest.fn(() => null) }))

jest.mock('@/cedarling', () => ({
  useCedarling: jest.fn(() => ({
    hasCedarReadPermission: jest.fn(() => true),
    authorizeHelper: jest.fn(),
  })),
}))

jest.mock('recharts', () => ({
  ...jest.requireActual('recharts'),
  ResponsiveContainer: jest.fn(() => null),
}))

const mockRefetch = jest.fn()
let mockIsError = false
const mockEmptyStats = {
  data: [],
  summary: {
    totalMau: 0,
    totalTokens: 0,
    clientCredentialsTokens: 0,
    authCodeTokens: 0,
  },
}
const mockLoadedStats = {
  data: [
    {
      month: 202601,
      mau: 4,
      client_credentials_access_token_count: 2,
      authz_code_access_token_count: 1,
      authz_code_idtoken_count: 1,
    },
  ],
  summary: {
    totalMau: 4,
    totalTokens: 4,
    clientCredentialsTokens: 2,
    authCodeTokens: 2,
  },
}
let mockStats: typeof mockEmptyStats | typeof mockLoadedStats = mockEmptyStats

jest.mock('Plugins/admin/components/MAU/hooks', () => ({
  useMauStats: jest.fn(() => ({
    ...mockStats,
    isLoading: false,
    isFetching: false,
    isError: mockIsError,
    error: null,
    refetch: mockRefetch,
  })),
}))

const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <AppTestWrapper>{children}</AppTestWrapper>
)

const tileTitle = (title: string) => (_content: string, element: Element | null) =>
  element?.textContent === title

jest.mock('@/cedarling/utility', () => ({
  ADMIN_UI_RESOURCES: { MAU: 'mau' },
  CEDAR_RESOURCE_SCOPES: { mau: [] },
}))

describe('MauPage', () => {
  it('renders the MAU dashboard page', () => {
    render(<MauPage />, { wrapper: Wrapper })
    expect(screen.getByText(/Usage & Token Analytics/i)).toBeInTheDocument()
  })

  it('lays out the figures and charts before any data has arrived', () => {
    render(<MauPage />, { wrapper: Wrapper })

    for (const title of [
      'MAU Trend Over Time',
      'Token Distribution by Type',
      'Token Trends Over Time',
    ]) {
      expect(screen.getByText(title)).toBeInTheDocument()
    }
    expect(screen.getByText(tileTitle('Total MAU'))).toBeInTheDocument()
    expect(screen.getAllByText('No data available for the selected period.')).toHaveLength(3)
  })

  it('explains each figure with a help icon', () => {
    render(<MauPage />, { wrapper: Wrapper })

    expect(
      screen.getAllByRole('img', { name: /./ }).map((icon) => icon.getAttribute('aria-label')),
    ).toEqual([
      'Monthly active users added up across the months in the selected range.',
      'Client credentials and authorization code tokens issued across the months in the selected range.',
      'Access tokens issued through the client credentials grant across the months in the selected range.',
      'Access and ID tokens issued through the authorization code grant across the months in the selected range.',
    ])
  })

  it('shows only the error when the first load fails', () => {
    mockIsError = true
    render(<MauPage />, { wrapper: Wrapper })

    expect(screen.queryByText('MAU Trend Over Time')).not.toBeInTheDocument()
    expect(screen.queryByText(tileTitle('Total MAU'))).not.toBeInTheDocument()
    mockIsError = false
  })

  it('asks for a newly picked range only when View is clicked', () => {
    jest.mocked(useMauStats).mockClear()
    mockRefetch.mockClear()
    render(<MauPage />, { wrapper: Wrapper })
    const requestedStarts = () => [
      ...new Set(
        jest.mocked(useMauStats).mock.calls.map(([{ startDate }]) => formatDate(startDate)),
      ),
    ]
    const before = requestedStarts()
    const picker = jest.mocked(GluuDatePicker).mock.lastCall?.[0]
    if (!picker || !('onStartDateChange' in picker)) throw new Error('date range not rendered')

    act(() => picker.onStartDateChange(createDate('2020-01-15')))
    expect(requestedStarts()).toEqual(before)

    fireEvent.click(screen.getByRole('button', { name: /view/i }))
    expect(requestedStarts()).toEqual([...before, '2020-01-15'])
    expect(mockRefetch).not.toHaveBeenCalled()
  })

  it('reloads the shown months when View is clicked without a new range', () => {
    mockRefetch.mockClear()
    render(<MauPage />, { wrapper: Wrapper })

    fireEvent.click(screen.getByRole('button', { name: /view/i }))

    expect(mockRefetch).toHaveBeenCalledTimes(1)
  })

  it('does not redraw the charts when a date is picked and the data is the same', () => {
    mockStats = mockLoadedStats
    render(<MauPage />, { wrapper: Wrapper })
    const drawn = jest.mocked(ResponsiveContainer).mock.calls.length
    const picker = jest.mocked(GluuDatePicker).mock.lastCall?.[0]
    if (!picker || !('onStartDateChange' in picker)) throw new Error('date range not rendered')

    act(() => picker.onStartDateChange(createDate('2026-01-15')))

    expect(drawn).toBeGreaterThan(0)
    expect(jest.mocked(ResponsiveContainer).mock.calls).toHaveLength(drawn)
    mockStats = mockEmptyStats
  })
})
