import React from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { combineReducers, configureStore } from '@reduxjs/toolkit'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import WebhookListPage from 'Plugins/admin/components/Webhook/WebhookListPage'
import { useGetAllWebhooks } from 'JansConfigApi'

jest.mock('@/cedarling', () => ({
  useCedarling: jest.fn(() => ({
    hasCedarReadPermission: jest.fn(() => true),
    hasCedarWritePermission: jest.fn(() => true),
    hasCedarDeletePermission: jest.fn(() => true),
    authorizeHelper: jest.fn(),
  })),
  ADMIN_UI_RESOURCES: {
    Security: 'Security',
    Webhooks: 'Webhooks',
    Lock: 'Lock',
    Users: 'Users',
    Attributes: 'Attributes',
  },
  CEDAR_RESOURCE_SCOPES: { Security: [], Webhooks: [], Lock: [], Users: [], Attributes: [] },
}))

jest.mock('@/cedarling/utility', () => ({
  ADMIN_UI_RESOURCES: { Webhooks: 'Webhooks' },
  CEDAR_RESOURCE_SCOPES: { Webhooks: [] },
}))

jest.mock('JansConfigApi', () => ({
  useGetAllWebhooks: jest.fn(() => ({
    data: { entries: [], totalEntriesCount: 0 },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: jest.fn(),
  })),
  getGetAllWebhooksQueryKey: jest.fn(() => ['/admin-ui/webhook']),
  useGetWebhooksByFeatureId: jest.fn(() => ({
    data: [],
    isLoading: false,
    isFetching: false,
    isFetched: true,
  })),
}))

jest.mock('Plugins/admin/components/Webhook/hooks', () => ({
  useDeleteWebhookWithAudit: jest.fn(() => ({
    deleteWebhook: jest.fn(),
    isDeleting: false,
  })),
}))

const store = configureStore({
  reducer: combineReducers({
    authReducer: (state = { permissions: [] }) => state,
    webhookReducer: (
      state = {
        featureWebhooks: [],
        loadingWebhooks: false,
        webhookModal: false,
        triggerWebhookInProgress: false,
      },
    ) => state,
    noReducer: (state = {}) => state,
  }),
})

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
})

const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>
    <AppTestWrapper>
      <Provider store={store}>{children}</Provider>
    </AppTestWrapper>
  </QueryClientProvider>
)

describe('WebhookListPage', () => {
  it('renders the webhook list page with search', async () => {
    render(<WebhookListPage />, { wrapper: Wrapper })
    await waitFor(() =>
      expect(screen.getByRole('heading', { hidden: true })).toHaveTextContent('Webhooks'),
    )
  })

  it('clears the search and refetches every webhook page on refresh', async () => {
    const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries')
    const mockedHook = jest.mocked(useGetAllWebhooks)
    const lastPattern = () => mockedHook.mock.lastCall?.[0]?.pattern
    render(<WebhookListPage />, { wrapper: Wrapper })

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'audit' } })
    await waitFor(() => expect(lastPattern()).toBe('audit'))

    fireEvent.click(screen.getByRole('button', { name: /refresh/i }))

    await waitFor(() => expect(lastPattern()).toBeUndefined())
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['/admin-ui/webhook'] })
  })
})
