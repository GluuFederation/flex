import React from 'react'
import { render, screen, within, fireEvent } from '@testing-library/react'
import { ClientListPage } from 'Plugins/auth-server/components/OidcClients'
import { Provider } from 'react-redux'
import mockClients from '../fixtures/mockClients'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import { combineReducers, configureStore } from '@reduxjs/toolkit'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

jest.mock('Plugins/PluginReducersResolver', () => ({ __esModule: true, default: jest.fn() }))
jest.mock('Plugins/PluginListenersResolver', () => ({ __esModule: true, default: jest.fn() }))

jest.mock('JansConfigApi', () => ({
  useGetOauthOpenidClients: jest.fn(() => ({
    data: { entries: [mockClients[0]], totalEntriesCount: 1 },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: jest.fn(),
  })),
  useDeleteOauthOpenidClientByInum: jest.fn(() => ({
    mutateAsync: jest.fn(),
    isPending: false,
  })),
  useGetOauthScopes: jest.fn(() => ({
    data: { entries: [] },
    isLoading: false,
  })),
  useGetOauthScopesByInum: jest.fn(() => ({
    data: undefined,
    isLoading: false,
  })),
  useGetWebhooksByFeatureId: jest.fn(() => ({
    data: [],
    isLoading: false,
  })),
  getGetOauthOpenidClientsQueryKey: jest.fn(() => ['/api/v1/openid/clients']),
  getGetOauthScopesQueryKey: jest.fn(() => ['/api/v1/scopes']),
  getOauthScopes: jest.fn(() => Promise.resolve({ entries: [] })),
}))

jest.mock('@/cedarling', () => ({
  useCedarling: jest.fn(() => ({
    hasCedarReadPermission: jest.fn(() => true),
    hasCedarWritePermission: jest.fn(() => true),
    hasCedarDeletePermission: jest.fn(() => true),
    checkPermission: jest.fn(() => true),
    authorizeHelper: jest.fn(),
    loading: false,
    error: null,
    initialized: true,
  })),
}))

jest.mock('@/cedarling/utility', () => ({
  ADMIN_UI_RESOURCES: {
    Clients: 'clients',
    Webhooks: 'webhooks',
  },
  CEDAR_RESOURCE_SCOPES: {},
}))

jest.mock('@/cedarling/hooks/useCedarling', () => ({
  useCedarling: jest.fn(() => ({
    hasCedarReadPermission: jest.fn(() => true),
    hasCedarWritePermission: jest.fn(() => true),
    hasCedarDeletePermission: jest.fn(() => true),
    authorizeHelper: jest.fn(),
    loading: false,
    error: null,
    initialized: true,
  })),
}))

jest.mock('@/hooks/useClients', () => ({
  useClients: jest.fn(() => ({
    clients: [mockClients[0]],
    totalCount: 1,
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: jest.fn(),
  })),
}))

jest.mock('Plugins/auth-server/components/OidcClients/hooks', () => ({
  ...jest.requireActual('Plugins/auth-server/components/OidcClients/hooks'),
  useDeleteClient: jest.fn(() => ({
    deleteClient: jest.fn(),
    isDeleting: false,
  })),
}))

const mockNavigateToRoute = jest.fn()
jest.mock('@/helpers/navigation', () => ({
  ...jest.requireActual('@/helpers/navigation'),
  useAppNavigation: () => ({ navigateToRoute: mockNavigateToRoute, navigateBack: jest.fn() }),
}))

let mockSearch = ''
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useLocation: () => ({ search: mockSearch, pathname: '/clients' }),
}))

const { useGetOauthScopes, useGetOauthScopesByInum } = jest.requireMock('JansConfigApi') as {
  useGetOauthScopes: jest.Mock
  useGetOauthScopesByInum: jest.Mock
}

afterEach(() => {
  mockSearch = ''
  useGetOauthScopes.mockImplementation(() => ({ data: { entries: [] }, isLoading: false }))
  useGetOauthScopesByInum.mockImplementation(() => ({ data: undefined, isLoading: false }))
})

const permissions = [
  'https://jans.io/oauth/config/openid/clients.readonly',
  'https://jans.io/oauth/config/openid/clients.write',
  'https://jans.io/oauth/config/openid/clients.delete',
]

