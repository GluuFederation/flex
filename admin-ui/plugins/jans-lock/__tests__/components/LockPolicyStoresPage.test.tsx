import React from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Provider } from 'react-redux'
import { Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { combineReducers, configureStore } from '@reduxjs/toolkit'
import { ROUTES } from '@/helpers/navigation'
import { clearViewState } from '@/utils/viewStateCache'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import LockPolicySourcePage from 'Plugins/jans-lock/components/LockPolicySourcePage'
import LockPolicyStoresPage from 'Plugins/jans-lock/components/LockPolicyStoresPage'

const mockPost = jest.fn()
const mockDelete = jest.fn()
const mockRefetch = jest.fn()
const mockAudit = jest.fn()
const mockTriggerWebhook = jest.fn()
const mockGetLockConfig = jest.fn()
let mockIsMobile = false

jest.mock('@mui/material/useMediaQuery', () => ({
  __esModule: true,
  default: () => mockIsMobile,
}))

jest.mock('@/utils/AuditLogger', () => ({
  logAuditUserAction: (params: object) => {
    mockAudit(params)
    return Promise.resolve()
  },
}))

jest.mock('@/utils/triggerWebhookForFeature', () => ({
  triggerWebhookForFeature: (...args: object[]) => mockTriggerWebhook(...args),
}))

jest.mock('@/cedarling', () => ({
  useCedarling: jest.fn(),
  ADMIN_UI_RESOURCES: { Lock: 'Lock' },
  CEDAR_RESOURCE_SCOPES: { Lock: ['read', 'write'] },
}))

jest.mock('JansConfigApi', () => ({
  useGetLockPolicyStores: jest.fn(),
  usePostLockPolicyStore: jest.fn(() => ({ mutateAsync: mockPost, isPending: false })),
  useDeleteLockPolicyStore: jest.fn(() => ({ mutateAsync: mockDelete, isPending: false })),
  getGetLockPolicyStoresQueryKey: jest.fn(() => ['/lock/policy-stores']),
  getGetLockPropertiesQueryKey: jest.fn(() => ['/lock/lockConfig']),
  getGetLockPropertiesQueryOptions: jest.fn(() => ({
    queryKey: ['/lock/lockConfig'],
    queryFn: mockGetLockConfig,
  })),
  useGetWebhooksByFeatureId: jest.fn(() => ({ data: [], isFetching: false, isFetched: true })),
}))

const PAYMENTS = 'https://example.org/stores/payments.cjar?token=secret'
const HR = 'https://example.org/stores/hr.json'
const PLAIN_HTTP = 'http://example.org/stores/old.json'
const COMMIT_MESSAGE = 'reviewed with the team'
const LOCK_CONFIG = { baseEndpoint: 'https://example.org/jans-lock' }

const setSources = (sources: object[], rest: object = {}) =>
  jest.requireMock('JansConfigApi').useGetLockPolicyStores.mockReturnValue({
    data: { sources },
    isFetching: false,
    isError: false,
    refetch: mockRefetch,
    ...rest,
  })

const setPermissions = (read: boolean, write: boolean) =>
  jest.requireMock('@/cedarling').useCedarling.mockReturnValue({
    hasCedarReadPermission: jest.fn(() => read),
    hasCedarWritePermission: jest.fn(() => write),
    authorizeHelper: jest.fn(),
  })

const store = configureStore({
  reducer: combineReducers({
    authReducer: (state = { permissions: [], config: { clientId: 'admin-ui' } }) => state,
    webhookReducer: (state = { webhookModal: false }) => state,
    toastReducer: (
      state: { message: string }[] = [],
      action: { type: string; payload?: object },
    ) =>
      action.type.startsWith('toast/') ? [...state, action.payload as { message: string }] : state,
    noReducer: (state = {}) => state,
  }),
})

const lastToast = () => store.getState().toastReducer.at(-1)

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
const invalidate = jest.spyOn(queryClient, 'invalidateQueries')

const renderPage = (path: string = ROUTES.JANS_LOCK_POLICY_STORES) => {
  window.history.replaceState(null, '', path)
  return render(
    <QueryClientProvider client={queryClient}>
      <AppTestWrapper>
        <Provider store={store}>
          <Routes>
            <Route path={ROUTES.JANS_LOCK_POLICY_STORES} element={<LockPolicyStoresPage />} />
            <Route path={ROUTES.JANS_LOCK_POLICY_STORES_ADD} element={<LockPolicySourcePage />} />
            <Route path={ROUTES.JANS_LOCK_POLICY_STORES_EDIT} element={<LockPolicySourcePage />} />
          </Routes>
        </Provider>
      </AppTestWrapper>
    </QueryClientProvider>,
  )
}

const rowOf = (uri: string) => screen.getByText(uri).closest('tr') as HTMLElement

const confirmWith = async (message: string) => {
  const box = await waitFor(() => {
    const textarea = document.querySelector<HTMLTextAreaElement>('textarea')
    if (!textarea) throw new Error('commit dialog is not open')
    return textarea
  })
  fireEvent.change(box, { target: { value: message } })
  fireEvent.click(screen.getByRole('button', { name: 'Yes' }))
}

const uriInput = () => document.querySelector('input[name="policyStoreUri"]') as HTMLInputElement
const enabledSwitch = () => document.querySelector('input[name="enabled"]') as HTMLInputElement

const openAddPage = () => {
  renderPage()
  fireEvent.click(screen.getByRole('button', { name: 'Add Policy Source' }))
}

const openEditPage = (uri: string) => {
  renderPage()
  fireEvent.click(within(rowOf(uri)).getByRole('button', { name: 'Edit' }))
}

const fillForm = (uri: string) => {
  fireEvent.change(uriInput(), { target: { value: uri } })
  fireEvent.blur(uriInput())
}

const applyForm = async () => {
  const button = screen.getByRole('button', { name: 'Apply' })
  await waitFor(() => expect(button).toBeEnabled())
  fireEvent.click(button)
}

describe('LockPolicyStoresPage', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    queryClient.clear()
    clearViewState()
    mockIsMobile = false
    mockPost.mockResolvedValue({})
    mockDelete.mockResolvedValue(undefined)
    mockGetLockConfig.mockResolvedValue(LOCK_CONFIG)
    setPermissions(true, true)
    setSources([
      { policyStoreUri: PAYMENTS, enabled: true },
      { policyStoreUri: HR, enabled: false },
    ])
  })

  it('lists the sources with their state', () => {
    renderPage()
    expect(within(rowOf(PAYMENTS)).getByText('Yes')).toBeInTheDocument()
    expect(within(rowOf(HR)).getByText('No')).toBeInTheDocument()
  })

  it('does not load or show anything without read permission', () => {
    setPermissions(false, false)
    renderPage()
    expect(screen.queryByText(PAYMENTS)).not.toBeInTheDocument()
    const [options] = jest.requireMock('JansConfigApi').useGetLockPolicyStores.mock.calls[0]
    expect(options.query.enabled).toBe(false)
  })

  it.each([
    ['without write permission', false, false],
    ['on a phone', true, true],
  ])('is view only %s', (_, write, mobile) => {
    setPermissions(true, write)
    mockIsMobile = mobile
    renderPage()
    expect(screen.getByText(PAYMENTS)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add Policy Source' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  })

  it('shows the empty message when the server only has the default empty source', () => {
    setSources([{ enabled: false }])
    renderPage()
    expect(screen.getByText('No policy sources configured')).toBeInTheDocument()
    expect(screen.queryByText('No')).not.toBeInTheDocument()
  })

  it('offers only what the server accepts for a source', () => {
    setSources([{ policyStoreUri: PLAIN_HTTP, enabled: true }])
    renderPage()
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(1)
    expect(within(rowOf(PLAIN_HTTP)).getByRole('button', { name: 'Delete' })).toBeInTheDocument()
  })

  it('registers a new source after the commit message and returns to the list', async () => {
    openAddPage()
    expect(enabledSwitch()).toBeChecked()
    expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled()
    fillForm(' https://example.org/stores/new.cjar ')
    await applyForm()
    await confirmWith(COMMIT_MESSAGE)

    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith({
        data: { policyStoreUri: 'https://example.org/stores/new.cjar', enabled: true },
      }),
    )
    expect(await screen.findByText(PAYMENTS)).toBeInTheDocument()
    expect(window.location.pathname).toBe(ROUTES.JANS_LOCK_POLICY_STORES)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(mockTriggerWebhook).toHaveBeenCalledTimes(1))
    expect(lastToast()).toMatchObject({ type: 'success' })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['/lock/policy-stores'] })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['/lock/lockConfig'] })
    expect(mockAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'CREATE', message: COMMIT_MESSAGE }),
    )
  })

  it.each([
    [HR, 'This policy store URI is already registered'],
    [PLAIN_HTTP, /https/],
  ])('does not accept the URI %s', async (uri, message) => {
    openAddPage()
    fillForm(uri)
    expect(await screen.findByText(message)).toBeVisible()
    expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled()
  })

  it('changes only the state of an existing source and hides its query in the audit log', async () => {
    openEditPage(PAYMENTS)
    expect(uriInput()).toBeDisabled()
    expect(uriInput()).toHaveValue(PAYMENTS)
    expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled()
    fireEvent.click(enabledSwitch())
    await applyForm()
    await confirmWith(COMMIT_MESSAGE)

    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith({ data: { policyStoreUri: PAYMENTS, enabled: false } }),
    )
    expect(mockAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'UPDATE',
        payload: { policyStoreUri: 'https://example.org/stores/payments.cjar', enabled: false },
      }),
    )
  })

  it('puts the saved values back on Cancel', async () => {
    openEditPage(PAYMENTS)
    fireEvent.click(enabledSwitch())
    const cancel = screen.getByRole('button', { name: 'Cancel' })
    await waitFor(() => expect(cancel).toBeEnabled())
    fireEvent.click(cancel)
    await waitFor(() => expect(enabledSwitch()).toBeChecked())
    expect(cancel).toBeDisabled()
  })

  it('keeps the filled form when the commit dialog is closed', async () => {
    openAddPage()
    fillForm('https://example.org/stores/new.cjar')
    await applyForm()
    fireEvent.keyDown(await screen.findByRole('dialog'), { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(uriInput()).toHaveValue('https://example.org/stores/new.cjar')
    expect(mockPost).not.toHaveBeenCalled()
  })

  it('stays on the form with the commit dialog open when saving fails', async () => {
    mockPost.mockRejectedValue({ response: { data: { message: 'URI is not valid' } } })
    openAddPage()
    fillForm('https://example.org/stores/new.cjar')
    await applyForm()
    await confirmWith(COMMIT_MESSAGE)
    await waitFor(() =>
      expect(lastToast()).toMatchObject({ type: 'error', message: 'URI is not valid' }),
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(uriInput()).toHaveValue('https://example.org/stores/new.cjar')
    expect(mockAudit).not.toHaveBeenCalled()
  })

  it('goes to the list when the edit page is opened without a source', async () => {
    renderPage(ROUTES.JANS_LOCK_POLICY_STORES_EDIT)
    expect(await screen.findByText(PAYMENTS)).toBeInTheDocument()
    expect(window.location.pathname).toBe(ROUTES.JANS_LOCK_POLICY_STORES)
  })

  it('has a view only form on a phone', () => {
    mockIsMobile = true
    renderPage(ROUTES.JANS_LOCK_POLICY_STORES_ADD)
    expect(uriInput()).toBeDisabled()
    expect(enabledSwitch()).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Apply' })).not.toBeInTheDocument()
  })

  it('removes a source', async () => {
    renderPage()
    fireEvent.click(within(rowOf(HR)).getByRole('button', { name: 'Delete' }))
    expect(screen.getByRole('dialog')).toHaveTextContent(HR)
    await confirmWith(COMMIT_MESSAGE)
    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith({ params: { policyStoreUri: HR } }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(mockAudit).toHaveBeenCalledWith(expect.objectContaining({ action: 'DELETION' }))
  })

  it('runs the Jans Lock webhooks with the saved configuration', async () => {
    renderPage()
    fireEvent.click(within(rowOf(PAYMENTS)).getByRole('button', { name: 'Delete' }))
    await confirmWith(COMMIT_MESSAGE)
    await waitFor(() =>
      expect(mockTriggerWebhook).toHaveBeenCalledWith(LOCK_CONFIG, 'jans_link_write'),
    )
    const { useGetWebhooksByFeatureId } = jest.requireMock('JansConfigApi')
    expect(useGetWebhooksByFeatureId).toHaveBeenCalledWith('jans_link_write', expect.anything())
  })

  it('lists a source that is stored twice on two rows', () => {
    const logError = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    setSources([
      { policyStoreUri: HR, enabled: true },
      { policyStoreUri: HR, enabled: false },
    ])
    renderPage()
    expect(screen.getAllByText(HR)).toHaveLength(2)
    expect(logError).not.toHaveBeenCalled()
    logError.mockRestore()
  })

  it('keeps the commit dialog open and shows the server message when saving fails', async () => {
    mockDelete.mockRejectedValue({
      response: { data: { message: 'Policy store source is not registered' } },
    })
    renderPage()
    fireEvent.click(within(rowOf(HR)).getByRole('button', { name: 'Delete' }))
    await confirmWith(COMMIT_MESSAGE)
    await waitFor(() =>
      expect(lastToast()).toMatchObject({
        type: 'error',
        message: 'Policy store source is not registered',
      }),
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(mockAudit).not.toHaveBeenCalled()
    expect(mockTriggerWebhook).not.toHaveBeenCalled()
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['/lock/policy-stores'] })
  })

  it('replaces the old rows with the error when a refresh fails', () => {
    setSources([{ policyStoreUri: 'https://example.org/old.cjar', enabled: true }], {
      isError: true,
    })
    renderPage()
    expect(screen.getByRole('button', { name: /retry|try again/i })).toBeInTheDocument()
    expect(screen.queryByText(/old\.cjar/)).not.toBeInTheDocument()
  })

  it('offers a retry when loading fails', () => {
    setSources([], { data: undefined, isError: true })
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /retry|try again/i }))
    expect(mockRefetch).toHaveBeenCalled()
  })
})
