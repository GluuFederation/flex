import type { AppConfiguration4 } from 'JansConfigApi'
import type { JsonValue } from 'Routes/Apps/Gluu/types/common'
import type { FormikProps } from 'formik'

export type LockConfig = AppConfiguration4

export type LockFieldError = string | { key: string; values: Record<string, number> }

export type PatchOperation = {
  op: 'add' | 'replace'
  path: string
  value: JsonValue
}

type NumberInput = number | ''

export type PolicySourceFormValues = {
  enabled: boolean
  policyStoreUri: string
  authorizationToken: string
}

export type TraceBindingFormValues = {
  clientId: string
  evidenceDomainId: string
  allowedProducerIds: string
}

type CedarlingFormValues = {
  enabled: boolean
  logType: string
  logLevel: string
  externalPolicyStoreUri: string
  maxEntries: NumberInput
  policySources: PolicySourceFormValues[]
}

type GrpcFormValues = {
  serverMode: string
  grpcPort: NumberInput
  useTls: boolean
  tlsCertChainFilePath: string
  tlsPrivateKeyFilePath: string
}

type TraceFormValues = {
  enabled: boolean
  defaultEvidenceDomainId: string
  defaultAllowedProducerIds: string
  clientDomainBindings: TraceBindingFormValues[]
  latenessThresholdSeconds: NumberInput
  policyMismatchGraceSeconds: NumberInput
  policyReleaseRetentionDays: NumberInput
  investigationSearchRetentionDays: NumberInput
  evidenceRetentionDays: NumberInput
  investigationMaxPageSize: NumberInput
  restrictHumanIdentityForReadonly: boolean
  maxFutureSkewSeconds: NumberInput
  maxRequestBytes: NumberInput
  maxJsonDepth: NumberInput
  maxStringLength: NumberInput
  maxArrayLength: NumberInput
  maxObjectMembers: NumberInput
  receiptAllocationRetryLimit: NumberInput
  rangeAllocationRetryLimit: NumberInput
  rangeAllocationBackoffMs: NumberInput
  rangeAllocationMaxBackoffMs: NumberInput
  batchIngestEnabled: boolean
  batchVerifyThreads: NumberInput
  postCommitCorrelationThreads: NumberInput
  correlationRetryLimit: NumberInput
  receiptRepairIntervalSeconds: NumberInput
  pendingReceiptTimeoutSeconds: NumberInput
  maxBulkRecords: NumberInput
  maxBulkRequestBytes: NumberInput
  chainRegistrationMode: string
  cryptoProvider: string
}

type MetricAggregationFormValues = {
  enabled: boolean
  runIntervalSeconds: NumberInput
  maxBucketsPerRun: NumberInput
  recomputeHourly: NumberInput
  recomputeDaily: NumberInput
  recomputeWeekly: NumberInput
  recomputeMonthly: NumberInput
  keepHourlyDays: NumberInput
  keepDailyDays: NumberInput
  keepWeeklyDays: NumberInput
  keepMonthlyDays: NumberInput
  leaseSeconds: NumberInput
}

export type JansLockConfigFormValues = {
  baseDN: string
  baseEndpoint: string
  openIdIssuer: string
  clientId: string
  clientPassword: string
  tokenChannels: string
  messageConsumerType: string
  errorReasonEnabled: boolean
  protectionMode: string
  auditPersistenceMode: string
  statEnabled: boolean
  statTimerIntervalInSeconds: NumberInput
  disableJdkLogger: boolean
  disableExternalLoggerConfiguration: boolean
  loggingLevel: string
  loggingLayout: string
  externalLoggerConfiguration: string
  metricReporterEnabled: boolean
  metricReporterInterval: NumberInput
  metricReporterKeepDataDays: NumberInput
  cleanServiceInterval: NumberInput
  cleanServiceBatchChunkSize: NumberInput
  cedarlingConfiguration: CedarlingFormValues
  grpcConfiguration: GrpcFormValues
  traceConfiguration: TraceFormValues
  metricAggregationConfiguration: MetricAggregationFormValues
}

export type LockSectionKey =
  | 'cedarlingConfiguration'
  | 'grpcConfiguration'
  | 'traceConfiguration'
  | 'metricAggregationConfiguration'

export type LockSections = Record<LockSectionKey, boolean>

type FieldKind = 'string' | 'number' | 'boolean' | 'csv'

export type FieldType = 'text' | 'number' | 'select' | 'toggle' | 'password'

export type FieldConfig = {
  name: string
  label: string
  type: FieldType
  readOnly?: boolean
  required?: boolean
  selectOptions?: string[]
  colSize?: number
  placeholder?: string
}

export type LockFieldSpec = {
  path: string
  kind: FieldKind
  label: string
  defaultValue?: boolean | string | number
  readOnly?: boolean
  section?: LockSectionKey
  supportedBy?: string
}

export type LockListKey =
  'cedarlingConfiguration.policySources' | 'traceConfiguration.clientDomainBindings'

export type LockListConfig = {
  name: LockListKey
  title: string
  addLabel: string
  emptyText: string
  fields: FieldConfig[]
  keyFields: readonly string[]
  newItem: PolicySourceFormValues | TraceBindingFormValues
}

export type LockFormSection = {
  id: string
  title: string
  docsUrl?: string
  requires?: LockSectionKey
  fields: FieldConfig[]
  list?: LockListConfig
}

export type JansLockFormClasses = {
  section: string
  docsLink: string
  docsLinkIcon: string
  docsLinkText: string
  docsLinkTitle: string
  docsLinkUrl: string
  fieldsGrid: string
  formLabels: string
  formWithInputs: string
  fieldItem: string
  fieldItemFullWidth: string
  listBox: string
  listHeader: string
  listTitle: string
  listBody: string
  listRow: string
  listRowFields: string
  listRowAction: string
  listEmpty: string
  listActionBtn: string
  listActionIcon: string
}

export type JansLockConfigurationProps = {
  lockConfig?: LockConfig
  onUpdate: (patches: PatchOperation[], userMessage: string) => void
  isLoading?: boolean
  isSubmitting?: boolean
  canWriteLock?: boolean
  classes: JansLockFormClasses
}

export type JansLockFieldRendererProps = {
  config: FieldConfig
  formik: FormikProps<JansLockConfigFormValues>
  fieldItemClass: string
  fieldItemFullWidthClass: string
  viewOnly: boolean
  isLoading?: boolean
}

export type JansLockListEditorProps = {
  config: LockListConfig
  formik: FormikProps<JansLockConfigFormValues>
  classes: JansLockFormClasses
  viewOnly: boolean
  isLoading?: boolean
}