const INIT_STATE = {
  permissions,
  userinfo: { inum: 'test-user-inum' },
  hasSession: true,
  config: { clientId: 'test-client-id' },
}

const INIT_CEDAR_STATE = {
  permissions: {},
  loading: false,
  error: null,
  initialized: true,
  isInitializing: false,
}

const store = configureStore({
  reducer: combineReducers({
    authReducer: (state = INIT_STATE) => state,
    cedarPermissions: (state = INIT_CEDAR_STATE) => state,
    webhookReducer: (state = { webhookModal: false }) => state,
    noReducer: (state = {}) => state,
  }),
})

const Wrapper = ({ children }: { children: React.ReactNode }) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return (
    <QueryClientProvider client={queryClient}>
      <AppTestWrapper>
        <Provider store={store}>{children}</Provider>
      </AppTestWrapper>
    </QueryClientProvider>
  )
}

it('Should render the client list page properly', () => {
  const { container } = render(<ClientListPage />, { wrapper: Wrapper })

  const client = mockClients[0]
  if (!client) {
    throw new Error('Test fixture mockClients is empty — at least one client is required')
  }

  expect(screen.getByPlaceholderText(/search/i)).toBeInTheDocument()
  expect(within(container).getAllByText(client.inum).length).toBeGreaterThan(0)
  expect(screen.getByText(client.clientName!)).toBeInTheDocument()
})

it('opens the read-only client page from View and the edit page from Edit', () => {
  render(<ClientListPage />, { wrapper: Wrapper })

  fireEvent.click(screen.getByRole('button', { name: 'View client details' }))
  expect(mockNavigateToRoute).toHaveBeenLastCalledWith('/auth-server/client/view/0008-0DB1')

  fireEvent.click(screen.getByRole('button', { name: 'Edit Client' }))
  expect(mockNavigateToRoute).toHaveBeenLastCalledWith('/auth-server/client/edit/0008-0DB1')
})

it('lists the clients of a scope that is not among the first 100 scopes', () => {
  mockSearch = '?scopeInum=F0C4'
  useGetOauthScopesByInum.mockImplementation(() => ({
    data: { inum: 'F0C4', id: 'openid', clients: [mockClients[0], mockClients[3]] },
    isLoading: false,
  }))

  render(<ClientListPage />, { wrapper: Wrapper })

  expect(useGetOauthScopesByInum).toHaveBeenCalledWith(
    'F0C4',
    { withAssociatedClients: true },
    expect.anything(),
  )
  expect(useGetOauthScopes).toHaveBeenCalledWith({ limit: 100 }, expect.anything())
  expect(screen.getByText('Test Web Client')).toBeInTheDocument()
  expect(screen.getByText('Password Flow Client')).toBeInTheDocument()
})

it('shows a load error with retry instead of an empty list when the scope lookup fails', () => {
  mockSearch = '?scopeInum=F0C4'
  const refetchScope = jest.fn()
  useGetOauthScopesByInum.mockImplementation(() => ({
    data: undefined,
    isLoading: false,
    isError: true,
    refetch: refetchScope,
  }))

  render(<ClientListPage />, { wrapper: Wrapper })

  expect(screen.getByRole('alert')).toHaveTextContent(
    'The clients of this scope could not be loaded.',
  )
  expect(screen.queryByText('No data found')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Try Again' }))
  expect(refetchScope).toHaveBeenCalled()
})

it('does not fill the scope view from the first page of clients when the scope has no clients', () => {
  mockSearch = '?scopeInum=F0C4'
  useGetOauthScopes.mockImplementation(() => ({
    data: { entries: [{ inum: 'F0C4', id: 'openid', dn: 'inum=F0C4,ou=scopes,o=jans' }] },
    isLoading: false,
  }))
  useGetOauthScopesByInum.mockImplementation(() => ({
    data: { inum: 'F0C4', id: 'openid' },
    isLoading: false,
  }))

  render(<ClientListPage />, { wrapper: Wrapper })

  expect(screen.queryByText('Test Web Client')).not.toBeInTheDocument()
})
