import React from 'react'
import { act, render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { combineReducers, configureStore } from '@reduxjs/toolkit'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import JansLock from 'Plugins/jans-lock/components/JansLock'
import { JANS_LOCK_SECTIONS } from 'Plugins/jans-lock/components/constants'

const mockMutate = jest.fn()
const mockTriggerWebhook = jest.fn()
const mockLogAudit = jest.fn()
let mockOnUpdate: ((operations: object[], userMessage: string) => Promise<void>) | undefined

jest.mock('@/utils/AuditLogger', () => ({
  logAuditUserAction: (entry: object) => mockLogAudit(entry),
}))

jest.mock('@/utils/triggerWebhookForFeature', () => ({
  triggerWebhookForFeature: (data: object, feature: string) => mockTriggerWebhook(data, feature),
}))

jest.mock('Plugins/jans-lock/components/JansLockConfiguration', () => {
  const { createElement } = jest.requireActual('react')
  const { default: JansLockConfiguration } = jest.requireActual(
    'Plugins/jans-lock/components/JansLockConfiguration',
  )
  return {
    __esModule: true,
    default: (props: { onUpdate: NonNullable<typeof mockOnUpdate> }) => {
      mockOnUpdate = props.onUpdate
      return createElement(JansLockConfiguration, props)
    },
  }
})

jest.mock('@/cedarling', () => ({
  useCedarling: jest.fn(() => ({
    hasCedarReadPermission: jest.fn(() => true),
    hasCedarWritePermission: jest.fn(() => true),
    authorizeHelper: jest.fn(),
  })),
  ADMIN_UI_RESOURCES: { Lock: 'Lock' },
  CEDAR_RESOURCE_SCOPES: { Lock: ['read', 'write'] },
}))

const mockLockConfig = {
  baseDN: 'ou=lock,o=gluu',
  disableJdkLogger: true,
  loggingLevel: 'INFO',
  loggingLayout: 'text',
  cleanServiceInterval: 60,
  metricReporterEnabled: true,
  metricReporterInterval: 300,
  metricReporterKeepDataDays: 15,
}

jest.mock('JansConfigApi', () => ({
  useGetLockProperties: jest.fn(() => ({
    data: mockLockConfig,
    isLoading: false,
  })),
  usePatchLockProperties: jest.fn(() => ({
    mutateAsync: mockMutate,
    isPending: false,
  })),
  getGetLockPropertiesQueryKey: jest.fn(() => ['lockProperties']),
  useGetWebhooksByFeatureId: jest.fn(() => ({ data: [], isFetching: false, isFetched: true })),
}))

const store = configureStore({
  reducer: combineReducers({
    authReducer: (
      state = {
        permissions: [],
        config: { clientId: 'admin-ui-client' },
        userinfo: { name: 'Admin User', inum: 'user-inum' },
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

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>
    <AppTestWrapper>
      <Provider store={store}>{children}</Provider>
    </AppTestWrapper>
  </QueryClientProvider>
)

describe('JansLock', () => {
  beforeEach(() => {
    mockMutate.mockReset()
    mockTriggerWebhook.mockClear()
    mockLogAudit.mockReset().mockResolvedValue(undefined)
    queryClient.clear()
    jest.requireMock('@/cedarling').useCedarling.mockImplementation(() => ({
      hasCedarReadPermission: jest.fn(() => true),
      hasCedarWritePermission: jest.fn(() => true),
      authorizeHelper: jest.fn(),
    }))
    jest.requireMock('JansConfigApi').useGetLockProperties.mockImplementation(() => ({
      data: mockLockConfig,
      isLoading: false,
    }))
  })

  it('renders without crashing', () => {
    render(
      <Wrapper>
        <JansLock />
      </Wrapper>,
    )

    expect(document.querySelector('form')).toBeInTheDocument()
  })

  it('renders the configuration form with data', () => {
    render(
      <Wrapper>
        <JansLock />
      </Wrapper>,
    )

    const baseDNInput = document.querySelector('input[name="baseDN"]')
    expect(baseDNInput).toBeInTheDocument()
    expect(baseDNInput).toHaveValue('ou=lock,o=gluu')
  })

  it('renders when user has no read permission', () => {
    jest.requireMock('@/cedarling').useCedarling.mockImplementation(() => ({
      hasCedarReadPermission: jest.fn(() => false),
      hasCedarWritePermission: jest.fn(() => false),
      authorizeHelper: jest.fn(),
    }))

    render(
      <Wrapper>
        <JansLock />
      </Wrapper>,
    )

    expect(document.querySelector('[data-testid="MISSING"]')).toBeInTheDocument()
    expect(document.querySelector('input[name="baseDN"]')).not.toBeInTheDocument()
  })

  it.each([
    ['asks the server for the configuration with read permission', true],
    ['asks the server for nothing without read permission', false],
  ])('%s', (_, canRead) => {
    jest.requireMock('@/cedarling').useCedarling.mockImplementation(() => ({
      hasCedarReadPermission: jest.fn(() => canRead),
      hasCedarWritePermission: jest.fn(() => canRead),
      authorizeHelper: jest.fn(),
    }))

    render(
      <Wrapper>
        <JansLock />
      </Wrapper>,
    )

    expect(jest.requireMock('JansConfigApi').useGetLockProperties).toHaveBeenLastCalledWith({
      query: { enabled: canRead },
    })
  })

  it('shows the loader over the form with every tab, so no tab is added after the load', () => {
    jest.requireMock('JansConfigApi').useGetLockProperties.mockImplementation(() => ({
      data: undefined,
      isLoading: true,
    }))

    render(
      <Wrapper>
        <JansLock />
      </Wrapper>,
    )

    expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument()
    expect(document.querySelector('form')).toBeInTheDocument()
    expect(screen.getAllByRole('tab')).toHaveLength(JANS_LOCK_SECTIONS.length)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows no errors and no empty texts until the configuration is loaded', async () => {
    const { useGetLockProperties } = jest.requireMock('JansConfigApi')
    useGetLockProperties.mockImplementation(() => ({ data: undefined, isLoading: true }))
    const { rerender } = render(
      <Wrapper>
        <JansLock />
      </Wrapper>,
    )
    await act(async () => undefined)
    expect(screen.queryByText('This field is required')).not.toBeInTheDocument()
    expect(screen.queryByPlaceholderText('No data available')).not.toBeInTheDocument()

    useGetLockProperties.mockImplementation(() => ({ data: mockLockConfig, isLoading: false }))
    rerender(
      <Wrapper>
        <JansLock />
      </Wrapper>,
    )
    expect(await screen.findAllByText('This field is required')).toHaveLength(3)
    expect(document.querySelector('input[name="clientPassword"]')).toHaveAttribute(
      'placeholder',
      'No data available',
    )
  })

  it('asks for no required field when the configuration fails to load', async () => {
    jest.requireMock('JansConfigApi').useGetLockProperties.mockImplementation(() => ({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('lock config unavailable'),
    }))
    render(
      <Wrapper>
        <JansLock />
      </Wrapper>,
    )
    expect(await screen.findAllByPlaceholderText('No data available')).not.toHaveLength(0)
    expect(screen.queryByText('This field is required')).not.toBeInTheDocument()
  })

  it('renders with empty config', () => {
    const { useGetLockProperties } = jest.requireMock('JansConfigApi')
    useGetLockProperties.mockReturnValueOnce({ data: undefined, isLoading: false })

    render(
      <Wrapper>
        <JansLock />
      </Wrapper>,
    )

    expect(document.querySelector('form')).toBeInTheDocument()
  })

  const PATCHES = [{ op: 'replace', path: '/messageConsumerType', value: 'DISABLED' }]
  const REASON = 'Stop the message consumer'

  it('fires the Lock webhook with the saved config, not the one loaded before the save', async () => {
    const savedConfig = { ...mockLockConfig, messageConsumerType: 'DISABLED' }
    mockMutate.mockResolvedValue(savedConfig)
    render(
      <Wrapper>
        <JansLock />
      </Wrapper>,
    )

    await act(async () => mockOnUpdate?.(PATCHES, REASON))
    expect(mockMutate).toHaveBeenCalledTimes(1)
    expect(mockMutate).toHaveBeenCalledWith({ data: PATCHES })
    expect(mockTriggerWebhook).toHaveBeenCalledWith(savedConfig, 'jans_link_write')
  })

  it('writes one audit entry with the typed reason, the user and the changed settings', async () => {
    mockMutate.mockResolvedValue(mockLockConfig)
    render(
      <Wrapper>
        <JansLock />
      </Wrapper>,
    )

    await act(async () => mockOnUpdate?.(PATCHES, REASON))
    expect(mockLogAudit).toHaveBeenCalledTimes(1)
    expect(mockLogAudit).toHaveBeenCalledWith({
      userinfo: { name: 'Admin User', inum: 'user-inum' },
      action: 'UPDATE',
      resource: 'api-lock-configuration',
      message: REASON,
      modifiedFields: { messageConsumerType: 'DISABLED' },
      performedOn: 'jans-lock',
      client_id: 'admin-ui-client',
    })
  })

  it('writes the audit entry even when the page is left while the save is running', async () => {
    let finishSave: (config: object) => void = () => undefined
    mockMutate.mockImplementation(() => new Promise((resolve) => (finishSave = resolve)))
    const { unmount } = render(
      <Wrapper>
        <JansLock />
      </Wrapper>,
    )

    void mockOnUpdate?.(PATCHES, REASON)
    unmount()
    expect(mockLogAudit).not.toHaveBeenCalled()
    finishSave(mockLockConfig)
    await waitFor(() => expect(mockLogAudit).toHaveBeenCalledTimes(1))
    expect(mockTriggerWebhook).toHaveBeenCalledTimes(1)
  })

  it('writes no audit entry and fires no webhook when the save fails', async () => {
    mockMutate.mockRejectedValue(new Error('save failed'))
    render(
      <Wrapper>
        <JansLock />
      </Wrapper>,
    )

    await act(async () => mockOnUpdate?.(PATCHES, REASON))
    expect(mockLogAudit).not.toHaveBeenCalled()
    expect(mockTriggerWebhook).not.toHaveBeenCalled()
  })

  it('takes over the saved config the server returns', () => {
    render(
      <Wrapper>
        <JansLock />
      </Wrapper>,
    )

    const [{ mutation }] = jest.requireMock('JansConfigApi').usePatchLockProperties.mock.lastCall
    const savedConfig = { ...mockLockConfig, loggingLevel: 'DEBUG' }
    act(() => mutation.onSuccess(savedConfig))

    expect(queryClient.getQueryData(['lockProperties'])).toEqual(savedConfig)
  })

  it.each([
    ['blocks editing when the configuration fails to load', undefined, false],
    ['keeps editing when a refetch fails after a load', mockLockConfig, true],
  ])('%s', (_, data, editable) => {
    jest.requireMock('JansConfigApi').useGetLockProperties.mockImplementation(() => ({
      data,
      isLoading: false,
      isError: true,
      error: new Error('lock config unavailable'),
    }))

    render(
      <Wrapper>
        <JansLock />
      </Wrapper>,
    )

    expect(!!document.querySelector('button[type="submit"]')).toBe(editable)
    expect(document.querySelector('input[name="clientId"]')).toHaveProperty('disabled', !editable)
  })
})
