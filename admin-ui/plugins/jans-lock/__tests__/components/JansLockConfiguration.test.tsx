import React from 'react'
import { act, render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { Provider } from 'react-redux'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { combineReducers, configureStore } from '@reduxjs/toolkit'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import JansLockConfiguration from 'Plugins/jans-lock/components/JansLockConfiguration'
import type { JansLockFormClasses, LockConfig } from 'Plugins/jans-lock/types'
import i18n from '@/i18n'
import { EXTERNAL_LINKS, LANG_CODES } from '@/constants'
import { clearViewState } from '@/utils/viewStateCache'

jest.mock('@/cedarling', () => ({
  useCedarling: jest.fn(() => ({
    hasCedarReadPermission: jest.fn(() => true),
    hasCedarWritePermission: jest.fn(() => true),
    authorizeHelper: jest.fn(),
  })),
  ADMIN_UI_RESOURCES: { Lock: 'Lock', Webhooks: 'Webhooks' },
  CEDAR_RESOURCE_SCOPES: { Lock: [], Webhooks: [] },
}))

jest.mock('@/cedarling/utility', () => ({
  ADMIN_UI_RESOURCES: { Lock: 'Lock', Webhooks: 'Webhooks' },
  CEDAR_RESOURCE_SCOPES: { Lock: [], Webhooks: [] },
}))

jest.mock('JansConfigApi', () => ({
  useGetWebhooksByFeatureId: jest.fn(() => ({ data: [], isFetching: false, isFetched: true })),
}))

const mockRenderedFields: string[] = []

jest.mock('Routes/Apps/Gluu/GluuInputRow', () => {
  const { default: GluuInputRow } = jest.requireActual('Routes/Apps/Gluu/GluuInputRow')
  return {
    __esModule: true,
    default: (props: { name: string }) => {
      mockRenderedFields.push(props.name)
      return <GluuInputRow {...props} />
    },
  }
})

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

const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AppTestWrapper>
      <Provider store={store}>{children}</Provider>
    </AppTestWrapper>
  </QueryClientProvider>
)

const classes = new Proxy({} as JansLockFormClasses, {
  get: (_target, key) => String(key),
})

const OLDER_TRACE_LIMITS = {
  latenessThresholdSeconds: 300,
  maxRequestBytes: 262144,
  maxJsonDepth: 32,
  maxStringLength: 8192,
  maxArrayLength: 256,
  maxObjectMembers: 256,
  receiptAllocationRetryLimit: 8,
  receiptRepairIntervalSeconds: 300,
  pendingReceiptTimeoutSeconds: 120,
  maxBulkRecords: 100,
  maxBulkRequestBytes: 4194304,
}

const lockConfig: LockConfig = {
  baseEndpoint: 'https://lock.example.org/jans-lock/api/v1',
  openIdIssuer: 'https://lock.example.org',
  protectionMode: 'oauth',
  auditPersistenceMode: 'internal',
  clientId: '2200.abc',
  clientPassword: 'encrypted==',
  loggingLevel: 'INFO',
  cleanServiceInterval: 60,
  cleanServiceBatchChunkSize: 10000,
  metricReporterInterval: 300,
  metricReporterKeepDataDays: 15,
  statTimerIntervalInSeconds: 0,
  cedarlingConfiguration: {
    enabled: true,
    logType: 'STD_OUT',
    logLevel: 'INFO',
    maxEntries: 0,
    policySources: [
      { enabled: false, policyStoreUri: 'https://a.example.org/store', authorizationToken: '' },
    ],
  },
  grpcConfiguration: { serverMode: 'bridge', grpcPort: 50051, useTls: false },
  traceConfiguration: {
    enabled: true,
    clientDomainBindings: [
      { clientId: '2200.abc', evidenceDomainId: 'default', allowedProducerIds: ['*'] },
    ],
    ...OLDER_TRACE_LIMITS,
    policyMismatchGraceSeconds: 300,
    policyReleaseRetentionDays: 30,
    investigationSearchRetentionDays: 90,
    evidenceRetentionDays: 0,
    investigationMaxPageSize: 1000,
    maxFutureSkewSeconds: 300,
    rangeAllocationRetryLimit: 32,
    rangeAllocationBackoffMs: 5,
    rangeAllocationMaxBackoffMs: 250,
    batchIngestEnabled: false,
    restrictHumanIdentityForReadonly: true,
    batchVerifyThreads: 0,
    postCommitCorrelationThreads: 0,
    correlationRetryLimit: 3,
    chainRegistrationMode: 'PRE_REGISTERED',
    cryptoProvider: 'JAVA',
  },
  metricAggregationConfiguration: {
    enabled: true,
    runIntervalSeconds: 300,
    maxBucketsPerRun: 48,
    recomputeHourly: 2,
    recomputeDaily: 1,
    recomputeWeekly: 1,
    recomputeMonthly: 1,
    keepHourlyDays: 90,
    keepDailyDays: 730,
    keepWeeklyDays: 1825,
    keepMonthlyDays: 3650,
    leaseSeconds: 600,
  },
}

