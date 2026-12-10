import React from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { combineReducers, configureStore } from '@reduxjs/toolkit'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import JansAssetListPage from 'Plugins/admin/components/Assets/JansAssetListPage'
import { useCedarling } from '@/cedarling'
import { useGetAllAssets } from 'JansConfigApi'

jest.mock('Plugins/PluginReducersResolver', () => ({ __esModule: true, default: jest.fn() }))
jest.mock('Plugins/PluginListenersResolver', () => ({ __esModule: true, default: jest.fn() }))

jest.mock('@/cedarling', () => {
  const { SHARED_CEDAR_CONSTANTS } = jest.requireActual('./assetCedarTestConstants')
  return {
    useCedarling: jest.fn(() => ({
      hasCedarReadPermission: jest.fn(() => true),
      hasCedarWritePermission: jest.fn(() => true),
      hasCedarDeletePermission: jest.fn(() => true),
      authorizeHelper: jest.fn(),
      isLoading: false,
      error: null,
    })),
    ADMIN_UI_RESOURCES: SHARED_CEDAR_CONSTANTS.ADMIN_UI_RESOURCES,
    CEDAR_RESOURCE_SCOPES: SHARED_CEDAR_CONSTANTS.CEDAR_RESOURCE_SCOPES,
  }
})

jest.mock('@/cedarling/utility', () => {
  const { SHARED_CEDAR_CONSTANTS } = jest.requireActual('./assetCedarTestConstants')
  return {
    ADMIN_UI_RESOURCES: SHARED_CEDAR_CONSTANTS.ADMIN_UI_RESOURCES,
    CEDAR_RESOURCE_SCOPES: SHARED_CEDAR_CONSTANTS.CEDAR_RESOURCE_SCOPES,
  }
})

jest.mock('JansConfigApi', () => ({
  useGetAllAssets: jest.fn(() => ({
    data: { entries: [], totalEntriesCount: 0 },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: jest.fn(),
  })),
  getGetAllAssetsQueryKey: jest.fn(() => ['/api/v1/jans-assets']),
  useGetWebhooksByFeatureId: jest.fn(() => ({
    data: [],
    isLoading: false,
    isFetching: false,
    isFetched: true,
  })),
}))

jest.mock('Plugins/admin/components/Assets/hooks', () => ({
  useDeleteAssetWithAudit: jest.fn(() => ({
    deleteAsset: jest.fn(),
    isLoading: false,
  })),
}))

const store = configureStore({
  reducer: combineReducers({
    authReducer: (state = { permissions: [] }) => state,
    assetReducer: (
      state = {
        selectedAsset: {},
      },
    ) => state,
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

describe('JansAssetListPage', () => {
  it('renders the asset list page with search', () => {
    render(<JansAssetListPage />, { wrapper: Wrapper })
    expect(screen.getByText(/Assets/i)).toBeInTheDocument()
  })

  it('renders Add Jans Asset button when user has write permission', () => {
    render(<JansAssetListPage />, { wrapper: Wrapper })
    expect(screen.getByText(/Add Jans Asset/i)).toBeInTheDocument()
  })

  it('does not render Add Jans Asset button when user lacks write permission', () => {
    jest.mocked(useCedarling).mockReturnValue({
      hasCedarReadPermission: jest.fn(() => true),
      hasCedarWritePermission: jest.fn(() => false),
      hasCedarDeletePermission: jest.fn(() => true),
      authorizeHelper: jest.fn(),
    })
    render(<JansAssetListPage />, { wrapper: Wrapper })
    expect(screen.queryByText(/Add Jans Asset/i)).not.toBeInTheDocument()
  })

  it('shows asset details when a row is expanded', () => {
    jest.mocked(useGetAllAssets).mockReturnValue({
      data: {
        entries: [
          {
            inum: 'asset-inum-1',
            fileName: 'mdsTocsFolder',
            filePath: '/etc/jans/conf/fido2/mds/toc',
            service: 'Fido2 MDS',
            level: 0,
            enabled: true,
          },
        ],
        totalEntriesCount: 1,
      },
      isLoading: false,
      isFetching: false,
      refetch: jest.fn(),
    } as Partial<ReturnType<typeof useGetAllAssets>> as ReturnType<typeof useGetAllAssets>)
    render(<JansAssetListPage />, { wrapper: Wrapper })
    expect(screen.queryByText('/etc/jans/conf/fido2/mds/toc')).not.toBeInTheDocument()

    const expandButton = document.querySelector<HTMLButtonElement>('[data-expand-button]')
    if (!expandButton) throw new Error('expand button not rendered')
    fireEvent.click(expandButton)

    expect(screen.getByText('/etc/jans/conf/fido2/mds/toc')).toBeInTheDocument()
    expect(screen.getByText('Fido2 MDS')).toBeInTheDocument()
    expect(screen.getByText('asset-inum-1')).toBeInTheDocument()
  })

  it('clears the search and refetches every asset page on refresh', async () => {
    const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries')
    const lastPattern = () => jest.mocked(useGetAllAssets).mock.lastCall?.[0]?.pattern
    render(<JansAssetListPage />, { wrapper: Wrapper })

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'mds' } })
    await waitFor(() => expect(lastPattern()).toBe('mds'))

    fireEvent.click(screen.getByRole('button', { name: /refresh/i }))

    await waitFor(() => expect(lastPattern()).toBeUndefined())
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['/api/v1/jans-assets'] })
  })

  afterEach(() => {
    jest.mocked(useGetAllAssets).mockReturnValue({
      data: { entries: [], totalEntriesCount: 0 },
      isLoading: false,
      isFetching: false,
      refetch: jest.fn(),
    } as Partial<ReturnType<typeof useGetAllAssets>> as ReturnType<typeof useGetAllAssets>)
    jest.mocked(useCedarling).mockImplementation(() => ({
      hasCedarReadPermission: jest.fn(() => true),
      hasCedarWritePermission: jest.fn(() => true),
      hasCedarDeletePermission: jest.fn(() => true),
      authorizeHelper: jest.fn(),
      isLoading: false,
      error: null,
    }))
  })
})
