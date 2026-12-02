import { type ReactNode } from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { useGetAdminuiLicense } from 'JansConfigApi'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { STORAGE_KEYS } from '@/constants'
import AppTestWrapper from '../../../Apps/Gluu/Tests/Components/AppTestWrapper'
import LicenseExpiryNotice from '../LicenseExpiryNotice'

jest.mock('JansConfigApi', () => ({ useGetAdminuiLicense: jest.fn() }))
jest.mock('@/cedarling/hooks/usePermission', () => ({ usePermission: jest.fn() }))
jest.mock('@/cedarling/utility', () => ({ ADMIN_UI_RESOURCES: { License: 'License' } }))

const mockNavigateToRoute = jest.fn()
jest.mock('@/helpers/navigation', () => ({
  ...jest.requireActual('@/helpers/navigation'),
  useAppNavigation: () => ({ navigateToRoute: mockNavigateToRoute }),
}))

const mockedUseLicense = useGetAdminuiLicense as jest.MockedFunction<typeof useGetAdminuiLicense>
const mockedUsePermission = usePermission as jest.MockedFunction<typeof usePermission>

const store = configureStore({
  reducer: { authReducer: (state = { hasSession: true }) => state },
})

const Wrapper = ({ children }: { children: ReactNode }) => (
  <AppTestWrapper>
    <Provider store={store}>{children}</Provider>
  </AppTestWrapper>
)

const withLicense = (data: object | undefined) =>
  mockedUseLicense.mockReturnValue({ data } as ReturnType<typeof useGetAdminuiLicense>)

const renderNotice = () => render(<LicenseExpiryNotice />, { wrapper: Wrapper })

describe('LicenseExpiryNotice', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2027-01-01T10:00:00') })
    jest.clearAllMocks()
    window.sessionStorage.clear()
    mockedUsePermission.mockReturnValue({ canRead: true, canWrite: true } as ReturnType<
      typeof usePermission
    >)
  })

  afterEach(() => jest.useRealTimers())

  it('warns about a license that expires within 7 days', () => {
    withLicense({ validityPeriod: '2027-01-05T00:00:00', licenseExpired: false })
    renderNotice()

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('4 days left')
    expect(alert).toHaveTextContent(/contact the Gluu sales team/i)
  })

  it('shows nothing when more than 7 days are left', () => {
    withLicense({ validityPeriod: '2027-02-01T00:00:00', licenseExpired: false })
    renderNotice()

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows nothing while the license details are not loaded', () => {
    withLicense(undefined)
    renderNotice()

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('does not load the license for a user who cannot read it', () => {
    mockedUsePermission.mockReturnValue({ canRead: false, canWrite: false } as ReturnType<
      typeof usePermission
    >)
    withLicense(undefined)
    renderNotice()

    expect(mockedUseLicense).toHaveBeenCalledWith({ query: { enabled: false } })
  })

  it('opens the license page from the notice', () => {
    withLicense({ validityPeriod: '2027-01-05T00:00:00' })
    renderNotice()

    fireEvent.click(screen.getByRole('button', { name: 'View License' }))

    expect(mockNavigateToRoute).toHaveBeenCalledWith('/home/licenseDetails')
  })

  it('stays hidden for the rest of the session once dismissed', () => {
    withLicense({ validityPeriod: '2027-01-05T00:00:00' })
    const { unmount } = renderNotice()

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(window.sessionStorage.getItem(STORAGE_KEYS.LICENSE_EXPIRY_NOTICE_DISMISSED)).toBe(
      '2027-01-05T00:00:00',
    )
    unmount()
    renderNotice()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows again when the expiry date changes after a dismissal', () => {
    window.sessionStorage.setItem(
      STORAGE_KEYS.LICENSE_EXPIRY_NOTICE_DISMISSED,
      '2026-12-30T00:00:00',
    )
    withLicense({ validityPeriod: '2027-01-05T00:00:00' })
    renderNotice()

    expect(screen.getByRole('alert')).toBeInTheDocument()
  })
})