const onUpdate = jest.fn()

const form = (props: { lockConfig?: LockConfig; canWriteLock?: boolean } = {}) => (
  <JansLockConfiguration
    lockConfig={props.lockConfig ?? lockConfig}
    onUpdate={onUpdate}
    canWriteLock={props.canWriteLock ?? true}
    classes={classes}
  />
)

const renderForm = (props?: Parameters<typeof form>[0]) => render(form(props), { wrapper: Wrapper })

const field = (name: string) => document.querySelector(`[name="${name}"]`) as HTMLInputElement
const applyButton = () => document.querySelector('button[type="submit"]') as HTMLButtonElement
const tab = (title: RegExp) => screen.getByRole('tab', { name: title })
const openTab = (title: RegExp) => {
  fireEvent.click(tab(title))
  return screen.getByRole('tabpanel', { name: title })
}

describe('JansLockConfiguration', () => {
  beforeEach(() => {
    onUpdate.mockClear()
    clearViewState()
  })

  it('shows a tab for every section the server returned', () => {
    renderForm()
    expect(screen.getAllByRole('tab').map(({ textContent }) => textContent)).toEqual([
      'General',
      'Protection & Audit',
      'Cedarling',
      'gRPC',
      'TRACE',
      'Logging',
      'Metrics & Statistics',
      'Metric Aggregation',
      'Clean Service',
    ])
  })

  it('opens on General and shows one section at a time', () => {
    renderForm()
    expect(screen.getByRole('tabpanel', { name: /general/i })).toBeVisible()
    expect(field('baseEndpoint')).toBeVisible()
    expect(field('traceConfiguration.maxJsonDepth')).toBeNull()

    openTab(/trace/i)
    expect(field('traceConfiguration.maxJsonDepth')).toBeVisible()
    expect(field('baseEndpoint')).toBeNull()
  })

  it('links to the documentation only on the General tab', () => {
    renderForm()
    const [general, ...others] = screen.getAllByRole('tab')
    fireEvent.click(general)
    const link = screen.getByRole('link', { name: /lock configuration documentation/i })
    expect(link).toHaveAttribute('href', EXTERNAL_LINKS.LOCK_CONFIG_DOCS)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    others.forEach((item) => {
      fireEvent.click(item)
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
    })
  })

  it('keeps the values of a tab when another tab is opened', async () => {
    renderForm()
    fireEvent.change(field('clientId'), { target: { value: '2200.xyz' } })
    openTab(/grpc/i)
    await waitFor(() => expect(applyButton()).toBeEnabled())
    openTab(/general/i)
    expect(field('clientId')).toHaveValue('2200.xyz')
  })

  it('keeps Apply disabled on every tab while one tab has an invalid value', async () => {
    renderForm()
    openTab(/grpc/i)
    fireEvent.change(field('grpcConfiguration.grpcPort'), { target: { value: '70000' } })
    expect(await screen.findByText('Must be at most 65535')).toBeInTheDocument()
    openTab(/logging/i)
    expect(applyButton()).toBeDisabled()
    expect(screen.queryByText(/fix the errors/i)).not.toBeInTheDocument()

    openTab(/grpc/i)
    expect(screen.getByText('Must be at most 65535')).toBeInTheDocument()
    fireEvent.change(field('grpcConfiguration.grpcPort'), { target: { value: '50052' } })
    await waitFor(() => expect(applyButton()).toBeEnabled())
    expect(screen.queryByText('Must be at most 65535')).not.toBeInTheDocument()
  })

  it.each([
    [
      /general/i,
      'baseEndpoint',
      'lock',
      'Enter a valid http(s) URL',
      'Saisissez une URL http(s) valide',
    ],
    [/clean/i, 'cleanServiceInterval', '0', 'Must be at least 1', 'Doit être au moins 1'],
  ])(
    'shows an open message of %s in the language the user picks',
    async (title, name, value, en, fr) => {
      renderForm()
      openTab(title)
      fireEvent.change(field(name), { target: { value } })
      expect(await screen.findByText(en)).toBeInTheDocument()
      try {
        await act(() => i18n.changeLanguage(LANG_CODES.FR))

        expect(screen.getByText(fr)).toBeInTheDocument()
        expect(field(name)).toHaveDisplayValue(value)
      } finally {
        await act(() => i18n.changeLanguage(LANG_CODES.EN))
      }
    },
  )

  it('comes back to the tab that was open once the settings are loaded', () => {
    const { unmount } = renderForm()
    openTab(/trace/i)
    unmount()

    const { rerender } = renderForm({ lockConfig: {} })
    expect(screen.queryByRole('tab', { name: /trace/i })).toBeNull()
    rerender(form())
    expect(tab(/trace/i)).toHaveAttribute('aria-selected', 'true')
  })

  it('hides sections the server did not return', () => {
    renderForm({ lockConfig: { ...lockConfig, traceConfiguration: undefined } })
    expect(screen.queryByRole('tab', { name: /trace/i })).toBeNull()
    expect(tab(/logging/i)).toBeInTheDocument()
  })

  it('shows the TRACE and metric aggregation settings', () => {
    renderForm()
    openTab(/trace/i)
    expect(field('traceConfiguration.defaultAllowedProducerIds')).toBeVisible()
    expect(field('traceConfiguration.policyMismatchGraceSeconds')).toHaveValue(300)
    expect(field('traceConfiguration.investigationSearchRetentionDays')).toHaveValue(90)
    expect(field('traceConfiguration.evidenceRetentionDays')).toHaveValue(0)
    expect(field('traceConfiguration.investigationMaxPageSize')).toHaveValue(1000)
    expect(field('traceConfiguration.chainRegistrationMode')).toHaveValue('PRE_REGISTERED')
    expect(field('traceConfiguration.batchIngestEnabled')).not.toBeChecked()
    expect(field('traceConfiguration.restrictHumanIdentityForReadonly')).toBeChecked()
    openTab(/metric aggregation/i)
    expect(field('metricAggregationConfiguration.keepMonthlyDays')).toHaveValue(3650)
    expect(field('metricAggregationConfiguration.enabled')).toBeChecked()
  })

  it('shows the metric aggregation defaults when the server has not stored the section', async () => {
    renderForm({ lockConfig: { ...lockConfig, metricAggregationConfiguration: undefined } })
    openTab(/metric aggregation/i)
    expect(field('metricAggregationConfiguration.keepDailyDays')).toHaveValue(730)
    await waitFor(() => expect(applyButton()).toBeDisabled())
    fireEvent.click(field('metricAggregationConfiguration.enabled'))
    await waitFor(() => expect(applyButton()).toBeEnabled())
  })

  it('offers an empty choice only while a setting has no value', () => {
    renderForm({ lockConfig: { ...lockConfig, loggingLevel: undefined } })
    const emptyChoice = (name: string) => field(name).querySelector('option[value=""]')
    openTab(/trace/i)
    expect(emptyChoice('traceConfiguration.cryptoProvider')).toBeNull()
    openTab(/protection/i)
    expect(emptyChoice('protectionMode')).toBeNull()
    openTab(/logging/i)
    expect(emptyChoice('loggingLevel')).toBeInTheDocument()
  })

  it('hides the settings an older server does not return and can still save', async () => {
    renderForm({
      lockConfig: {
        ...lockConfig,
        traceConfiguration: { enabled: true, ...OLDER_TRACE_LIMITS },
        metricAggregationConfiguration: undefined,
      },
    })
    openTab(/trace/i)
    expect(field('traceConfiguration.maxJsonDepth')).toBeVisible()
    expect(field('traceConfiguration.defaultAllowedProducerIds')).toBeNull()
    expect(field('traceConfiguration.maxFutureSkewSeconds')).toBeNull()
    expect(field('traceConfiguration.investigationSearchRetentionDays')).toBeNull()
    expect(field('traceConfiguration.evidenceRetentionDays')).toBeNull()
    expect(field('traceConfiguration.restrictHumanIdentityForReadonly')).toBeNull()
    expect(field('traceConfiguration.investigationMaxPageSize')).toBeNull()
    expect(field('traceConfiguration.cryptoProvider')).toBeNull()
    expect(screen.queryByRole('tab', { name: /metric aggregation/i })).toBeNull()

    openTab(/grpc/i)
    fireEvent.change(field('grpcConfiguration.grpcPort'), { target: { value: '50052' } })
    await waitFor(() => expect(applyButton()).toBeEnabled())
  })

  it('does not render removed legacy fields', () => {
    renderForm()
    screen.getAllByRole('tab').forEach((item) => {
      fireEvent.click(item)
      ;['metricChannel', 'pdpType', 'policiesJsonUris', 'policiesZipUris'].forEach((name) =>
        expect(field(name)).toBeNull(),
      )
    })
  })

  it('shows loaded values, including list rows', () => {
    renderForm()
    openTab(/grpc/i)
    expect(field('grpcConfiguration.grpcPort')).toHaveValue(50051)
    openTab(/cedarling/i)
    expect(field('cedarlingConfiguration.policySources.0.policyStoreUri')).toHaveValue(
      'https://a.example.org/store',
    )
    expect(field('cedarlingConfiguration.policySources.0.enabled')).not.toBeChecked()
    openTab(/trace/i)
    expect(field('traceConfiguration.clientDomainBindings.0.allowedProducerIds')).toHaveValue('*')
  })

  it('shows Base DN only when the server returns it', () => {
    const { rerender } = renderForm()
    expect(field('baseDN')).not.toBeInTheDocument()

    rerender(form({ lockConfig: { ...lockConfig, baseDN: 'ou=lock,o=jans' } }))
    expect(field('baseDN')).toHaveValue('ou=lock,o=jans')
  })

  it('asks to type Token Channels when the server does not return a value', () => {
    renderForm()
    expect(field('tokenChannels')).toHaveValue('')
    expect(field('tokenChannels')).toBeEnabled()
    expect(field('tokenChannels')).toHaveAttribute(
      'placeholder',
      'Type token channels, separated by commas',
    )
  })

  it('says there is no data for empty Token Channels without write access', () => {
    renderForm({ canWriteLock: false })
    expect(field('tokenChannels')).toBeDisabled()
    expect(field('tokenChannels')).toHaveAttribute('placeholder', 'No data available')
  })

  it('keeps the client password and base DN read-only', () => {
    renderForm({ lockConfig: { ...lockConfig, baseDN: 'ou=lock,o=jans' } })
    expect(field('clientPassword')).toBeDisabled()
    expect(field('clientPassword')).toHaveAttribute('type', 'password')
    expect(field('baseDN')).toBeDisabled()
  })

  it('keeps apply disabled until something changes', async () => {
    renderForm()
    await waitFor(() => expect(applyButton()).toBeDisabled())
    openTab(/grpc/i)
    fireEvent.change(field('grpcConfiguration.grpcPort'), { target: { value: '50052' } })
    await waitFor(() => expect(applyButton()).toBeEnabled())
  })

  it('can cancel after a number is cleared', async () => {
    renderForm()
    const cancelButton = screen.getByRole('button', { name: /cancel/i })
    expect(cancelButton).toBeDisabled()
    openTab(/grpc/i)
    fireEvent.change(field('grpcConfiguration.grpcPort'), { target: { value: '' } })
    await waitFor(() => expect(cancelButton).toBeEnabled())
    expect(applyButton()).toBeDisabled()

    fireEvent.click(cancelButton)
    await waitFor(() => expect(field('grpcConfiguration.grpcPort')).toHaveValue(50051))
    expect(cancelButton).toBeDisabled()
  })

  it.each([
    ['clientId', /general/i],
    ['cedarlingConfiguration.policySources.0.policyStoreUri', /cedarling/i],
  ])('re-renders only %s while it is edited', async (name, title) => {
    renderForm()
    openTab(title)
    mockRenderedFields.length = 0
    fireEvent.change(field(name), { target: { value: 'https://b.example.org/store' } })
    await waitFor(() => expect(applyButton()).toBeEnabled())
    expect(new Set(mockRenderedFields)).toEqual(new Set([name]))
  })

  it('keeps apply disabled while a value is invalid', async () => {
    renderForm()
    openTab(/grpc/i)
    fireEvent.change(field('grpcConfiguration.grpcPort'), { target: { value: '70000' } })
    await waitFor(() => expect(applyButton()).toBeDisabled())
  })

  it('accepts an empty disabled policy source until it is enabled', async () => {
    renderForm({
      lockConfig: {
        ...lockConfig,
        cedarlingConfiguration: {
          ...lockConfig.cedarlingConfiguration,
          policySources: [{ enabled: false, policyStoreUri: '', authorizationToken: '' }],
        },
      },
    })
    openTab(/grpc/i)
    fireEvent.change(field('grpcConfiguration.grpcPort'), { target: { value: '50052' } })
    await waitFor(() => expect(applyButton()).toBeEnabled())
    openTab(/cedarling/i)
    fireEvent.click(field('cedarlingConfiguration.policySources.0.enabled'))
    await waitFor(() => expect(applyButton()).toBeDisabled())
  })

  it('marks required fields and explains an invalid evidence domain id', async () => {
    renderForm()
    expect(screen.getAllByText('*')).toHaveLength(3)
    openTab(/trace/i)
    fireEvent.change(field('traceConfiguration.clientDomainBindings.0.evidenceDomainId'), {
      target: { value: 'my domain' },
    })
    expect(await screen.findByText(/1–64 letters, digits/)).toBeInTheDocument()
    await waitFor(() => expect(applyButton()).toBeDisabled())
  })

  it('adds and removes policy source rows', async () => {
    renderForm()
    const cedarling = openTab(/cedarling/i)
    fireEvent.click(within(cedarling).getByRole('button', { name: /add policy source/i }))
    await waitFor(() =>
      expect(field('cedarlingConfiguration.policySources.1.policyStoreUri')).toBeInTheDocument(),
    )
    expect(field('cedarlingConfiguration.policySources.1.enabled')).toBeChecked()

    fireEvent.click(within(cedarling).getAllByRole('button', { name: /remove/i })[0])
    await waitFor(() =>
      expect(field('cedarlingConfiguration.policySources.1.policyStoreUri')).toBeNull(),
    )
  })

  it('hides the tokens again when a policy source is removed', async () => {
    const sources = ['a', 'b'].map((name) => ({
      enabled: true,
      policyStoreUri: `https://${name}.example.org/store`,
      authorizationToken: `token-${name}`,
    }))
    renderForm({
      lockConfig: {
        ...lockConfig,
        cedarlingConfiguration: { ...lockConfig.cedarlingConfiguration, policySources: sources },
      },
    })
    const cedarling = openTab(/cedarling/i)
    const token = () => field('cedarlingConfiguration.policySources.0.authorizationToken')
    fireEvent.click(token().parentElement?.querySelector('button') as HTMLButtonElement)
    expect(token()).toHaveAttribute('type', 'text')

    fireEvent.click(within(cedarling).getAllByRole('button', { name: /remove/i })[0])
    await waitFor(() => expect(token()).toHaveValue('token-b'))
    expect(token()).toHaveAttribute('type', 'password')
  })

  it('adds a policy source only when the ones above have a valid URI', async () => {
    renderForm()
    const cedarling = openTab(/cedarling/i)
    const uri = 'cedarlingConfiguration.policySources.1.policyStoreUri'
    const addButton = () => within(cedarling).getByRole('button', { name: /add policy source/i })
    expect(addButton()).toBeEnabled()

    fireEvent.click(addButton())
    await waitFor(() => expect(addButton()).toBeDisabled())
    fireEvent.change(field(uri), { target: { value: 'not a url' } })
    expect(await screen.findByText('Enter a valid http(s) URL')).toBeInTheDocument()
    expect(addButton()).toBeDisabled()
    fireEvent.change(field(uri), { target: { value: 'https://b.example.org/store' } })
    await waitFor(() => expect(addButton()).toBeEnabled())
  })

  it.each([
    [/cedarling/i, /add policy source/i, 'cedarlingConfiguration.policySources.1.policyStoreUri'],
    [/trace/i, /add client binding/i, 'traceConfiguration.clientDomainBindings.1.clientId'],
  ])('puts the cursor in the first field of a new row on %s', async (title, name, firstField) => {
    renderForm()
    const panel = openTab(title)
    expect(document.body).toHaveFocus()
    fireEvent.click(within(panel).getByRole('button', { name }))
    await waitFor(() => expect(field(firstField)).toHaveFocus())

    field(firstField).blur()
    fireEvent.click(within(panel).getAllByRole('button', { name: /remove/i })[1])
    await waitFor(() => expect(field(firstField)).toBeNull())
    expect(document.body).toHaveFocus()
  })

  it('does not add a policy source below an empty one that is turned off', () => {
    renderForm({
      lockConfig: {
        ...lockConfig,
        cedarlingConfiguration: {
          ...lockConfig.cedarlingConfiguration,
          policySources: [{ enabled: false }],
        },
      },
    })
    const cedarling = openTab(/cedarling/i)
    const addButton = () => within(cedarling).getByRole('button', { name: /add policy source/i })
    expect(addButton()).toBeDisabled()
    fireEvent.click(within(cedarling).getByRole('button', { name: /remove/i }))
    expect(addButton()).toBeEnabled()
  })

  it('adds a client binding only when the ones above have a client and a domain', async () => {
    renderForm()
    const trace = openTab(/trace/i)
    const binding = 'traceConfiguration.clientDomainBindings.1'
    const addButton = () => within(trace).getByRole('button', { name: /add client binding/i })
    expect(addButton()).toBeEnabled()

    fireEvent.click(addButton())
    await waitFor(() => expect(addButton()).toBeDisabled())
    fireEvent.change(field(`${binding}.clientId`), { target: { value: '2200.xyz' } })
    expect(addButton()).toBeDisabled()
    fireEvent.change(field(`${binding}.evidenceDomainId`), { target: { value: 'tenant-2' } })
    await waitFor(() => expect(addButton()).toBeEnabled())
  })

  it('hides list and form controls in read-only mode', () => {
    renderForm({ canWriteLock: false })
    openTab(/cedarling/i)
    expect(screen.queryByRole('button', { name: /add policy source/i })).toBeNull()
    openTab(/trace/i)
    expect(screen.queryByRole('button', { name: /add client binding/i })).toBeNull()
    openTab(/grpc/i)
    expect(field('grpcConfiguration.grpcPort')).toBeDisabled()
    expect(applyButton()).toBeNull()
  })

  it('sends only the changed paths after the commit dialog', async () => {
    renderForm()
    openTab(/grpc/i)
    fireEvent.change(field('grpcConfiguration.grpcPort'), { target: { value: '50052' } })
    openTab(/cedarling/i)
    fireEvent.click(field('cedarlingConfiguration.policySources.0.enabled'))
    await waitFor(() => expect(applyButton()).toBeEnabled())

    fireEvent.click(applyButton())
    await waitFor(() => expect(document.querySelector('textarea')).toBeInTheDocument())
    const message = document.querySelector('textarea') as HTMLTextAreaElement
    fireEvent.change(message, { target: { value: 'Update Lock gRPC port and policy source' } })
    fireEvent.click(screen.getByRole('button', { name: /^yes$/i }))

    await waitFor(() => expect(onUpdate).toHaveBeenCalledTimes(1))
    expect(onUpdate).toHaveBeenCalledWith(
      [
        {
          op: 'replace',
          path: '/grpcConfiguration/grpcPort',
          value: 50052,
        },
        {
          op: 'replace',
          path: '/cedarlingConfiguration/policySources',
          value: [
            {
              enabled: true,
              policyStoreUri: 'https://a.example.org/store',
              authorizationToken: '',
            },
          ],
        },
      ],
      'Update Lock gRPC port and policy source',
    )
  })

  it('lists changed policy sources and client bindings in words, without the token', async () => {
    renderForm()
    openTab(/cedarling/i)
    fireEvent.change(field('cedarlingConfiguration.policySources.0.authorizationToken'), {
      target: { value: 'secret-token' },
    })
    openTab(/trace/i)
    fireEvent.change(field('traceConfiguration.clientDomainBindings.0.allowedProducerIds'), {
      target: { value: 'a, b' },
    })
    await waitFor(() => expect(applyButton()).toBeEnabled())
    fireEvent.click(applyButton())

    const dialog = within(await screen.findByRole('dialog'))
    expect(dialog.getByText('Policy Sources 1')).toBeInTheDocument()
    expect(
      dialog.getByText(
        'Policy Store URI: https://a.example.org/store, Authorization Token: ••••••••, Enabled: false',
      ),
    ).toBeInTheDocument()
    expect(dialog.getByText('Client Domain Bindings 1')).toBeInTheDocument()
    expect(
      dialog.getByText(
        'Client Id: 2200.abc, Evidence Domain ID: default, Allowed Producer IDs: a, b',
      ),
    ).toBeInTheDocument()
    expect(dialog.queryByText(/secret-token/)).not.toBeInTheDocument()
  })
})
