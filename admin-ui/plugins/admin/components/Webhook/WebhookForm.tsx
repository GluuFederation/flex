import React, { Suspense, useCallback, useState, useEffect, useMemo, memo } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useFormik } from 'formik'
import { isEqual } from 'lodash-es'
import GluuToggle from 'Routes/Apps/Gluu/GluuToggle'
import { Add, DeleteOutline, InfoOutlined as InfoOutlinedIcon } from '@/components/icons'
import { Form, FormGroup, Input } from 'Components'
import GluuInputRow from 'Routes/Apps/Gluu/GluuInputRow'
import { getFieldPlaceholder } from '@/utils/placeholderUtils'
import GluuSelectRow from 'Routes/Apps/Gluu/GluuSelectRow'
import GluuThemeFormFooter from 'Routes/Apps/Gluu/GluuThemeFormFooter'
import GluuCommitDialog from 'Routes/Apps/Gluu/GluuCommitDialog'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import GluuLabel from 'Routes/Apps/Gluu/GluuLabel'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import GluuInputEditor from 'Routes/Apps/Gluu/GluuInputEditor'
import { GluuButton } from '@/components'
import { useGetAllFeatures, useGetFeaturesByWebhookId } from 'JansConfigApi'
import { useGetWebhook, useCreateWebhookWithAudit, useUpdateWebhookWithAudit } from './hooks'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK } from '@/context/theme/constants'
import { useAppNavigation, ROUTES } from '@/helpers/navigation'
import { logger } from '@/utils/logger'
import { WEBHOOK } from 'Utils/ApiResources'
import { getWebhookValidationSchema } from 'Plugins/admin/helper/validations/webhookValidation'
import { FEATURE_MENUS, WEBHOOK_FIELDS, type ShortcodeFieldName } from './constants'
import {
  buildWebhookInitialValues,
  hasHttpBody,
  HTTP_METHODS,
  isLastHeaderComplete,
} from 'Plugins/admin/helper/webhook'
import shortCodes from 'Plugins/admin/helper/shortCodes.json'
import GluuNoDataText from 'Routes/Apps/Gluu/GluuNoDataText'
import ShortcodePopover from './ShortcodePopover'
import { useStyles as useFormPageStyles } from './styles/WebhookFormPage.style'
import type { GluuCommitDialogOperation } from 'Routes/Apps/Gluu/types'
import type {
  WebhookFormValues,
  CursorPosition,
  AuiFeature,
  ShortCodesConfig,
  HttpHeader,
  WebhookEntry,
  WebhookFormProps,
} from './types'

const toFeatureIds = (features: AuiFeature[]): string[] =>
  features.map((f) => f.auiFeatureId).filter((id): id is string => Boolean(id))

const haveFeaturesChanged = (a: AuiFeature[], b: AuiFeature[]): boolean =>
  !isEqual(toFeatureIds(a), toFeatureIds(b))

const menuRank = (featureId: string): number => {
  const index = FEATURE_MENUS.findIndex(({ feature }) => feature === featureId)
  return index === -1 ? FEATURE_MENUS.length : index
}

