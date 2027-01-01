import { useState, useEffect, useCallback, useMemo } from 'react'
import useMediaQuery from '@mui/material/useMediaQuery'
import { Form, FormGroup } from 'Components'
import GluuToggle from 'Routes/Apps/Gluu/GluuToggle'
import GluuInputRow from 'Routes/Apps/Gluu/GluuInputRow'
import { getFieldPlaceholder } from '@/utils/placeholderUtils'
import GluuSelectRow from 'Routes/Apps/Gluu/GluuSelectRow'
import GluuLabel from 'Routes/Apps/Gluu/GluuLabel'
import GluuCommitDialog from 'Routes/Apps/Gluu/GluuCommitDialog'
import GluuThemeFormFooter from 'Routes/Apps/Gluu/GluuThemeFormFooter'
import GluuTooltip from 'Routes/Apps/Gluu/GluuTooltip'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import { GluuButton } from '@/components/GluuButton'
import { useFormik, type FormikErrors } from 'formik'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK } from '@/context/theme/constants'
import { useAppDispatch, useAppSelector } from '@/redux/hooks'
import { adminUiFeatures, OPACITY, MOBILE_MEDIA_QUERY } from '@/constants'
import { putConfigWorker } from 'Redux/features/authSlice'
import { updateToast } from 'Redux/features/toastSlice'
import { SmtpFormValues, SmtpFormProps } from 'Plugins/smtp/types'
import { trimObjectStrings } from 'Utils/Util'
import {
  smtpConstants,
  transformToFormValues,
  toSmtpConfiguration,
  getSmtpValidationSchema,
  buildSmtpChangedFieldOperations,
} from 'Plugins/smtp/helper'
import { BUTTON_STYLES, getButtonColors } from 'Routes/Apps/Gluu/styles/GluuThemeFormFooter.style'
import { useStyles } from './styles/SmtpFormPage.style'
import { useAppNavigation, ROUTES } from '@/helpers/navigation'

