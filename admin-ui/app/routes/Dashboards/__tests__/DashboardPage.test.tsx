import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { combineReducers, configureStore } from '@reduxjs/toolkit'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import DashboardPage from 'Routes/Dashboards/DashboardPage'
import { useHealthStatus } from 'Plugins/admin/components/Health/hooks'
import { useClients } from 'Plugins/auth-server/components/OidcClients/hooks'
import { useLicenseDetails } from '@/routes/License/hooks/useLicenseDetails'
import { useDashboardLockStats } from 'Routes/Dashboards/hooks'
import { useMauStats } from 'Plugins/admin/components/MAU/hooks'
import { GluuDatePicker } from '@/components/GluuDatePicker'
import { createDate, formatDate } from '@/utils/dayjsUtils'
import { JANS_SERVICES } from '@/constants/jansServices'
import { METRIC_TYPES, useAuthMetricsCharts } from '@/components/GluuAuthMetrics'

const mockUsePermission = jest.fn()

jest.mock('@/components/GluuDatePicker', () => ({ GluuDatePicker: jest.fn(() => null) }))

jest.mock('@/cedarling', () => ({
  useCedarling: jest.fn(() => ({
    hasCedarReadPermission: jest.fn(() => true),
    hasCedarWritePermission: jest.fn(() => true),
    authorizeHelper: jest.fn(),
  })),
  ADMIN_UI_RESOURCES: { Dashboard: 'dashboard' },
  CEDAR_RESOURCE_SCOPES: { dashboard: [] },
}))

jest.mock('@/cedarling/utility', () => ({
  ADMIN_UI_RESOURCES: {
    Dashboard: 'dashboard',
    Lock: 'lock',
    AuthenticationServerConfiguration: 'authenticationServerConfiguration',
  },
  CEDAR_RESOURCE_SCOPES: { dashboard: [], lock: [], authenticationServerConfiguration: [] },
}))

jest.mock('@/components/GluuAuthMetrics/hooks', () => ({
  ...jest.requireActual('@/components/GluuAuthMetrics/hooks'),
  useAuthMetricsCharts: jest.fn(() => ({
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
    isLoading: false,
    isError: false,
    isPartial: false,
    isTruncated: false,
    refetch: jest.fn(),
  })),
}))

jest.mock('@/cedarling/hooks/usePermission', () => ({
  usePermission: (resource: string) => mockUsePermission(resource),
}))

jest.mock('@/routes/License/hooks/useLicenseDetails', () => ({
  useLicenseDetails: jest.fn(() => ({
    item: { licenseEnabled: true, productName: 'Gluu Flex', licenseType: 'TIME_LIMITED' },
    loading: false,
    refetch: jest.fn(),
    queryKey: [],
    resetLicense: jest.fn(),
    isResetting: false,
  })),
}))

jest.mock('Plugins/auth-server/components/OidcClients/hooks', () => ({
  useClients: jest.fn(() => ({
    clients: [],
    totalCount: 5,
    isLoading: false,
    refetch: jest.fn(),
  })),
}))

jest.mock('Routes/Dashboards/hooks', () => ({
  useDashboardLockStats: jest.fn(() => ({
    maxStats: null,
    isLoading: false,
    data: null,
  })),
}))

jest.mock('Plugins/admin/components/Health/hooks', () => ({
  useHealthStatus: jest.fn(() => ({
    services: [],
    allServices: [],
    healthyCount: 0,
    totalCount: 0,
    isLoading: false,
    isFetching: false,
    isError: false,
    error: null,
    refetch: jest.fn(),
  })),
}))

jest.mock('Plugins/admin/components/MAU/hooks', () => ({
  useMauStats: jest.fn(() => ({
    data: null,
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: jest.fn(),
  })),
}))

const store = configureStore({
  reducer: combineReducers({
    authReducer: (
      state = {
        isUserInfoFetched: true,
        hasSession: true,
        permissions: [],
        userinfo: { name: 'Test User', inum: '123' },
        config: { clientId: '123' },
      },
    ) => state,
    cedarPermissions: (state = { initialized: true, isInitializing: false }) => state,
    noReducer: (state = {}) => state,
  }),
})

const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <AppTestWrapper>
    <Provider store={store}>{children}</Provider>
  </AppTestWrapper>
)

const defaultHealthImpl = jest.mocked(useHealthStatus).getMockImplementation()
const defaultClientsImpl = jest.mocked(useClients).getMockImplementation()
const defaultAuthMetricsImpl = jest.mocked(useAuthMetricsCharts).getMockImplementation()

const timeoutError = () => new Error('timeout of 60000ms exceeded')

