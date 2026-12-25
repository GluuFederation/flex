import * as Yup from 'yup'
import type { ObjectShape } from 'yup'
import type { TFunction } from 'i18next'
import type { LockSectionKey, LockSections } from '../types'
import { jansLockConstants } from './constants'

const EVIDENCE_DOMAIN_ID_PATTERN = /^[A-Za-z0-9._:-]{1,64}$/

const isValidUrl = (value: string | undefined): boolean => {
  if (!value?.trim()) return true
  try {
    const url = new URL(value.trim())
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

const emptyStringToNull = (value: number | null, original: string | number) =>
  original === '' ? null : value

const ALL_SECTIONS: LockSections = {
  cedarlingConfiguration: true,
  grpcConfiguration: true,
  traceConfiguration: true,
  metricAggregationConfiguration: true,
}

const NO_UNSUPPORTED_FIELDS: ReadonlySet<string> = new Set()

export const getLockValidationSchema = (
  t: TFunction,
  sections: LockSections = ALL_SECTIONS,
  unsupportedFields: ReadonlySet<string> = NO_UNSUPPORTED_FIELDS,
) => {
  const supportedFields = (section: LockSectionKey, shape: ObjectShape) =>
    Yup.object(
      Object.fromEntries(
        Object.entries(shape).filter(([key]) => !unsupportedFields.has(`${section}.${key}`)),
      ),
    )
  const integer = (min?: number, max?: number) => {
    const schema = Yup.number()
      .transform(emptyStringToNull)
      .nullable()
      .required(t('messages.lock_field_required'))
      .typeError(t('messages.lock_field_integer'))
      .integer(t('messages.lock_field_integer'))
    const atLeast =
      min === undefined ? schema : schema.min(min, t('messages.lock_field_min', { min }))
    return max === undefined ? atLeast : atLeast.max(max, t('messages.lock_field_max', { max }))
  }
  const url = () => Yup.string().test('valid-url', t('messages.lock_url_invalid'), isValidUrl)
  const required = () => Yup.string().trim().required(t('messages.lock_field_required'))
  const requiredUrl = () => required().test('valid-url', t('messages.lock_url_invalid'), isValidUrl)
  const requiredWhen = (key: string, is: string | boolean) =>
    Yup.string().when(key, {
      is,
      then: (schema) => schema.trim().required(t('messages.lock_field_required')),
    })
  const domainId = () =>
    Yup.string()
      .trim()
      .matches(EVIDENCE_DOMAIN_ID_PATTERN, {
        message: t('messages.lock_trace_domain_id_invalid'),
        excludeEmptyString: true,
      })

  const cedarling = Yup.object({
    externalPolicyStoreUri: url(),
    maxEntries: integer(0),
    policySources: Yup.array().of(
      Yup.object({
        enabled: Yup.boolean(),
        policyStoreUri: requiredWhen('enabled', true).test(
          'valid-url',
          t('messages.lock_url_invalid'),
          isValidUrl,
        ),
      }),
    ),
  })

  const grpc = Yup.object({
    serverMode: Yup.string(),
    grpcPort: integer(1, jansLockConstants.MAX_PORT),
    tlsCertChainFilePath: requiredWhen('serverMode', 'tls_server'),
    tlsPrivateKeyFilePath: requiredWhen('serverMode', 'tls_server'),
  })

  const trace = supportedFields('traceConfiguration', {
    defaultEvidenceDomainId: domainId(),
    latenessThresholdSeconds: integer(1),
    policyMismatchGraceSeconds: integer(0),
    policyReleaseRetentionDays: integer(1),
    maxFutureSkewSeconds: integer(1),
    maxRequestBytes: integer(1),
    maxJsonDepth: integer(1),
    maxStringLength: integer(1),
    maxArrayLength: integer(1),
    maxObjectMembers: integer(1),
    receiptAllocationRetryLimit: integer(1),
    rangeAllocationRetryLimit: integer(1),
    rangeAllocationBackoffMs: integer(0),
    rangeAllocationMaxBackoffMs: integer(1),
    batchVerifyThreads: integer(0, jansLockConstants.MAX_TRACE_THREADS),
    postCommitCorrelationThreads: integer(0, jansLockConstants.MAX_TRACE_THREADS),
    correlationRetryLimit: integer(1),
    receiptRepairIntervalSeconds: integer(1),
    pendingReceiptTimeoutSeconds: integer(1),
    maxBulkRecords: integer(1),
    maxBulkRequestBytes: integer(1),
    clientDomainBindings: Yup.array().of(
      Yup.object({
        clientId: required(),
        evidenceDomainId: domainId().required(t('messages.lock_field_required')),
      }),
    ),
  })

  const metricAggregation = Yup.object({
    runIntervalSeconds: integer(1),
    maxBucketsPerRun: integer(1),
    recomputeHourly: integer(1),
    recomputeDaily: integer(1),
    recomputeWeekly: integer(1),
    recomputeMonthly: integer(1),
    keepHourlyDays: integer(1),
    keepDailyDays: integer(1),
    keepWeeklyDays: integer(1),
    keepMonthlyDays: integer(1),
    leaseSeconds: integer(1),
  })

  return Yup.object({
    baseEndpoint: requiredUrl(),
    openIdIssuer: requiredUrl(),
    clientId: required(),
    statTimerIntervalInSeconds: integer(),
    metricReporterInterval: integer(0),
    metricReporterKeepDataDays: integer(0),
    cleanServiceInterval: integer(1),
    cleanServiceBatchChunkSize: integer(1),
    ...(sections.cedarlingConfiguration ? { cedarlingConfiguration: cedarling } : {}),
    ...(sections.grpcConfiguration ? { grpcConfiguration: grpc } : {}),
    ...(sections.traceConfiguration ? { traceConfiguration: trace } : {}),
    ...(sections.metricAggregationConfiguration
      ? { metricAggregationConfiguration: metricAggregation }
      : {}),
  })
}
