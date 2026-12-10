import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import UserClaimsListPage from 'Plugins/user-claims/components/UserClaimsListPage'
import { Provider } from 'react-redux'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import { combineReducers, configureStore } from '@reduxjs/toolkit'
function mockBuildAttributes() {
  return ['givenName', 'emailVerified'].map((name, index) => ({
    name,
    inum: `B4B${index}`,
    displayName: name,
    description: name,
    status: 'ACTIVE',
    editType: 'ADMIN',
    viewType: 'ADMIN',
  }))
}

const attributes = mockBuildAttributes()

jest.mock('Plugins/PluginReducersResolver', () => ({ __esModule: true, default: jest.fn() }))
jest.mock('Plugins/PluginListenersResolver', () => ({ __esModule: true, default: jest.fn() }))

jest.mock('@/cedarling', () => {
  const { ADMIN_UI_RESOURCES, CEDAR_RESOURCE_SCOPES } = jest.requireActual('../cedarTestHelpers')
  return {
    useCedarling: jest.fn(() => ({
      hasCedarReadPermission: jest.fn(() => true),
      hasCedarWritePermission: jest.fn(() => true),
      hasCedarDeletePermission: jest.fn(() => true),
      authorizeHelper: jest.fn(),
    })),
    ADMIN_UI_RESOURCES: ADMIN_UI_RESOURCES,
    CEDAR_RESOURCE_SCOPES: CEDAR_RESOURCE_SCOPES,
  }
})

jest.mock('@/cedarling/utility', () => {
  const { ADMIN_UI_RESOURCES, CEDAR_RESOURCE_SCOPES } = jest.requireActual('../cedarTestHelpers')
  return { ADMIN_UI_RESOURCES, CEDAR_RESOURCE_SCOPES }
})

jest.mock('JansConfigApi', () => ({
  JansAttributeStatus: {
    active: 'active',
    inactive: 'inactive',
    expired: 'expired',
    register: 'register',
  },
  getGetAttributesQueryKey: jest.fn(() => ['/api/v1/attributes']),
}))

jest.mock('Plugins/user-claims/hooks', () => {
  const mockAttributes = mockBuildAttributes()
  return {
    useAttributes: jest.fn(() => ({
      data: {
        entries: mockAttributes,
        totalEntriesCount: mockAttributes.length,
        entriesCount: mockAttributes.length,
      },
      isLoading: false,
      error: null,
    })),
    useDeleteAttribute: jest.fn(() => ({
      mutate: jest.fn(),
      mutateAsync: jest.fn(),
      isPending: false,
    })),
    useMutationEffects: jest.fn(),
    toAttributeList: jest.fn((entries) => entries ?? []),
  }
})

const store = configureStore({
  reducer: combineReducers({
    authReducer: (state = { hasSession: true, permissions: [] }) => state,
    webhookReducer: (
      state = {
        featureWebhooks: [],
        loadingWebhooks: false,
        webhookModal: false,
        triggerWebhookInProgress: false,
      },
    ) => state,
    cedarPermissions: (state = { permissions: [] }) => state,
    noReducer: (state = {}) => state,
  }),
})

const createQueryClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } })

const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={createQueryClient()}>
    <AppTestWrapper>
      <Provider store={store}>{children}</Provider>
    </AppTestWrapper>
  </QueryClientProvider>
)

describe('UserClaimsListPage', () => {
  it('renders the attribute list page with table headers', async () => {
    render(<UserClaimsListPage />, { wrapper: Wrapper })
    const inumElements = await screen.findAllByText(/inum/i)
    expect(inumElements.length).toBeGreaterThanOrEqual(1)
    const displayNameElements = screen.getAllByText(/Display Name/)
    expect(displayNameElements.length).toBeGreaterThanOrEqual(1)
    const statusElements = screen.getAllByText(/Status/)
    expect(statusElements.length).toBeGreaterThanOrEqual(1)
  })

  it('renders attribute data in the table', async () => {
    render(<UserClaimsListPage />, { wrapper: Wrapper })
    const inum = attributes[0].inum
    const displayName = attributes[0].displayName
    expect(await screen.findByText(inum)).toBeInTheDocument()
    expect(screen.getByText(displayName)).toBeInTheDocument()
  })

  it('renders the search toolbar', async () => {
    render(<UserClaimsListPage />, { wrapper: Wrapper })
    await screen.findByText(attributes[0].inum)
    expect(screen.getByPlaceholderText(/search/i)).toBeInTheDocument()
  })

  it('renders add user claim button', async () => {
    render(<UserClaimsListPage />, { wrapper: Wrapper })
    await screen.findByText(attributes[0].inum)
    expect(screen.getByText(/Add User Claim/i)).toBeInTheDocument()
  })

  it('renders action icons for edit, view, and delete', async () => {
    render(<UserClaimsListPage />, { wrapper: Wrapper })
    await screen.findByText(attributes[0].inum)
    expect(screen.getAllByTestId('EditIcon')[0]).toBeInTheDocument()
    expect(screen.getAllByTestId('VisibilityOutlinedIcon')[0]).toBeInTheDocument()
    expect(screen.getAllByTestId('DeleteOutlinedIcon')[0]).toBeInTheDocument()
  })

  it('refetches the claim list on refresh when no filter is set', async () => {
    const queryClient = createQueryClient()
    const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries')
    render(
      <QueryClientProvider client={queryClient}>
        <AppTestWrapper>
          <Provider store={store}>
            <UserClaimsListPage />
          </Provider>
        </AppTestWrapper>
      </QueryClientProvider>,
    )

    fireEvent.click(await screen.findByRole('button', { name: /refresh/i }))

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['/api/v1/attributes'] })
  })
})