const WebhookForm: React.FC<WebhookFormProps> = ({ viewOnly = false }) => {
  const { id } = useParams<{ id?: string }>()
  const { t, i18n } = useTranslation()
  const { navigateBack } = useAppNavigation()

  const { state: themeState } = useTheme()
  const themeColors = useMemo(() => getThemeColor(themeState.theme), [themeState.theme])
  const isDark = themeState.theme === THEME_DARK
  const { classes } = useFormPageStyles({ isDark, themeColors })

  const { webhook: selectedWebhook, isPending: webhookPending } = useGetWebhook(id)
  const {
    data: featuresData,
    status: featuresStatus,
    isFetching: featuresFetching,
  } = useGetAllFeatures()
  const {
    data: webhookFeaturesData,
    status: webhookFeaturesStatus,
    isFetching: webhookFeaturesFetching,
  } = useGetFeaturesByWebhookId(id ?? 'skip', { query: { enabled: Boolean(id) } })

  const featuresLoading = featuresStatus === 'pending' || featuresFetching
  const webhookFeaturesLoading = webhookFeaturesStatus === 'pending' || webhookFeaturesFetching
  const features = useMemo(() => featuresData || [], [featuresData])

  const { createWebhook, isLoading: isCreating } = useCreateWebhookWithAudit({
    onSuccess: () => navigateBack(ROUTES.WEBHOOK_LIST),
  })
  const { updateWebhook, isLoading: isUpdating } = useUpdateWebhookWithAudit({
    onSuccess: () => navigateBack(ROUTES.WEBHOOK_LIST),
  })

  const initialSelectedFeatures = useMemo(() => {
    if (Array.isArray(webhookFeaturesData) && webhookFeaturesData.length > 0) {
      return [webhookFeaturesData[0]]
    }
    return []
  }, [webhookFeaturesData])

  const adminUiFeatureOptions = useMemo(
    () =>
      (Array.isArray(features) ? features : [])
        .map((f: AuiFeature) => {
          const value = f.auiFeatureId ?? ''
          const name = f.displayName ?? value
          const menu = FEATURE_MENUS.find(({ feature }) => feature === value)?.menu
          return { value, label: menu ? `${t(menu)} › ${name}` : name }
        })
        .sort((a, b) => menuRank(a.value) - menuRank(b.value) || a.label.localeCompare(b.label)),
    [features, t],
  )

  const initialFormValues = useMemo(
    () => buildWebhookInitialValues(selectedWebhook),
    [selectedWebhook],
  )

  const [cursorPosition, setCursorPosition] = useState<CursorPosition>({
    url: 0,
    httpRequestBody: 0,
  })
  const [showCommitDialog, setShowCommitDialog] = useState(false)
  const [commitOperations, setCommitOperations] = useState<GluuCommitDialogOperation[]>([])
  const [selectedFeatures, setSelectedFeatures] = useState<AuiFeature[]>(initialSelectedFeatures)
  const [baselineSelectedFeatures, setBaselineSelectedFeatures] =
    useState<AuiFeature[]>(initialSelectedFeatures)
  const [featureError, setFeatureError] = useState<string>('')

  const validationSchema = useMemo(() => getWebhookValidationSchema(t), [t, i18n.language])

  const formik = useFormik<WebhookFormValues>({
    initialValues: initialFormValues,
    enableReinitialize: true,
    validationSchema,
    onSubmit: (values, formikHelpers) => {
      if (!selectedFeatures.length) {
        setFeatureError(t('messages.aui_feature_ids_error'))
        return
      }
      const isInvalid = validatePayload(values, formikHelpers.setFieldError)
      if (isInvalid) return
      if (id) {
        const ops: GluuCommitDialogOperation[] = (
          Object.keys(values) as (keyof WebhookFormValues)[]
        )
          .filter((key) => !isEqual(initialFormValues[key], values[key]))
          .map((key) => {
            const val = values[key]
            return {
              path: key,
              value: Array.isArray(val) ? JSON.stringify(val) : String(val ?? ''),
            }
          })
        if (haveFeaturesChanged(selectedFeatures, baselineSelectedFeatures)) {
          ops.push({
            path: 'auiFeatureIds',
            value: JSON.stringify(
              selectedFeatures
                .map((f) => f.auiFeatureId)
                .filter((fid): fid is string => Boolean(fid)),
            ),
          })
        }
        setCommitOperations(ops)
      } else {
        setCommitOperations([])
      }
      openCommitDialog()
    },
  })

  const {
    values: formikValues,
    resetForm,
    setFieldValue,
    setFieldError,
    dirty: formikDirty,
  } = formik

  const isLoading = isCreating || isUpdating || (Boolean(id) && webhookPending)
  const formLoading = useMemo(() => {
    if (isCreating || isUpdating) return true
    if (id) return webhookPending || webhookFeaturesLoading || !selectedWebhook
    return featuresLoading
  }, [
    id,
    webhookPending,
    webhookFeaturesLoading,
    selectedWebhook,
    featuresLoading,
    isCreating,
    isUpdating,
  ])

  const featureShortcodes = useMemo(
    () =>
      selectedFeatures?.[0]?.auiFeatureId
        ? ((shortCodes as ShortCodesConfig)?.[selectedFeatures[0].auiFeatureId]?.fields ?? [])
        : [],
    [selectedFeatures],
  )

  const isFeatureSelectionChanged = useMemo(
    () => haveFeaturesChanged(selectedFeatures, baselineSelectedFeatures),
    [selectedFeatures, baselineSelectedFeatures],
  )
  const isFormChanged = formikDirty || isFeatureSelectionChanged

  const showBodyEditor = useMemo(
    () => Boolean(formikValues.httpMethod && hasHttpBody(formikValues.httpMethod)),
    [formikValues.httpMethod],
  )

  const headersError = formik.errors.httpHeaders
  const noHeaders = useMemo(
    () => (formikValues.httpHeaders ?? []).length === 0,
    [formikValues.httpHeaders],
  )
  const headersRequiredAndEmpty = useMemo(
    () => hasHttpBody(formikValues.httpMethod) && noHeaders,
    [formikValues.httpMethod, noHeaders],
  )
  const showHeadersError =
    !viewOnly && ((headersError && typeof headersError === 'string') || headersRequiredAndEmpty)
  const headersErrorMessage =
    (typeof headersError === 'string' ? headersError : null) ??
    (headersRequiredAndEmpty ? t('messages.http_headers_required') : '')
  const canAddHeader = useMemo(
    () => isLastHeaderComplete(formikValues.httpHeaders || []),
    [formikValues.httpHeaders],
  )
  const openCommitDialog = useCallback(() => setShowCommitDialog(true), [])
  const closeCommitDialog = useCallback(() => setShowCommitDialog(false), [])

  const validatePayload = useCallback(
    (values: WebhookFormValues, setError: (field: string, message: string) => void) => {
      let hasError = false
      if (values.httpRequestBody) {
        try {
          JSON.parse(values.httpRequestBody)
        } catch {
          hasError = true
          setError(WEBHOOK_FIELDS.HTTP_REQUEST_BODY, t('messages.invalid_json_error'))
        }
      }
      return hasError
    },
    [t],
  )

  const handleFeatureChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) => {
      const featureId = (e.target as HTMLSelectElement).value
      const feature = (Array.isArray(features) ? features : []).find(
        (f: AuiFeature) => (f.auiFeatureId ?? '') === featureId,
      )
      setSelectedFeatures(feature ? [feature] : [])
      if (featureId) setFeatureError('')
    },
    [features],
  )

  const handleCancel = useCallback(() => {
    resetForm({ values: initialFormValues })
    setSelectedFeatures([...baselineSelectedFeatures])
  }, [resetForm, baselineSelectedFeatures, initialFormValues])

  const handleBack = useCallback(() => {
    navigateBack(ROUTES.WEBHOOK_LIST)
  }, [navigateBack])

  const handleSelectShortcode = useCallback(
    (code: string, name: ShortcodeFieldName, withString = false) => {
      if (name === WEBHOOK_FIELDS.URL && !formikValues.url?.trim()) return
      const _code = withString ? '"${' + code + '}"' : '${' + code + '}'
      const currentPosition = cursorPosition[name]
      let value = formikValues[name] || ''
      if (currentPosition >= 0 && value) {
        value = value.slice(0, currentPosition) + _code + value.slice(currentPosition)
      } else if (value) {
        value += _code
      } else {
        value = _code
      }
      setCursorPosition((prev) => ({ ...prev, [name]: currentPosition + _code.length }))
      setFieldValue(name, value)
    },
    [cursorPosition, formikValues.url, formikValues.httpRequestBody, setFieldValue],
  )

  const handleHttpRequestBodyCursorChange = useCallback(
    (value: { cursor: { row: number; column: number; document?: { $lines: string[] } } }) => {
      setTimeout(() => {
        const cursorPos = value.cursor
        const lines = cursorPos?.document?.$lines
        let index = 0
        if (lines) {
          for (let i = 0; i < cursorPos.row; i++) {
            index += lines[i].length + 1
          }
        }
        index += cursorPos.column
        setCursorPosition((prev) => ({ ...prev, httpRequestBody: index }))
      }, 0)
    },
    [],
  )

  const addHeader = useCallback(() => {
    const current = formikValues.httpHeaders || []
    setFieldValue(WEBHOOK_FIELDS.HTTP_HEADERS, [...current, { key: '', value: '' }])
  }, [formikValues.httpHeaders, setFieldValue])

  const removeHeader = useCallback(
    (index: number) => {
      const current = formikValues.httpHeaders || []
      setFieldValue(
        WEBHOOK_FIELDS.HTTP_HEADERS,
        current.filter((_, i) => i !== index),
      )
    },
    [formikValues.httpHeaders, setFieldValue],
  )

  const handleHttpMethodChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) => {
      const method = (e.target as HTMLSelectElement).value
      const currentHeaders = formikValues.httpHeaders ?? []
      formik.setValues({
        ...formikValues,
        httpMethod: method,
        httpHeaders: hasHttpBody(method)
          ? currentHeaders.length === 0
            ? [{ key: '', value: '' }]
            : currentHeaders
          : [],
      })
    },
    [formik.setValues, formikValues],
  )

  const changeHeader = useCallback(
    (index: number, field: keyof HttpHeader, newValue: string) => {
      const current = [...(formikValues.httpHeaders || [])]
      current[index] = { ...current[index], [field]: newValue }
      setFieldValue(WEBHOOK_FIELDS.HTTP_HEADERS, current)
    },
    [formikValues.httpHeaders, setFieldValue],
  )

  const submitForm = useCallback(
    async (userMessage: string) => {
      closeCommitDialog()

      const payload: WebhookEntry = {
        displayName: formikValues.displayName,
        url: formikValues.url,
        httpMethod: formikValues.httpMethod,
        description: formikValues.description,
        jansEnabled: formikValues.jansEnabled,
        httpHeaders:
          formikValues.httpHeaders?.map((header) => ({
            key: header.key || '',
            value: header.value || '',
          })) || [],
        auiFeatureIds:
          selectedFeatures
            ?.map((feature) => feature.auiFeatureId)
            .filter((fid): fid is string => Boolean(fid)) ?? [],
      }

      if (formikValues.httpMethod !== 'GET' && formikValues.httpMethod !== 'DELETE') {
        try {
          payload.httpRequestBody = JSON.parse(formikValues.httpRequestBody)
        } catch {
          setFieldError(WEBHOOK_FIELDS.HTTP_REQUEST_BODY, t('messages.invalid_json_error'))
          return
        }
      }

      try {
        if (id && selectedWebhook) {
          payload.inum = selectedWebhook.inum
          payload.dn = selectedWebhook.dn
          payload.baseDn = selectedWebhook.baseDn
          await updateWebhook(payload, userMessage)
        } else {
          await createWebhook(payload, userMessage)
        }
        resetForm({ values: formikValues })
        setBaselineSelectedFeatures([...selectedFeatures])
      } catch (error) {
        logger.error(
          'Failed to submit webhook form:',
          error instanceof Error ? error : String(error),
        )
      }
    },
    [
      closeCommitDialog,
      formikValues,
      resetForm,
      setFieldError,
      t,
      selectedFeatures,
      id,
      selectedWebhook,
      createWebhook,
      updateWebhook,
    ],
  )

  useEffect(() => {
    setSelectedFeatures(initialSelectedFeatures)
    setBaselineSelectedFeatures(initialSelectedFeatures)
  }, [initialSelectedFeatures])

  useEffect(() => {
    if (Object.keys(formik.errors).length > 0) {
      formik.validateForm()
    }
  }, [i18n.language])

  return (
    <GluuLoader blocking={formLoading}>
      <>
        <div className={classes.alertBox}>
          <InfoOutlinedIcon className={classes.alertIcon} />
          <GluuText variant="p" className={classes.alertText} disableThemeColor>
            {t('messages.webhook_form_description', {
              defaultValue:
                'Configure webhook to receive notifications when specific events occur.',
            })}
          </GluuText>
        </div>
        <Form onSubmit={formik.handleSubmit} className={classes.formSection}>
          <div className={`${classes.fieldsGrid} ${classes.formLabels} ${classes.formWithInputs}`}>
            <div className={classes.fieldItem}>
              <GluuInputRow
                label="fields.webhook_name"
                formik={formik}
                value={formikValues?.displayName}
                lsize={12}
                rsize={12}
                required
                name="displayName"
                doc_category={WEBHOOK}
                doc_entry="webhook_name"
                errorMessage={formik.errors.displayName}
                showError={
                  !!(
                    formik.errors.displayName &&
                    (formik.touched.displayName || formik.submitCount > 0)
                  )
                }
                isDark={isDark}
                disabled={viewOnly}
                placeholder={getFieldPlaceholder(t, 'fields.webhook_name')}
              />
            </div>
            <div className={`${classes.fieldItem} ${classes.extraPaddingTop}`}>
              <GluuSelectRow
                name="auiFeatureIds"
                label="fields.aui_feature_ids"
                formik={{ handleChange: handleFeatureChange }}
                value={selectedFeatures[0]?.auiFeatureId ?? ''}
                values={adminUiFeatureOptions}
                lsize={12}
                rsize={12}
                required
                doc_category={WEBHOOK}
                doc_entry="aui_feature_ids"
                isDark={isDark}
                disabled={viewOnly || featuresLoading}
                showError={!!featureError}
                errorMessage={featureError}
              />
            </div>
            <div className={`${classes.fieldItem} ${classes.urlFieldItem}`}>
              <GluuInputRow
                label="fields.webhook_url"
                formik={formik}
                value={formikValues?.url}
                lsize={12}
                rsize={12}
                required
                name="url"
                doc_category={WEBHOOK}
                doc_entry="url"
                handleChange={(event) => {
                  const target = event.target as HTMLInputElement
                  const currentPosition = target.selectionStart || 0
                  setCursorPosition((prev) => ({ ...prev, url: currentPosition }))
                }}
                onFocus={(event) => {
                  const target = event.target as HTMLInputElement
                  setTimeout(() => {
                    setCursorPosition((prev) => ({
                      ...prev,
                      url: target.selectionStart || 0,
                    }))
                  }, 0)
                }}
                errorMessage={formik.errors.url}
                showError={
                  !!(
                    formik.errors.url &&
                    (formik.touched.url || !!formikValues.url || formik.submitCount > 0)
                  )
                }
                shortcode={
                  viewOnly ? undefined : (
                    <ShortcodePopover
                      codes={featureShortcodes}
                      handleSelectShortcode={(code) =>
                        handleSelectShortcode(code, WEBHOOK_FIELDS.URL)
                      }
                      disabled={!formikValues.url?.trim()}
                    />
                  )
                }
                isDark={isDark}
                disabled={viewOnly}
                placeholder={getFieldPlaceholder(t, 'fields.webhook_url')}
              />
            </div>
            <div className={classes.fieldItem}>
              <GluuSelectRow
                label="fields.http_method"
                formik={{ ...formik, handleChange: handleHttpMethodChange }}
                value={formikValues?.httpMethod}
                values={HTTP_METHODS}
                lsize={12}
                rsize={12}
                required
                name="httpMethod"
                doc_category={WEBHOOK}
                doc_entry="http_method"
                errorMessage={formik.errors.httpMethod}
                showError={
                  !!(
                    formik.errors.httpMethod &&
                    (formik.touched.httpMethod || formik.submitCount > 0)
                  )
                }
                isDark={isDark}
                disabled={viewOnly}
              />
            </div>
            <div className={classes.descriptionEnabledRow}>
              <div className={classes.fieldItem}>
                <GluuInputRow
                  label="fields.description"
                  formik={formik}
                  value={formikValues?.description}
                  lsize={12}
                  rsize={12}
                  name="description"
                  doc_category={WEBHOOK}
                  doc_entry="description"
                  placeholder={t('placeholders.webhook_description')}
                  isDark={isDark}
                  disabled={viewOnly}
                />
              </div>
              <div className={classes.fieldItem}>
                <FormGroup>
                  <GluuLabel
                    label="options.enabled"
                    size={12}
                    doc_category={WEBHOOK}
                    doc_entry="enabled"
                    isDark={isDark}
                  />
                  <GluuToggle
                    id="jansEnabled"
                    name="jansEnabled"
                    formik={formik}
                    value={Boolean(formikValues.jansEnabled)}
                    disabled={viewOnly}
                  />
                </FormGroup>
              </div>
            </div>
            <div className={classes.fieldItemFullWidth}>
              {viewOnly && !(formikValues.httpHeaders || []).length ? (
                <FormGroup>
                  <GluuLabel
                    label="fields.http_headers"
                    size={12}
                    doc_category={WEBHOOK}
                    doc_entry="http_headers"
                    isDark={isDark}
                  />
                  <div className={classes.headersEmptyBox}>
                    <GluuNoDataText />
                  </div>
                </FormGroup>
              ) : (
                <div
                  className={`${classes.headersBox} ${(formikValues.httpHeaders || []).length === 0 ? classes.headersBoxEmpty : ''}`.trim()}
                >
                  <div
                    className={`${classes.headersHeader} ${(formikValues.httpHeaders || []).length === 0 ? classes.headersHeaderEmpty : ''}`.trim()}
                  >
                    <GluuLabel
                      label="fields.http_headers"
                      size={4}
                      allowColon={false}
                      doc_category={WEBHOOK}
                      doc_entry="http_headers"
                      isDark={isDark}
                    />
                    {!viewOnly && (
                      <GluuButton
                        type="button"
                        backgroundColor={themeColors.settings.addPropertyButton.bg}
                        textColor={themeColors.settings.addPropertyButton.text}
                        useOpacityOnHover
                        className={classes.headersActionBtn}
                        onClick={addHeader}
                        disabled={!canAddHeader}
                      >
                        <Add fontSize="small" />
                        {t('actions.add_header')}
                      </GluuButton>
                    )}
                  </div>
                  <div className={classes.headersBody}>
                    {(formikValues.httpHeaders || []).map((header, index) => (
                      <div key={index} className={classes.headersRow}>
                        <Input
                          name={`httpHeaders.${index}.key`}
                          value={header.key || ''}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                            changeHeader(index, 'key', e.target.value)
                          }
                          placeholder={t(
                            viewOnly
                              ? 'messages.no_data_available'
                              : 'placeholders.enter_header_key',
                          )}
                          className={classes.headersInput}
                          autoComplete="off"
                          disabled={viewOnly}
                        />
                        <Input
                          name={`httpHeaders.${index}.value`}
                          value={header.value || ''}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                            changeHeader(index, 'value', e.target.value)
                          }
                          placeholder={t(
                            viewOnly
                              ? 'messages.no_data_available'
                              : 'placeholders.enter_key_value',
                          )}
                          className={classes.headersInput}
                          autoComplete="off"
                          disabled={viewOnly}
                        />
                        {!viewOnly && (
                          <GluuButton
                            type="button"
                            backgroundColor={themeColors.settings.removeButton.bg}
                            textColor={themeColors.settings.removeButton.text}
                            useOpacityOnHover
                            className={classes.headersActionBtn}
                            onClick={() => removeHeader(index)}
                          >
                            <DeleteOutline fontSize="small" />
                            {t('actions.remove')}
                          </GluuButton>
                        )}
                      </div>
                    ))}
                  </div>
                  {showHeadersError && headersErrorMessage && (
                    <div className={classes.headersError}>{headersErrorMessage}</div>
                  )}
                </div>
              )}
            </div>
            {showBodyEditor && (
              <div className={`${classes.fieldItemFullWidth} ${classes.editorTheme}`}>
                <Suspense
                  fallback={
                    <GluuLoader blocking>
                      <div className={classes.editorFallback} />
                    </GluuLoader>
                  }
                >
                  <GluuInputEditor<WebhookFormValues>
                    name="httpRequestBody"
                    language="json"
                    label="fields.http_request_body"
                    lsize={12}
                    rsize={12}
                    required
                    onCursorChange={handleHttpRequestBodyCursorChange}
                    theme={isDark ? 'monokai' : 'xcode'}
                    doc_category={WEBHOOK}
                    doc_entry="http_request_body"
                    formik={formik}
                    value={formikValues?.httpRequestBody}
                    errorMessage={formik.errors.httpRequestBody}
                    showError={
                      !!(
                        formik.errors.httpRequestBody &&
                        (formik.touched.httpRequestBody || formik.submitCount > 0)
                      )
                    }
                    placeholder=""
                    isDark={isDark}
                    readOnly={viewOnly}
                    shortcode={
                      viewOnly ? undefined : (
                        <ShortcodePopover
                          codes={featureShortcodes}
                          buttonWrapperClassName={classes.editorShortcode}
                          handleSelectShortcode={(code) =>
                            handleSelectShortcode(code, WEBHOOK_FIELDS.HTTP_REQUEST_BODY, true)
                          }
                        />
                      )
                    }
                  />
                </Suspense>
              </div>
            )}
          </div>
          {viewOnly ? (
            <GluuThemeFormFooter
              showBack
              onBack={handleBack}
              showCancel={false}
              showApply={false}
            />
          ) : (
            <GluuThemeFormFooter
              showBack
              onBack={handleBack}
              showCancel
              onCancel={handleCancel}
              disableCancel={!isFormChanged}
              showApply
              onApply={formik.handleSubmit}
              disableApply={!isFormChanged || !formik.isValid}
              applyButtonType="button"
              isLoading={isLoading}
            />
          )}
        </Form>
        <GluuCommitDialog
          handler={closeCommitDialog}
          modal={showCommitDialog}
          onAccept={submitForm}
          operations={commitOperations}
        />
      </>
    </GluuLoader>
  )
}

export default memo(WebhookForm)