const SmtpForm = (props: Readonly<SmtpFormProps>) => {
  const {
    item,
    handleSubmit,
    allowSmtpKeystoreEdit,
    onTestSmtp,
    formikRef,
    readOnly,
    testButtonEnabled,
    isSubmitting = false,
  } = props
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const { navigateBack } = useAppNavigation()
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
  // Mobile is a view-only layout, so treat it as read-only for every
  // control, handler and commit path, not just for action visibility.
  const isReadOnly = readOnly || isMobile
  const { state: themeState } = useTheme()
  const { themeColors, isDark } = useMemo(
    () => ({
      themeColors: getThemeColor(themeState.theme),
      isDark: themeState.theme === THEME_DARK,
    }),
    [themeState.theme],
  )
  const { classes } = useStyles({ isDark, themeColors })
  const buttonColors = useMemo(() => getButtonColors(themeState.theme), [themeState.theme])
  const footerButtonStyle = useMemo(
    () => ({
      minHeight: BUTTON_STYLES.height,
      padding: `${BUTTON_STYLES.paddingY}px ${BUTTON_STYLES.paddingX}px`,
      borderRadius: BUTTON_STYLES.borderRadius,
      fontSize: BUTTON_STYLES.fontSize,
      fontWeight: BUTTON_STYLES.fontWeight,
      letterSpacing: BUTTON_STYLES.letterSpacing,
    }),
    [],
  )

  const [modal, setModal] = useState(false)

  // Entering read-only (e.g. resizing to mobile) discards any in-flight commit,
  // so the conditionally rendered dialog cannot restore stale state on return.
  useEffect(() => {
    if (isReadOnly) {
      setModal(false)
    }
  }, [isReadOnly])
  const [commitOperations, setCommitOperations] = useState<
    ReturnType<typeof buildSmtpChangedFieldOperations>
  >([])

  const loadingConfig = useAppSelector((state) => state.authReducer?.loadingConfig)
  const [optimisticKeystoreEdit, setOptimisticKeystoreEdit] = useState(allowSmtpKeystoreEdit)

  useEffect(() => {
    if (!loadingConfig) {
      setOptimisticKeystoreEdit(allowSmtpKeystoreEdit)
    }
  }, [allowSmtpKeystoreEdit, loadingConfig])

  const toggle = useCallback(() => {
    if (isReadOnly) return
    setModal((prev) => !prev)
  }, [isReadOnly])

  const initialValues: SmtpFormValues = useMemo(() => transformToFormValues(item), [item])
  const smtpValidationSchema = useMemo(() => getSmtpValidationSchema(t), [t])

  const formik = useFormik<SmtpFormValues>({
    initialValues,
    onSubmit: (_values, { setSubmitting }) => {
      setSubmitting(false)
      if (isReadOnly) return
      setCommitOperations(buildSmtpChangedFieldOperations(initialValues, formik.values, t))
      toggle()
    },
    validationSchema: smtpValidationSchema,
    validateOnMount: true,
    enableReinitialize: true,
  })

  const visibleErrors: FormikErrors<SmtpFormValues> = isReadOnly ? {} : formik.errors

  const handleApply = useCallback(() => {
    formik.handleSubmit()
  }, [formik])

  useEffect(() => {
    if (formikRef) {
      formikRef.current = formik
    }
  }, [formik, formikRef])

  const handleCancel = useCallback(() => {
    formik.resetForm()
  }, [formik])

  const handleNavigateBack = useCallback(() => {
    navigateBack(ROUTES.HOME_DASHBOARD)
  }, [navigateBack])

  const submitForm = useCallback(
    async (userMessage: string) => {
      if (isReadOnly) return
      const errors = await formik.validateForm()
      if (Object.keys(errors).length > 0) {
        const touched: Record<string, boolean> = {}
        for (const k of Object.keys(errors)) {
          touched[k] = true
        }
        formik.setTouched(touched)
        dispatch(updateToast(true, 'error', t('messages.mandatory_fields_required')))
        return
      }
      const { smtp_authentication_account_password, key_store_password, ...rest } = formik.values
      const trimmedRest = trimObjectStrings(
        rest as Record<string, string | number | boolean>,
      ) as Omit<SmtpFormValues, 'smtp_authentication_account_password' | 'key_store_password'>
      const trimmedValues: SmtpFormValues = {
        ...trimmedRest,
        smtp_authentication_account_password,
        key_store_password,
      }
      handleSubmit(toSmtpConfiguration(trimmedValues), userMessage)
    },
    [isReadOnly, formik, handleSubmit, t, dispatch],
  )

  const testSmtpConfig = useCallback(() => {
    if (isReadOnly) return
    if (formik.isValid) {
      onTestSmtp({
        sign: true,
        subject: t('messages.smtp_test_subject'),
        message: t('messages.smtp_test_message'),
      })
    } else {
      dispatch(updateToast(true, 'error', t('messages.mandatory_fields_required')))
    }
  }, [isReadOnly, formik.isValid, onTestSmtp, t, dispatch])

  const keystoreTooltip = useCallback(
    (fieldLabel: string) =>
      !optimisticKeystoreEdit
        ? t('messages.keystore_field_disabled_named', { field: t(fieldLabel) })
        : '',
    [optimisticKeystoreEdit, t],
  )

  const connectProtectionOptions = useMemo(
    () =>
      Object.values(smtpConstants.CONNECT_PROTECTION).map((v) => ({
        value: v,
        label: v,
      })),
    [],
  )

  return (
    <>
      {!isReadOnly && !optimisticKeystoreEdit && (
        <>
          <GluuTooltip
            tooltipOnly
            doc_entry="keystoreDisabled-key_store"
            content={keystoreTooltip('fields.key_store')}
            place="bottom"
            offset={20}
          />
          <GluuTooltip
            tooltipOnly
            doc_entry="keystoreDisabled-key_store_password"
            content={keystoreTooltip('fields.key_store_password')}
            place="bottom"
            offset={20}
          />
          <GluuTooltip
            tooltipOnly
            doc_entry="keystoreDisabled-key_store_alias"
            content={keystoreTooltip('fields.key_store_alias')}
            place="bottom"
            offset={20}
          />
          <GluuTooltip
            tooltipOnly
            doc_entry="keystoreDisabled-signing_algorithm"
            content={keystoreTooltip('fields.signing_algorithm')}
            place="bottom"
            offset={20}
          />
        </>
      )}
      <Form
        onSubmit={(e) => {
          e.preventDefault()
          formik.handleSubmit()
        }}
        className={classes.formSection}
      >
        <div className={`${classes.fieldsGrid} ${classes.formLabels} ${classes.formWithInputs}`}>
          <div className={classes.fieldItem}>
            <GluuInputRow
              label="fields.smtp_host"
              name="host"
              value={formik.values.host || ''}
              formik={formik}
              lsize={12}
              rsize={12}
              showError={!!visibleErrors.host}
              errorMessage={visibleErrors.host as string}
              required
              disabled={isReadOnly}
              isDark={isDark}
              doc_category={smtpConstants.DOC_CATEGORY}
              doc_entry="host"
              placeholder={getFieldPlaceholder(t, 'fields.smtp_host')}
            />
          </div>
          <div className={classes.fieldItem}>
            <GluuInputRow
              label="fields.smtp_port"
              name="port"
              value={formik.values.port || ''}
              formik={formik}
              lsize={12}
              rsize={12}
              showError={!!visibleErrors.port}
              errorMessage={visibleErrors.port as string}
              type="number"
              required
              disabled={isReadOnly}
              isDark={isDark}
              doc_category={smtpConstants.DOC_CATEGORY}
              doc_entry="port"
              placeholder={getFieldPlaceholder(t, 'fields.smtp_port')}
            />
          </div>

          <div className={classes.fieldItem}>
            <GluuSelectRow
              label="fields.connect_protection"
              name="connect_protection"
              value={formik.values.connect_protection || ''}
              values={connectProtectionOptions}
              formik={formik}
              lsize={12}
              rsize={12}
              showError={!!visibleErrors.connect_protection}
              errorMessage={visibleErrors.connect_protection as string}
              required
              disabled={isReadOnly}
              isDark={isDark}
              doc_category={smtpConstants.DOC_CATEGORY}
              doc_entry="connect_protection"
            />
          </div>
          <div className={classes.fieldItem}>
            <GluuInputRow
              label="fields.from_name"
              name="from_name"
              value={formik.values.from_name || ''}
              formik={formik}
              lsize={12}
              rsize={12}
              showError={!!visibleErrors.from_name}
              errorMessage={visibleErrors.from_name as string}
              required
              disabled={isReadOnly}
              isDark={isDark}
              doc_category={smtpConstants.DOC_CATEGORY}
              doc_entry="from_name"
              placeholder={getFieldPlaceholder(t, 'fields.from_name')}
            />
          </div>

          <div className={classes.fieldItem}>
            <GluuInputRow
              label="fields.from_email_address"
              name="from_email_address"
              value={formik.values.from_email_address || ''}
              formik={formik}
              lsize={12}
              rsize={12}
              showError={!!visibleErrors.from_email_address}
              errorMessage={visibleErrors.from_email_address as string}
              required
              disabled={isReadOnly}
              isDark={isDark}
              doc_category={smtpConstants.DOC_CATEGORY}
              doc_entry="from_email_address"
              placeholder={getFieldPlaceholder(t, 'fields.from_email_address')}
            />
          </div>
          <div className={`${classes.fieldItem} ${classes.fieldItemRelative}`}>
            <GluuInputRow
              label="fields.key_store"
              name="key_store"
              value={formik.values.key_store || ''}
              formik={formik}
              lsize={12}
              rsize={12}
              showError={!!visibleErrors.key_store}
              errorMessage={visibleErrors.key_store as string}
              disabled={isReadOnly || !optimisticKeystoreEdit}
              isDark={isDark}
              doc_category={smtpConstants.DOC_CATEGORY}
              doc_entry="key_store"
              placeholder={getFieldPlaceholder(t, 'fields.key_store')}
            />
            {!isReadOnly && !optimisticKeystoreEdit && (
              <div
                className={classes.keystoreOverlay}
                data-tooltip-id="keystoreDisabled-key_store"
              />
            )}
          </div>

          <div className={`${classes.fieldItem} ${classes.fieldItemRelative}`}>
            <GluuInputRow
              label="fields.key_store_password"
              name="key_store_password"
              value={formik.values.key_store_password || ''}
              formik={formik}
              lsize={12}
              rsize={12}
              showError={!!visibleErrors.key_store_password}
              errorMessage={visibleErrors.key_store_password as string}
              type="password"
              disabled={isReadOnly || !optimisticKeystoreEdit}
              isDark={isDark}
              doc_category={smtpConstants.DOC_CATEGORY}
              doc_entry="key_store_password"
              placeholder={getFieldPlaceholder(t, 'fields.key_store_password')}
            />
            {!isReadOnly && !optimisticKeystoreEdit && (
              <div
                className={classes.keystoreOverlay}
                data-tooltip-id="keystoreDisabled-key_store_password"
              />
            )}
          </div>
          <div className={`${classes.fieldItem} ${classes.fieldItemRelative}`}>
            <GluuInputRow
              label="fields.key_store_alias"
              name="key_store_alias"
              value={formik.values.key_store_alias || ''}
              formik={formik}
              lsize={12}
              rsize={12}
              showError={!!visibleErrors.key_store_alias}
              errorMessage={visibleErrors.key_store_alias as string}
              disabled={isReadOnly || !optimisticKeystoreEdit}
              isDark={isDark}
              doc_category={smtpConstants.DOC_CATEGORY}
              doc_entry="key_store_alias"
              placeholder={getFieldPlaceholder(t, 'fields.key_store_alias')}
            />
            {!isReadOnly && !optimisticKeystoreEdit && (
              <div
                className={classes.keystoreOverlay}
                data-tooltip-id="keystoreDisabled-key_store_alias"
              />
            )}
          </div>

          <div className={`${classes.fieldItem} ${classes.fieldItemRelative}`}>
            <GluuInputRow
              label="fields.signing_algorithm"
              name="signing_algorithm"
              value={formik.values.signing_algorithm || ''}
              formik={formik}
              lsize={12}
              rsize={12}
              showError={!!visibleErrors.signing_algorithm}
              errorMessage={visibleErrors.signing_algorithm as string}
              disabled={isReadOnly || !optimisticKeystoreEdit}
              isDark={isDark}
              doc_category={smtpConstants.DOC_CATEGORY}
              doc_entry="signing_algorithm"
              placeholder={getFieldPlaceholder(t, 'fields.signing_algorithm')}
            />
            {!isReadOnly && !optimisticKeystoreEdit && (
              <div
                className={classes.keystoreOverlay}
                data-tooltip-id="keystoreDisabled-signing_algorithm"
              />
            )}
          </div>
          <div className={`${classes.fieldItem} ${classes.toggleItem}`}>
            <FormGroup>
              <GluuLabel
                label="fields.trust_host"
                htmlFor="trust_host"
                size={12}
                isDark={isDark}
                doc_category={smtpConstants.DOC_CATEGORY}
                doc_entry="trust_host"
              />
              <GluuToggle
                id="trust_host"
                name="trust_host"
                formik={formik}
                value={Boolean(formik.values.trust_host)}
                disabled={isReadOnly}
              />
            </FormGroup>
          </div>

          <div className={`${classes.fieldItem} ${classes.toggleItem}`}>
            <FormGroup>
              <GluuLabel
                label="fields.allow_keystore_edit"
                htmlFor="allowKeystoreEdit"
                size={12}
                isDark={isDark}
                doc_category={smtpConstants.DOC_CATEGORY}
                doc_entry="allowKeystoreEdit"
              />
              <GluuLoader blocking={Boolean(loadingConfig)}>
                <GluuToggle
                  id="allowKeystoreEdit"
                  name="allowKeystoreEdit"
                  value={Boolean(optimisticKeystoreEdit)}
                  handler={(e) => {
                    const checked = e.target.checked
                    if (Boolean(checked) !== Boolean(allowSmtpKeystoreEdit)) {
                      setOptimisticKeystoreEdit(checked)
                      dispatch(
                        putConfigWorker({
                          allowSmtpKeystoreEdit: checked,
                          _meta: {
                            toastMessage: checked
                              ? t('messages.keystore_edit_enabled')
                              : t('messages.keystore_edit_disabled'),
                          },
                        }),
                      )
                    }
                  }}
                  disabled={isReadOnly || loadingConfig}
                />
              </GluuLoader>
            </FormGroup>
          </div>
          <div className={`${classes.fieldItem} ${classes.toggleItem}`}>
            <FormGroup>
              <GluuLabel
                label="fields.requires_authentication"
                htmlFor="requires_authentication"
                size={12}
                isDark={isDark}
                doc_category={smtpConstants.DOC_CATEGORY}
                doc_entry="requires_authentication"
              />
              <GluuToggle
                id="requires_authentication"
                name="requires_authentication"
                formik={formik}
                value={Boolean(formik.values.requires_authentication)}
                disabled={isReadOnly}
              />
            </FormGroup>
          </div>
          <div className={classes.fieldItem}>
            <GluuInputRow
              label="fields.smtp_user_name"
              name="smtp_authentication_account_username"
              value={formik.values.smtp_authentication_account_username || ''}
              formik={formik}
              lsize={12}
              rsize={12}
              showError={!!visibleErrors.smtp_authentication_account_username}
              errorMessage={visibleErrors.smtp_authentication_account_username as string}
              required={formik.values.requires_authentication}
              disabled={isReadOnly}
              isDark={isDark}
              doc_category={smtpConstants.DOC_CATEGORY}
              doc_entry="smtp_authentication_account_username"
              placeholder={getFieldPlaceholder(t, 'fields.smtp_user_name')}
            />
          </div>

          <div className={classes.fieldItem}>
            <GluuInputRow
              label="fields.smtp_user_password"
              name="smtp_authentication_account_password"
              value={formik.values.smtp_authentication_account_password || ''}
              formik={formik}
              lsize={12}
              rsize={12}
              showError={!!visibleErrors.smtp_authentication_account_password}
              errorMessage={visibleErrors.smtp_authentication_account_password as string}
              type="password"
              required={formik.values.requires_authentication}
              disabled={isReadOnly}
              isDark={isDark}
              doc_category={smtpConstants.DOC_CATEGORY}
              doc_entry="smtp_authentication_account_password"
              placeholder={getFieldPlaceholder(t, 'fields.smtp_user_password')}
            />
          </div>

          {!isReadOnly && (
            <div className={classes.testButtonRow}>
              <GluuButton
                type="button"
                onClick={testSmtpConfig}
                disabled={!testButtonEnabled || formik.dirty}
                backgroundColor={buttonColors.cancel.backgroundColor}
                textColor={buttonColors.cancel.textColor}
                borderColor={buttonColors.cancel.borderColor}
                outlined
                useOpacityOnHover
                hoverOpacity={OPACITY.OVERLAY}
                style={footerButtonStyle}
              >
                {t('actions.test')}
              </GluuButton>
            </div>
          )}
        </div>

        <GluuThemeFormFooter
          showBack
          onBack={handleNavigateBack}
          showCancel={!isReadOnly}
          onCancel={handleCancel}
          disableCancel={!formik.dirty || isSubmitting}
          showApply={!isReadOnly}
          onApply={handleApply}
          disableApply={!formik.isValid || !formik.dirty || isSubmitting}
          applyButtonType="button"
        />

        {!isReadOnly && (
          <GluuCommitDialog
            feature={adminUiFeatures.smtp_configuration_edit}
            handler={toggle}
            modal={modal}
            onAccept={submitForm}
            formik={formik}
            operations={commitOperations}
          />
        )}
      </Form>
    </>
  )
}

export default SmtpForm
