import { type ReactNode } from 'react'
import { render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import LicenseDetailsPage from '../LicenseDetailsPage'
import AppTestWrapper from '../../Apps/Gluu/Tests/Components/AppTestWrapper'

jest.mock('@/cedarling', () => ({
  useCedarling: () => ({
    hasCedarWritePermission: () => true,
    hasCedarReadPermission: () => true,
    authorizeHelper: jest.fn(),
  }),
}))

jest.mock('@/cedarling/utility', () => {
  const { CEDAR_ACTIONS } = jest.requireActual('@/cedarling/constants')
  return {
    ADMIN_UI_RESOURCES: { License: 'License', Webhooks: 'Webhooks' },
    CEDAR_RESOURCE_SCOPES: {
      License: [{ action: CEDAR_ACTIONS.READ, resourceId: 'License' }],
      Webhooks: [],
    },
  }
})

jest.mock('../../Apps/Gluu/GluuCommitDialog', () => ({
  __esModule: true,
  default: () => null,
}))

const mockLicense = {
  licenseActive: true,
  licenseEnabled: true,
  licenseExpired: false,
  licenseKey: 'TEST_LICENSE_KEY',
  licenseMAUThreshold: 1000,
  licenseType: 'TIME_LIMITED',
  productName: 'Gluu Admin UI',
  validityPeriod: '2022-10-01T00:00Z',
}

jest.mock('../hooks/useLicenseDetails', () => ({
  useLicenseDetails: () => ({
    item: mockLicense,
    loading: false,
    refetch: jest.fn(),
    queryKey: [],
    resetLicense: jest.fn(),
    isResetting: false,
  }),
}))

const store = configureStore({
  reducer: {
    authReducer: (state = { hasSession: true }) => state,
  },
})

const Wrapper = ({ children }: { children: ReactNode }) => (
  <AppTestWrapper>
    <Provider store={store}>{children}</Provider>
  </AppTestWrapper>
)

it('Should render the License details page properly', () => {
  render(<LicenseDetailsPage />, { wrapper: Wrapper })
  const key = mockLicense.licenseKey
  expect(screen.getByText(/Product Name/)).toBeInTheDocument()
  expect(screen.getByText(/License Type/)).toBeInTheDocument()
  expect(screen.getByText(/License Key/)).toBeInTheDocument()
  expect(screen.getByDisplayValue(key)).toBeEnabled()
  expect(screen.getByDisplayValue(key)).toHaveAttribute('readonly')
})

it('does not show the fields the new license API no longer returns', () => {
  render(<LicenseDetailsPage />, { wrapper: Wrapper })
  expect(screen.queryByText(/product ?code/i)).not.toBeInTheDocument()
  expect(screen.queryByText(/customer ?(email|name)/i)).not.toBeInTheDocument()
  expect(screen.queryByText(/company ?name/i)).not.toBeInTheDocument()
})

it('shows a Back button and the Reset License action in the footer', () => {
  render(<LicenseDetailsPage />, { wrapper: Wrapper })
  expect(screen.getByRole('button', { name: /back/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /reset license/i })).toBeEnabled()
})
