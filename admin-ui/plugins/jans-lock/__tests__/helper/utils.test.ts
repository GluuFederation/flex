import type { TFunction } from 'i18next'
import {
  buildLockChangedFieldOperations,
  createPatchOperations,
  getLockAuditFields,
  getLockSections,
  getUnsupportedLockFields,
  redactUri,
  transformToFormValues,
} from 'Plugins/jans-lock/helper/utils'
import { JANS_LOCK_LISTS as LISTS } from 'Plugins/jans-lock/components/constants'
import type { JansLockConfigFormValues, LockConfig } from 'Plugins/jans-lock/types'

const liveConfig: LockConfig = {
  baseEndpoint: 'https://lock.example.org/jans-lock/api/v1',
  openIdIssuer: 'https://lock.example.org',
  protectionMode: 'oauth',
  auditPersistenceMode: 'internal',
  cedarlingConfiguration: {
    enabled: true,
    policySources: [
      { enabled: false, authorizationToken: '', policyStoreUri: 'https://a.example.org/store1' },
      { enabled: true, authorizationToken: 'tok', policyStoreUri: 'https://b.example.org/store2' },
      { enabled: true, authorizationToken: '', policyStoreUri: 'https://c.example.org/store3' },
    ],
    logType: 'STD_OUT',
    logLevel: 'INFO',
    externalPolicyStoreUri: '',
    maxEntries: 0,
  },
  grpcConfiguration: { serverMode: 'bridge', grpcPort: 50051, useTls: false },
  traceConfiguration: {
    enabled: true,
    defaultEvidenceDomainId: '',
    clientDomainBindings: [
      { clientId: '2200.abc', evidenceDomainId: 'default', allowedProducerIds: ['*'] },
    ],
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
  clientId: '2200.abc',
  clientPassword: 'encrypted==',
  cleanServiceInterval: 60,
  cleanServiceBatchChunkSize: 10000,
  disableJdkLogger: true,
  loggingLevel: 'INFO',
  loggingLayout: 'text',
  externalLoggerConfiguration: '',
  metricReporterInterval: 300,
  metricReporterKeepDataDays: 15,
  metricReporterEnabled: true,
  statEnabled: true,
  statTimerIntervalInSeconds: 0,
  errorReasonEnabled: false,
}

const upgradedConfig: LockConfig = { ...liveConfig, metricAggregationConfiguration: undefined }

const edit = (
  mutate: (values: JansLockConfigFormValues) => void,
  config: LockConfig = liveConfig,
): JansLockConfigFormValues => {
  const values = transformToFormValues(config)
  mutate(values)
  return values
}

describe('getLockSections', () => {
  it('reports which nested sections the server returned', () => {
    expect(getLockSections(liveConfig)).toEqual({
      cedarlingConfiguration: true,
      grpcConfiguration: true,
      traceConfiguration: true,
      metricAggregationConfiguration: true,
    })
    expect(getLockSections({ grpcConfiguration: {} })).toEqual({
      cedarlingConfiguration: false,
      grpcConfiguration: true,
      traceConfiguration: false,
      metricAggregationConfiguration: false,
    })
  })

  it('has metric aggregation when the server supports it but has not stored it yet', () => {
    expect(getLockSections(upgradedConfig).metricAggregationConfiguration).toBe(true)
  })
})

describe('before the configuration is loaded', () => {
  it('hides no section and no field', () => {
    expect(Object.values(getLockSections(undefined))).toEqual([true, true, true, true])
    expect(getUnsupportedLockFields(undefined).size).toBe(0)
  })

  it('has nothing to save', () => {
    expect(createPatchOperations(transformToFormValues(undefined), undefined)).toEqual([])
  })
})

describe('getUnsupportedLockFields', () => {
  const fullConfig: LockConfig = { ...liveConfig, baseDN: 'ou=lock,o=jans' }

  it('supports every field when the server returns all of them', () => {
    expect(getUnsupportedLockFields(fullConfig).size).toBe(0)
  })

  it('reports Base DN when the server does not return it', () => {
    expect([...getUnsupportedLockFields(liveConfig)]).toEqual(['baseDN'])
  })

  it('keeps optional settings the server leaves out while they are empty', () => {
    const optional = [
      'tokenChannels',
      'cedarlingConfiguration.externalPolicyStoreUri',
      'grpcConfiguration.tlsCertChainFilePath',
      'grpcConfiguration.tlsPrivateKeyFilePath',
      'externalLoggerConfiguration',
    ]
    const unsupported = getUnsupportedLockFields({ grpcConfiguration: { serverMode: 'bridge' } })
    expect(optional.filter((path) => unsupported.has(path))).toEqual([])
  })

  it('reports the TRACE settings an older server does not return', () => {
    const olderTrace = {
      ...liveConfig.traceConfiguration,
      rangeAllocationRetryLimit: undefined,
      batchIngestEnabled: undefined,
    }
    expect([
      ...getUnsupportedLockFields({ ...fullConfig, traceConfiguration: olderTrace }),
    ]).toEqual([
      'traceConfiguration.rangeAllocationRetryLimit',
      'traceConfiguration.batchIngestEnabled',
    ])
  })

  it('reads support for the default producer list from a value the server always returns', () => {
    const path = 'traceConfiguration.defaultAllowedProducerIds'
    expect(liveConfig.traceConfiguration).not.toHaveProperty('defaultAllowedProducerIds')
    expect(getUnsupportedLockFields(liveConfig).has(path)).toBe(false)
    expect(getUnsupportedLockFields({ traceConfiguration: { enabled: true } }).has(path)).toBe(true)
  })
})

describe('transformToFormValues', () => {
  it('maps flat, nested and list values', () => {
    const values = transformToFormValues(liveConfig)

    expect(values.baseEndpoint).toBe('https://lock.example.org/jans-lock/api/v1')
    expect(values.protectionMode).toBe('oauth')
    expect(values.cleanServiceInterval).toBe(60)
    expect(values.cedarlingConfiguration.logType).toBe('STD_OUT')
    expect(values.grpcConfiguration.grpcPort).toBe(50051)
    expect(values.traceConfiguration.maxBulkRecords).toBe(100)
    expect(values.cedarlingConfiguration.policySources).toHaveLength(3)
    expect(values.cedarlingConfiguration.policySources[0]).toEqual({
      enabled: false,
      authorizationToken: '',
      policyStoreUri: 'https://a.example.org/store1',
    })
    expect(values.traceConfiguration.clientDomainBindings).toEqual([
      { clientId: '2200.abc', evidenceDomainId: 'default', allowedProducerIds: '*' },
    ])
  })

  it('keeps the encrypted client password as stored', () => {
    expect(transformToFormValues(liveConfig).clientPassword).toBe('encrypted==')
  })

  it('applies server defaults for missing values', () => {
    const values = transformToFormValues({})

    expect(values.protectionMode).toBe('oauth')
    expect(values.auditPersistenceMode).toBe('internal')
    expect(values.disableJdkLogger).toBe(true)
    expect(values.disableExternalLoggerConfiguration).toBe(true)
    expect(values.traceConfiguration.enabled).toBe(true)
    expect(values.grpcConfiguration.serverMode).toBe('bridge')
    expect(values.cleanServiceInterval).toBe('')
    expect(values.tokenChannels).toBe('')
    expect(values.cedarlingConfiguration.policySources).toEqual([])
  })

  it('joins token channels into a comma-separated string', () => {
    expect(transformToFormValues({ tokenChannels: ['jans_token', 'other'] }).tokenChannels).toBe(
      'jans_token, other',
    )
  })

  it('treats a policy source without an enabled flag as enabled', () => {
    const values = transformToFormValues({
      cedarlingConfiguration: { policySources: [{ policyStoreUri: 'https://x' }] },
    })
    expect(values.cedarlingConfiguration.policySources[0].enabled).toBe(true)
  })
})

describe('createPatchOperations', () => {
  it('returns no operations for an untouched form', () => {
    expect(createPatchOperations(transformToFormValues(liveConfig), liveConfig)).toEqual([])
  })

  it('returns no operations when defaults are shown for missing values', () => {
    const sparse: LockConfig = {
      cedarlingConfiguration: {},
      traceConfiguration: {},
      metricAggregationConfiguration: {},
    }
    expect(createPatchOperations(transformToFormValues(sparse), sparse)).toEqual([])
  })

  it('replaces a changed top-level value', () => {
    const values = edit((v) => {
      v.cleanServiceInterval = 120
      v.protectionMode = 'cedarling'
    })
    expect(createPatchOperations(values, liveConfig)).toEqual([
      { op: 'replace', path: '/protectionMode', value: 'cedarling' },
      { op: 'replace', path: '/cleanServiceInterval', value: 120 },
    ])
  })

  it('patches nested values by their own path', () => {
    const values = edit((v) => {
      v.grpcConfiguration.grpcPort = 50052
      v.traceConfiguration.maxJsonDepth = 16
      v.cedarlingConfiguration.logLevel = 'DEBUG'
    })
    expect(createPatchOperations(values, liveConfig)).toEqual([
      { op: 'replace', path: '/cedarlingConfiguration/logLevel', value: 'DEBUG' },
      { op: 'replace', path: '/grpcConfiguration/grpcPort', value: 50052 },
      { op: 'replace', path: '/traceConfiguration/maxJsonDepth', value: 16 },
    ])
  })

  it('patches the TRACE and metric aggregation settings by their own path', () => {
    const values = edit((v) => {
      v.traceConfiguration.defaultAllowedProducerIds = 'gateway-1, gateway-2'
      v.traceConfiguration.batchVerifyThreads = 4
      v.traceConfiguration.batchIngestEnabled = true
      v.traceConfiguration.evidenceRetentionDays = 365
      v.traceConfiguration.restrictHumanIdentityForReadonly = false
      v.traceConfiguration.chainRegistrationMode = 'FIRST_OBSERVED'
      v.metricAggregationConfiguration.keepHourlyDays = 30
      v.metricAggregationConfiguration.enabled = false
    })
    expect(createPatchOperations(values, liveConfig)).toEqual([
      {
        op: 'add',
        path: '/traceConfiguration/defaultAllowedProducerIds',
        value: ['gateway-1', 'gateway-2'],
      },
      { op: 'replace', path: '/traceConfiguration/evidenceRetentionDays', value: 365 },
      {
        op: 'replace',
        path: '/traceConfiguration/restrictHumanIdentityForReadonly',
        value: false,
      },
      { op: 'replace', path: '/traceConfiguration/batchIngestEnabled', value: true },
      { op: 'replace', path: '/traceConfiguration/batchVerifyThreads', value: 4 },
      {
        op: 'replace',
        path: '/traceConfiguration/chainRegistrationMode',
        value: 'FIRST_OBSERVED',
      },
      { op: 'replace', path: '/metricAggregationConfiguration/enabled', value: false },
      { op: 'replace', path: '/metricAggregationConfiguration/keepHourlyDays', value: 30 },
    ])
  })

  it('adds a value the server did not return', () => {
    const values = edit((v) => {
      v.grpcConfiguration.tlsCertChainFilePath = ' /etc/certs/chain.pem '
      v.tokenChannels = 'jans_token, extra'
    })
    expect(createPatchOperations(values, liveConfig)).toEqual([
      { op: 'add', path: '/tokenChannels', value: ['jans_token', 'extra'] },
      {
        op: 'add',
        path: '/grpcConfiguration/tlsCertChainFilePath',
        value: '/etc/certs/chain.pem',
      },
    ])
  })

  it('shows the server defaults for metric aggregation that is not stored yet', () => {
    const values = transformToFormValues(upgradedConfig)
    expect(values.metricAggregationConfiguration).toEqual(liveConfig.metricAggregationConfiguration)
    expect(createPatchOperations(values, upgradedConfig)).toEqual([])
  })

  it('creates the metric aggregation section before it sets a value in it', () => {
    const values = edit((v) => {
      v.metricAggregationConfiguration.enabled = false
      v.metricAggregationConfiguration.keepDailyDays = 365
    }, upgradedConfig)
    expect(createPatchOperations(values, upgradedConfig)).toEqual([
      { op: 'add', path: '/metricAggregationConfiguration', value: {} },
      { op: 'add', path: '/metricAggregationConfiguration/enabled', value: false },
      { op: 'add', path: '/metricAggregationConfiguration/keepDailyDays', value: 365 },
    ])
  })

  it('never patches read-only fields', () => {
    const values = edit((v) => {
      v.clientPassword = 'plain-text'
      v.baseDN = 'ou=other'
    })
    expect(createPatchOperations(values, liveConfig)).toEqual([])
  })

  it('keeps every policy source and its enabled flag when one URI changes', () => {
    const values = edit((v) => {
      v.cedarlingConfiguration.policySources[1].policyStoreUri = 'https://b.example.org/new'
    })
    expect(createPatchOperations(values, liveConfig)).toEqual([
      {
        op: 'replace',
        path: '/cedarlingConfiguration/policySources',
        value: [
          {
            enabled: false,
            policyStoreUri: 'https://a.example.org/store1',
            authorizationToken: '',
          },
          { enabled: true, policyStoreUri: 'https://b.example.org/new', authorizationToken: 'tok' },
          {
            enabled: true,
            policyStoreUri: 'https://c.example.org/store3',
            authorizationToken: '',
          },
        ],
      },
    ])
  })

  it('sends a disabled policy source as disabled', () => {
    const values = edit((v) => {
      v.cedarlingConfiguration.policySources[2].enabled = false
    })
    const [operation] = createPatchOperations(values, liveConfig)
    const sources = operation.value as Array<{ enabled: boolean }>
    expect(sources.map(({ enabled }) => enabled)).toEqual([false, true, false])
  })

  it('removes a policy source', () => {
    const values = edit((v) => {
      v.cedarlingConfiguration.policySources.splice(0, 1)
    })
    const [operation] = createPatchOperations(values, liveConfig)
    expect(operation.path).toBe('/cedarlingConfiguration/policySources')
    expect(operation.value).toHaveLength(2)
  })

  it('splits allowed producer ids into a list for client bindings', () => {
    const values = edit((v) => {
      v.traceConfiguration.clientDomainBindings.push({
        clientId: 'client-2',
        evidenceDomainId: 'payments',
        allowedProducerIds: 'svc-a, svc-b',
      })
    })
    expect(createPatchOperations(values, liveConfig)).toEqual([
      {
        op: 'replace',
        path: '/traceConfiguration/clientDomainBindings',
        value: [
          { clientId: '2200.abc', evidenceDomainId: 'default', allowedProducerIds: ['*'] },
          {
            clientId: 'client-2',
            evidenceDomainId: 'payments',
            allowedProducerIds: ['svc-a', 'svc-b'],
          },
        ],
      },
    ])
  })

  it('skips sections the server does not have', () => {
    const config: LockConfig = { loggingLevel: 'INFO' }
    const values = edit((v) => {
      v.traceConfiguration.maxJsonDepth = 10
      v.grpcConfiguration.grpcPort = 1234
      v.cedarlingConfiguration.policySources = [
        { enabled: true, policyStoreUri: 'https://x', authorizationToken: '' },
      ]
    }, config)
    expect(createPatchOperations(values, config)).toEqual([])
  })

  it('skips cleared numbers instead of sending null', () => {
    const values = edit((v) => {
      v.metricReporterInterval = ''
    })
    expect(createPatchOperations(values, liveConfig)).toEqual([])
  })

  it('does not patch removed legacy fields', () => {
    const legacy = { ...liveConfig, metricChannel: 'x', pdpType: 'OPA' } as LockConfig
    const operations = createPatchOperations(transformToFormValues(legacy), legacy)
    expect(operations).toEqual([])
  })
})

describe('buildLockChangedFieldOperations', () => {
  const t = ((key: string) => `t:${key}`) as TFunction

  it('labels each patch with its translated field name', () => {
    expect(
      buildLockChangedFieldOperations(
        [
          { op: 'replace', path: '/grpcConfiguration/grpcPort', value: 1 },
          { op: 'replace', path: '/cedarlingConfiguration/policySources', value: [] },
        ],
        t,
        LISTS,
      ),
    ).toEqual([
      { path: 't:fields.lock_grpc_port', value: 1 },
      { path: 't:fields.lock_policy_sources', value: [] },
    ])
  })

  it('gives every list entry its own line and marks what is empty', () => {
    const operations = buildLockChangedFieldOperations(
      [
        {
          op: 'replace',
          path: '/cedarlingConfiguration/policySources',
          value: [
            { enabled: true, policyStoreUri: 'https://a', authorizationToken: 'tok' },
            { enabled: false, policyStoreUri: 'https://b', authorizationToken: '' },
          ],
        },
      ],
      t,
      LISTS,
    )
    const uri = 't:fields.lock_policy_store_uri'
    const token = 't:fields.lock_policy_authorization_token'
    expect(operations).toEqual([
      {
        path: 't:fields.lock_policy_sources 1',
        value: `${uri}: https://a, ${token}: ••••••••, t:fields.enabled: true`,
      },
      {
        path: 't:fields.lock_policy_sources 2',
        value: `${uri}: https://b, ${token}: "", t:fields.enabled: false`,
      },
    ])
  })

  it('leaves out the step that only creates a section', () => {
    expect(
      buildLockChangedFieldOperations(
        [
          { op: 'add', path: '/metricAggregationConfiguration', value: {} },
          { op: 'add', path: '/metricAggregationConfiguration/enabled', value: false },
        ],
        t,
        LISTS,
      ),
    ).toEqual([{ path: 't:fields.lock_metric_aggregation_enabled', value: false }])
  })

  it('falls back to the JSON pointer for unknown paths', () => {
    expect(
      buildLockChangedFieldOperations([{ op: 'add', path: '/unknown', value: 'x' }], t, LISTS),
    ).toEqual([{ path: '/unknown', value: 'x' }])
  })
})

describe('getLockAuditFields', () => {
  it('names every changed setting with its new value and leaves out empty new sections', () => {
    expect(
      getLockAuditFields([
        { op: 'add', path: '/grpcConfiguration', value: {} },
        { op: 'add', path: '/grpcConfiguration/grpcPort', value: 50052 },
        { op: 'replace', path: '/tokenChannels', value: ['jans_token'] },
        { op: 'replace', path: '/disableJdkLogger', value: false },
      ]),
    ).toEqual({
      'grpcConfiguration.grpcPort': 50052,
      'tokenChannels': ['jans_token'],
      'disableJdkLogger': false,
    })
  })

  it('never contains a policy source token or credentials in a policy store URI', () => {
    const fields = getLockAuditFields([
      {
        op: 'replace',
        path: '/cedarlingConfiguration/policySources',
        value: [
          {
            enabled: true,
            policyStoreUri: 'https://user:s3cret@a.example.org/store?sig=s3cret',
            authorizationToken: 's3cret',
          },
          { enabled: false, policyStoreUri: 'https://b.example.org/store', authorizationToken: '' },
        ],
      },
      {
        op: 'add',
        path: '/cedarlingConfiguration/externalPolicyStoreUri',
        value: 'https://c.example.org/store?token=s3cret',
      },
    ])
    expect(JSON.stringify(fields)).not.toContain('s3cret')
    expect(fields).toEqual({
      'cedarlingConfiguration.policySources': [
        {
          enabled: true,
          policyStoreUri: 'https://a.example.org/store',
          authorizationToken: '[REDACTED]',
        },
        { enabled: false, policyStoreUri: 'https://b.example.org/store', authorizationToken: '' },
      ],
      'cedarlingConfiguration.externalPolicyStoreUri': 'https://c.example.org/store',
    })
  })
})

describe('redactUri', () => {
  it.each([
    ['https://user:pass@example.org:8443/a.cjar?token=abc#top', 'https://example.org:8443/a.cjar'],
    ['token=abc', ''],
  ])('reads %s as "%s"', (uri, expected) => {
    expect(redactUri(uri)).toBe(expected)
  })
})