describe('DashboardPage', () => {
  beforeEach(() => {
    mockUsePermission.mockReturnValue({ canRead: true, canWrite: true, canDelete: true })
  })

  afterEach(() => {
    jest.mocked(useHealthStatus).mockImplementation(defaultHealthImpl)
    jest.mocked(useClients).mockImplementation(defaultClientsImpl)
    jest.mocked(useAuthMetricsCharts).mockImplementation(defaultAuthMetricsImpl)
  })

  it('renders the dashboard page with system status and summary cards', () => {
    render(<DashboardPage />, { wrapper: Wrapper })
    expect(screen.getByText(/System Status/i)).toBeInTheDocument()
    expect(screen.getByText(/OIDC Clients/i)).toHaveTextContent('OIDC Clients Count')
  })

  it('explains each summary figure with a help icon', () => {
    render(<DashboardPage />, { wrapper: Wrapper })

    for (const help of [
      'OIDC clients registered on the server.',
      'Monthly active users in the month of the selected end date.',
      'Access tokens issued through the authorization code and client credentials grants in the month of the selected end date.',
    ]) {
      expect(screen.getByRole('img', { name: help })).toBeInTheDocument()
    }
  })

  const picker = () => {
    const props = jest.mocked(GluuDatePicker).mock.lastCall?.[0]
    if (!props || !('onEndDateChange' in props)) throw new Error('date range not rendered')
    return props
  }

  it.each([
    ['2025-01-20', 'The start date must not be after the end date.'],
    ['not a date', 'Enter a valid date.'],
  ])('says why the chart is not updated when the end date is %s', (typed, message) => {
    render(<DashboardPage />, { wrapper: Wrapper })
    act(() => picker().onStartDateChange(createDate('2025-03-10')))

    act(() => picker().onEndDateChange(createDate(typed)))
    expect(screen.getByRole('alert')).toHaveTextContent(message)

    act(() => picker().onEndDateChange(createDate('2025-11-20')))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('leaves the start date alone and asks for no data while the end date is typed', () => {
    jest.useFakeTimers()
    jest.mocked(useMauStats).mockClear()
    render(<DashboardPage />, { wrapper: Wrapper })
    const requested = () => [
      ...new Set(
        jest
          .mocked(useMauStats)
          .mock.calls.map(([{ startDate, endDate }]) =>
            [startDate, endDate].map((date) => formatDate(date)).join(' '),
          ),
      ),
    ]
    act(() => picker().onStartDateChange(createDate('2025-03-10')))
    act(() => jest.advanceTimersByTime(1000))
    const before = requested()

    for (const typed of ['not a date', '2025-01-20', '0202-11-20', '2025-11-20']) {
      act(() => picker().onEndDateChange(createDate(typed)))
      act(() => jest.advanceTimersByTime(1000))
    }

    expect(formatDate(picker().startDate)).toBe('2025-03-10')
    expect(requested()).toEqual([...before, '2025-03-10 2025-11-20'])
    jest.useRealTimers()
  })

  it('shows a status-unavailable message when no services are reported', () => {
    render(<DashboardPage />, { wrapper: Wrapper })
    expect(screen.getByText('Service status unavailable')).toBeInTheDocument()
  })

  it('lists services instead of the message when health data is present', () => {
    jest.mocked(useHealthStatus).mockReturnValue({
      ...jest.mocked(useHealthStatus)(),
      allServices: [{ name: JANS_SERVICES.CONFIG_API, status: 'up' }],
    } as ReturnType<typeof useHealthStatus>)
    render(<DashboardPage />, { wrapper: Wrapper })
    expect(screen.queryByText('Service status unavailable')).not.toBeInTheDocument()
  })

  it('shows a load error and hides stale statuses and counts when data cannot be loaded', () => {
    const refetchHealth = jest.fn()
    const refetchClients = jest.fn()
    jest.mocked(useHealthStatus).mockReturnValue({
      ...defaultHealthImpl!(),
      allServices: [{ name: JANS_SERVICES.CONFIG_API, status: 'up' }],
      isError: true,
      error: timeoutError() as never,
      refetch: refetchHealth,
    } as ReturnType<typeof useHealthStatus>)
    jest.mocked(useClients).mockReturnValue({
      ...defaultClientsImpl!(),
      totalCount: 0,
      isError: true,
      error: timeoutError() as never,
      refetch: refetchClients,
    } as ReturnType<typeof useClients>)

    render(<DashboardPage />, { wrapper: Wrapper })

    expect(screen.getByRole('alert')).toHaveTextContent('Some dashboard data could not be loaded')
    expect(screen.getByText('Service status unavailable')).toBeInTheDocument()
    expect(screen.getByText(/OIDC Clients/i).nextElementSibling).toHaveTextContent('—')

    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }))
    expect(refetchHealth).toHaveBeenCalledTimes(1)
    expect(refetchClients).toHaveBeenCalledTimes(1)
    expect(jest.mocked(useLicenseDetails)().refetch).not.toHaveBeenCalled()
  })

  it('does not report a permission denial as a load failure', () => {
    jest.mocked(useClients).mockReturnValue({
      ...defaultClientsImpl!(),
      isError: true,
      error: Object.assign(new Error('Forbidden'), { response: { status: 403 } }) as never,
    } as ReturnType<typeof useClients>)

    render(<DashboardPage />, { wrapper: Wrapper })

    expect(screen.queryByText(/Some dashboard data could not be loaded/)).not.toBeInTheDocument()
  })

  it.each([
    ['Lock is running and the user can read it', 'up', true, true],
    ['the user cannot read Lock', 'up', false, false],
    ['Lock is not installed', 'unknown', true, false],
  ])('sets the Lock stats request when %s', (_label, status, canReadLock, enabled) => {
    mockUsePermission.mockImplementation((resource: string) => ({
      canRead: resource === 'lock' ? canReadLock : true,
      canWrite: true,
      canDelete: true,
    }))
    jest.mocked(useHealthStatus).mockReturnValue({
      ...defaultHealthImpl!(),
      allServices: [{ name: JANS_SERVICES.LOCK, status }],
    } as ReturnType<typeof useHealthStatus>)

    render(<DashboardPage />, { wrapper: Wrapper })

    expect(jest.mocked(useDashboardLockStats)).toHaveBeenLastCalledWith({ enabled })
  })

  it('shows sign-ins and sign-ins by ACR for the last 30 days', () => {
    jest.mocked(useAuthMetricsCharts).mockClear()
    render(<DashboardPage />, { wrapper: Wrapper })

    expect(screen.getByText('Authentication Activity')).toBeInTheDocument()
    expect(screen.getByText('Authentications by ACR')).toBeInTheDocument()

    const { range, metricTypes, enabled } = jest.mocked(useAuthMetricsCharts).mock.lastCall![0]
    expect(enabled).toBe(true)
    expect(metricTypes).toEqual([METRIC_TYPES.AUTH_SUCCESS, METRIC_TYPES.AUTH_FAILURE])
    expect(Math.round((range.endDate.getTime() - range.startDate.getTime()) / 86_400_000)).toBe(30)
  })

  it('draws one line per ACR instead of stacked areas', () => {
    jest.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(800)
    jest.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(300)
    jest.mocked(useAuthMetricsCharts).mockImplementation((options) => ({
      ...defaultAuthMetricsImpl!(options),
      acrSeries: [
        { key: 'acr__basic', label: 'basic', points: [] },
        { key: 'acr__otp', label: 'otp', points: [] },
      ],
      acrRows: [
        { __timestamp: Date.UTC(2026, 11, 16), __label: 'Dec-16', acr__basic: 3, acr__otp: 2 },
        { __timestamp: Date.UTC(2026, 11, 17), __label: 'Dec-17', acr__basic: 1, acr__otp: 4 },
      ],
    }))

    render(<DashboardPage />, { wrapper: Wrapper })

    let card = screen.getByText('Authentications by ACR').parentElement
    while (card && !card.querySelector('.recharts-wrapper')) card = card.parentElement
    expect(card?.querySelectorAll('path.recharts-line-curve')).toHaveLength(2)
    expect(card?.querySelector('path.recharts-area-area')).toBeNull()

    jest.restoreAllMocks()
  })

  it('keeps the page loader up until the sign-in charts first load', () => {
    const { rerender } = render(<DashboardPage />, { wrapper: Wrapper })
    expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument()

    jest.mocked(useAuthMetricsCharts).mockImplementation((options) => ({
      ...defaultAuthMetricsImpl!(options),
      isLoading: true,
    }))
    rerender(<DashboardPage />)

    expect(screen.getByLabelText('Loading')).toBeInTheDocument()
  })

  it('reports a sign-in chart failure with the other dashboard data and retries it', () => {
    const refetch = jest.fn()
    jest.mocked(useAuthMetricsCharts).mockImplementation((options) => ({
      ...defaultAuthMetricsImpl!(options),
      isError: true,
      refetch,
    }))

    render(<DashboardPage />, { wrapper: Wrapper })

    expect(screen.getByRole('alert')).toHaveTextContent('Some dashboard data could not be loaded')
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }))
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('leaves the sign-in charts out and loads nothing without Auth Server read access', () => {
    jest.mocked(useAuthMetricsCharts).mockClear()
    mockUsePermission.mockImplementation((resource: string) => ({
      canRead: resource !== 'authenticationServerConfiguration',
      canWrite: true,
      canDelete: true,
    }))

    render(<DashboardPage />, { wrapper: Wrapper })

    expect(screen.queryByText('Authentication Activity')).not.toBeInTheDocument()
    expect(jest.mocked(useAuthMetricsCharts).mock.lastCall![0].enabled).toBe(false)
  })
})
