import {
  useState,
  useCallback,
  useMemo,
  useRef,
  type ReactElement,
  type SyntheticEvent,
} from 'react'
import { useFormik, type FormikProps } from 'formik'
import useMediaQuery from '@mui/material/useMediaQuery'
import { MOBILE_MEDIA_QUERY } from '@/constants'
import { Add, DeleteOutline } from '@/components/icons'
import { Form, Input, FormGroup, Col } from 'Components'
import GluuInputRow from 'Routes/Apps/Gluu/GluuInputRow'
import GluuSelectRow from 'Routes/Apps/Gluu/GluuSelectRow'
import GluuToggleRow from 'Routes/Apps/Gluu/GluuToggleRow'
import GluuLabel from 'Routes/Apps/Gluu/GluuLabel'
import GluuAutocomplete from 'Routes/Apps/Gluu/GluuAutocomplete'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import GluuThemeFormFooter from 'Routes/Apps/Gluu/GluuThemeFormFooter'
import GluuCommitDialog from 'Routes/Apps/Gluu/GluuCommitDialog'
import GluuEmptyReadOnlyField from 'Routes/Apps/Gluu/GluuEmptyReadOnlyField'
import { GluuButton } from '@/components/GluuButton'
import { useTranslation } from 'react-i18next'
import { useAppNavigation, ROUTES } from '@/helpers/navigation'
import { useLocation } from 'react-router-dom'
import { useGetAcrs } from 'JansConfigApi'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { DEFAULT_THEME, THEME_DARK } from '@/context/theme/constants'
import type { AcrsFormValues, AcrsFormProps, AuthnLocationState } from '../types'
import { getAuthNValidationSchema } from './helper/validations'
import { AUTHN, LDAP } from 'Utils/ApiResources'
import { useStyles } from './AcrsForm.style'
import { HASH_ALGORITHM_OPTIONS, DEFAULT_AUTHN_OPTIONS } from './constants'
import { AUTH_METHOD_NAMES } from '../constants'
import { getPropertiesConfig } from './helper/acrUtils'

const NO_OPTIONS: string[] = []

const AcrsForm = ({
  item,
  handleSubmit,
  isSubmitting = false,
  viewOnly = false,
}: AcrsFormProps): ReactElement => {
  const { t } = useTranslation()
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
  const readOnly = isMobile || viewOnly
  const { navigateToRoute } = useAppNavigation()
  const location = useLocation()
  const authnTab = (location.state as AuthnLocationState | null)?.authnTab
  const [modal, setModal] = useState(false)

  const { state: themeState } = useTheme()
  const { themeColors, isDark } = useMemo(
    () => ({
      themeColors: getThemeColor(themeState.theme || DEFAULT_THEME),
      isDark: themeState.theme === THEME_DARK,
    }),
    [themeState.theme],
  )
  const { classes } = useStyles({ isDark, themeColors })

  const { data: acrs } = useGetAcrs()

  const initialValues: AcrsFormValues = useMemo(
    () => ({
      acr: item?.acrName || '',
      level: Number(item.level) || 0,
      defaultAuthNMethod: acrs?.defaultAcr === item.acrName,
      samlACR: item?.samlACR || '',
      description: item?.description || '',
      primaryKey: item?.primaryKey || '',
      passwordAttribute: item?.passwordAttribute || '',
      hashAlgorithm: item?.hashAlgorithm || '',
      bindDN: item?.bindDN || '',
      maxConnections: item?.maxConnections || '',
      remotePrimaryKey: item?.primaryKey || '',
      localPrimaryKey: item?.localPrimaryKey || '',
      servers: Array.isArray(item?.servers) ? item.servers : item?.servers ? [item.servers] : [],
      baseDNs: Array.isArray(item?.baseDNs) ? item.baseDNs : item?.baseDNs ? [item.baseDNs] : [],
      bindPassword: item?.bindPassword || '',
      useSSL: item?.useSSL || false,
      enabled: item?.enabled || false,
      configId: item?.configId || '',
      baseDn: item?.baseDn,
      inum: item?.inum,
      configurationProperties: getPropertiesConfig(item),
    }),
    [item, acrs?.defaultAcr],
  )

  const validationSchema = useMemo(() => getAuthNValidationSchema(item, t), [item, t])

  const formik: FormikProps<AcrsFormValues> = useFormik<AcrsFormValues>({
    initialValues,
    enableReinitialize: true,
    validationSchema,
    validateOnChange: true,
    validateOnBlur: true,
    onSubmit: () => {
      toggle()
    },
  })

  const formikValuesRef = useRef(formik.values)
  formikValuesRef.current = formik.values

  const toggle = useCallback((): void => {
    setModal((prev) => !prev)
  }, [])

  const submitForm = useCallback(
    (_userMessage: string): void => {
      toggle()
      handleSubmit(formikValuesRef.current)
    },
    [toggle, handleSubmit],
  )

  const handleApply = useCallback((): void => {
    if (isSubmitting || !formik.dirty || !formik.isValid) return
    toggle()
  }, [isSubmitting, formik.dirty, formik.isValid, toggle])

  const handleNavigateBack = useCallback((): void => {
    navigateToRoute(ROUTES.AUTH_SERVER_AUTHN, { state: { authnTab } })
  }, [navigateToRoute, authnTab])

  const handleCancel = useCallback((): void => {
    formik.resetForm({ values: initialValues })
  }, [formik, initialValues])

  const configurationProperties = useMemo(
    () => formik.values.configurationProperties || [],
    [formik.values.configurationProperties],
  )

  const canAddProperty = useMemo(
    () =>
      configurationProperties.length === 0 ||
      !!(
        configurationProperties[configurationProperties.length - 1]?.key &&
        configurationProperties[configurationProperties.length - 1]?.value
      ),
    [configurationProperties],
  )

  const addConfigProperty = useCallback(() => {
    formik.setFieldValue('configurationProperties', [
      ...configurationProperties,
      { id: crypto.randomUUID(), key: '', value: '' },
    ])
  }, [formik, configurationProperties])

  const removeConfigProperty = useCallback(
    (id: string) => {
      formik.setFieldValue(
        'configurationProperties',
        configurationProperties.filter((p) => p.id !== id),
      )
    },
    [formik, configurationProperties],
  )

  const changeConfigProperty = useCallback(
    (id: string, field: 'key' | 'value', val: string) => {
      formik.setFieldValue(
        'configurationProperties',
        configurationProperties.map((p) => (p.id === id ? { ...p, [field]: val } : p)),
      )
    },
    [formik, configurationProperties],
  )

  const isSimplePassword = item.name === AUTH_METHOD_NAMES.SIMPLE_PASSWORD
  const isLdap = item.name === AUTH_METHOD_NAMES.DEFAULT_LDAP
  const isScript = !!item.isCustomScript
  const showSamlAndDescription = isSimplePassword || isScript

  return (
    <Form
      onSubmit={(e: SyntheticEvent<HTMLFormElement>) => {
        e.preventDefault()
        if (readOnly) return
        formik.handleSubmit()
      }}
    >
      <GluuCommitDialog handler={toggle} modal={modal} onAccept={submitForm} formik={formik} />

      <div className={`${classes.formLabels} ${classes.formWithInputs}`}>
        <div className={classes.formGrid}>
          <div className={classes.fieldItem}>
            <GluuInputRow
              name="acr"
              label="fields.acr"
              doc_category={AUTHN}
              doc_entry="acr"
              value={formik.values.acr || ''}
              formik={formik}
              lsize={12}
              rsize={12}
              disabled={true}
              showError={!!(formik.errors.acr && formik.touched.acr)}
              errorMessage={formik.errors.acr}
              required={true}
            />
          </div>

          <div className={classes.fieldItem}>
            <GluuInputRow
              name="level"
              label="fields.level"
              doc_category={AUTHN}
              doc_entry="level"
              value={formik.values.level ?? ''}
              formik={formik}
              lsize={12}
              rsize={12}
              type="number"
              disabled={isSimplePassword || readOnly}
              showError={!!(formik.errors.level && formik.touched.level)}
              errorMessage={formik.errors.level}
              required={true}
            />
          </div>

          <div className={classes.fieldItem}>
            <GluuSelectRow
              name="defaultAuthNMethod"
              label="fields.default_authn_method"
              doc_category={AUTHN}
              doc_entry="default_authn_method"
              value={String(formik.values.defaultAuthNMethod)}
              formik={formik}
              lsize={12}
              rsize={12}
              values={DEFAULT_AUTHN_OPTIONS}
              disabled={readOnly}
              showError={!!(formik.errors.defaultAuthNMethod && formik.touched.defaultAuthNMethod)}
              errorMessage={formik.errors.defaultAuthNMethod}
            />
          </div>

          {showSamlAndDescription && (
            <div className={classes.fieldItem}>
              <GluuInputRow
                name="samlACR"
                label="fields.saml_acr"
                doc_category={AUTHN}
                doc_entry="saml_acr"
                value={formik.values.samlACR}
                formik={formik}
                lsize={12}
                rsize={12}
                disabled={isSimplePassword || readOnly}
                showError={!!(formik.errors.samlACR && formik.touched.samlACR)}
                errorMessage={formik.errors.samlACR}
              />
            </div>
          )}

          {showSamlAndDescription && (
            <div className={classes.fieldItem}>
              <GluuInputRow
                name="description"
                label="fields.description"
                doc_category={AUTHN}
                doc_entry="description"
                value={formik.values.description}
                formik={formik}
                lsize={12}
                rsize={12}
                disabled={isSimplePassword || readOnly}
                showError={!!(formik.errors.description && formik.touched.description)}
                errorMessage={formik.errors.description}
              />
            </div>
          )}

          {isSimplePassword && (
            <div className={classes.fieldItem}>
              <GluuInputRow
                name="primaryKey"
                label="fields.primary_key"
                doc_category={AUTHN}
                doc_entry="primary_key"
                value={formik.values.primaryKey}
                formik={formik}
                lsize={12}
                rsize={12}
                disabled={true}
              />
            </div>
          )}

          {isSimplePassword && (
            <div className={classes.fieldItem}>
              <GluuInputRow
                name="passwordAttribute"
                label="fields.password_attribute"
                doc_category={AUTHN}
                doc_entry="password_attribute"
                value={formik.values.passwordAttribute}
                formik={formik}
                lsize={12}
                rsize={12}
                disabled={true}
              />
            </div>
          )}

          {isSimplePassword && (
            <div className={classes.fieldItem}>
              <GluuSelectRow
                name="hashAlgorithm"
                label="fields.hash_algorithm"
                doc_category={AUTHN}
                doc_entry="hash_algorithm"
                value={formik.values.hashAlgorithm}
                formik={formik}
                lsize={12}
                rsize={12}
                values={HASH_ALGORITHM_OPTIONS}
                disabled={true}
              />
            </div>
          )}

          {isLdap && (
            <>
              <div className={classes.fieldItem}>
                <GluuInputRow
                  name="bindDN"
                  label="fields.bind_dn"
                  doc_category={LDAP}
                  doc_entry="bind_dn"
                  value={formik.values.bindDN}
                  formik={formik}
                  lsize={12}
                  rsize={12}
                  disabled={readOnly}
                  showError={!!(formik.errors.bindDN && formik.touched.bindDN)}
                  errorMessage={formik.errors.bindDN}
                />
              </div>

              <div className={classes.fieldItem}>
                <GluuInputRow
                  name="maxConnections"
                  label="fields.max_connections"
                  doc_category={LDAP}
                  doc_entry="max_connections"
                  value={formik.values.maxConnections}
                  formik={formik}
                  lsize={12}
                  rsize={12}
                  type="number"
                  disabled={readOnly}
                  showError={!!(formik.errors.maxConnections && formik.touched.maxConnections)}
                  errorMessage={formik.errors.maxConnections}
                />
              </div>

              <div className={classes.fieldItem}>
                <GluuInputRow
                  name="remotePrimaryKey"
                  label="fields.remote_primary_key"
                  doc_category={LDAP}
                  doc_entry="primary_key"
                  value={formik.values.remotePrimaryKey}
                  formik={formik}
                  lsize={12}
                  rsize={12}
                  disabled={readOnly}
                />
              </div>

              <div className={classes.fieldItem}>
                <GluuInputRow
                  name="localPrimaryKey"
                  label="fields.local_primary_key"
                  doc_category={LDAP}
                  doc_entry="local_primary_key"
                  value={formik.values.localPrimaryKey}
                  formik={formik}
                  lsize={12}
                  rsize={12}
                  disabled={readOnly}
                />
              </div>

              <div className={classes.fieldItem}>
                <GluuInputRow
                  name="bindPassword"
                  label="fields.bind_password"
                  doc_category={LDAP}
                  doc_entry="bind_password"
                  value={formik.values.bindPassword}
                  formik={formik}
                  lsize={12}
                  rsize={12}
                  type="password"
                  disabled={readOnly}
                />
              </div>

              <div className={`${classes.fieldItemFullWidth} ${classes.formGrid}`}>
                <div className={classes.fieldItem}>
                  <FormGroup row>
                    <GluuLabel
                      label="fields.remote_ldap_server_post"
                      size={12}
                      required
                      doc_category={LDAP}
                      doc_entry="servers"
                    />
                    <Col sm={12}>
                      <GluuAutocomplete
                        hideLabel
                        allowCustom
                        disabled={readOnly}
                        viewOnly={readOnly}
                        name="servers"
                        label={t('fields.remote_ldap_server_post')}
                        value={Array.isArray(formik.values.servers) ? formik.values.servers : []}
                        options={NO_OPTIONS}
                        onChange={(vals) => {
                          formik.setFieldValue('servers', vals)
                          formik.setFieldTouched('servers', true)
                        }}
                        showError={!!(formik.errors.servers && formik.touched.servers)}
                        errorMessage={
                          typeof formik.errors.servers === 'string'
                            ? formik.errors.servers
                            : undefined
                        }
                        helperText={t('placeholders.typeahead_holder_message')}
                      />
                    </Col>
                  </FormGroup>
                </div>

                <div className={classes.fieldItem}>
                  <FormGroup row>
                    <GluuLabel
                      label="fields.base_dns"
                      size={12}
                      doc_category={LDAP}
                      doc_entry="base_dns"
                    />
                    <Col sm={12}>
                      <GluuAutocomplete
                        hideLabel
                        allowCustom
                        disabled={readOnly}
                        viewOnly={readOnly}
                        name="baseDNs"
                        label={t('fields.base_dns')}
                        value={Array.isArray(formik.values.baseDNs) ? formik.values.baseDNs : []}
                        options={NO_OPTIONS}
                        onChange={(vals) => {
                          formik.setFieldValue('baseDNs', vals)
                          formik.setFieldTouched('baseDNs', true)
                        }}
                        showError={!!(formik.errors.baseDNs && formik.touched.baseDNs)}
                        errorMessage={
                          typeof formik.errors.baseDNs === 'string'
                            ? formik.errors.baseDNs
                            : undefined
                        }
                        helperText={t('placeholders.typeahead_holder_message')}
                      />
                    </Col>
                  </FormGroup>
                </div>
              </div>

              <div className={classes.toggleRow}>
                <GluuToggleRow
                  name="useSSL"
                  label="fields.use_ssl"
                  doc_category={LDAP}
                  doc_entry="use_ssl"
                  formik={formik}
                  lsize={12}
                  rsize={12}
                  value={formik.values.useSSL}
                  disabled={readOnly}
                />
              </div>

              <div className={classes.toggleRow}>
                <GluuToggleRow
                  name="enabled"
                  label="fields.enabled"
                  doc_category={LDAP}
                  doc_entry="activate"
                  formik={formik}
                  lsize={12}
                  rsize={12}
                  value={formik.values.enabled}
                  disabled={readOnly}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {isScript &&
        (readOnly && !configurationProperties.length ? (
          <div className={classes.formLabels}>
            <GluuEmptyReadOnlyField label="fields.script_properties" />
          </div>
        ) : (
          <div
            className={`${classes.propsBox} ${!configurationProperties.length ? classes.propsBoxEmpty : ''}`}
          >
            <div
              className={`${classes.propsHeader} ${!configurationProperties.length ? classes.propsHeaderEmpty : ''}`}
            >
              <GluuText variant="h5" disableThemeColor>
                <span className={classes.propsTitle}>{t('fields.script_properties')}</span>
              </GluuText>
              {!readOnly && (
                <GluuButton
                  type="button"
                  backgroundColor={themeColors.settings.addPropertyButton.bg}
                  textColor={themeColors.settings.addPropertyButton.text}
                  useOpacityOnHover
                  className={classes.propsActionBtn}
                  onClick={addConfigProperty}
                  disabled={!canAddProperty}
                >
                  <Add fontSize="small" />
                  {t('actions.add_property')}
                </GluuButton>
              )}
            </div>
            <div className={classes.propsBody}>
              {configurationProperties.map((prop) => (
                <div key={prop.id} className={classes.propsRow}>
                  <Input
                    value={prop.key || ''}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      changeConfigProperty(prop.id, 'key', e.target.value)
                    }
                    placeholder={t(
                      readOnly ? 'messages.no_data_available' : 'placeholders.enter_property_key',
                    )}
                    className={classes.propsInput}
                    disabled={readOnly}
                  />
                  <Input
                    value={prop.value || ''}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      changeConfigProperty(prop.id, 'value', e.target.value)
                    }
                    placeholder={t(
                      readOnly ? 'messages.no_data_available' : 'placeholders.enter_property_value',
                    )}
                    className={classes.propsInput}
                    disabled={readOnly}
                  />
                  {!readOnly && (
                    <GluuButton
                      type="button"
                      backgroundColor={themeColors.settings.removeButton.bg}
                      textColor={themeColors.settings.removeButton.text}
                      useOpacityOnHover
                      className={classes.propsActionBtn}
                      onClick={() => removeConfigProperty(prop.id)}
                    >
                      <DeleteOutline fontSize="small" />
                      {t('actions.remove')}
                    </GluuButton>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}

      <GluuThemeFormFooter
        hideDivider
        showBack={true}
        onBack={handleNavigateBack}
        showCancel={!readOnly}
        onCancel={handleCancel}
        disableCancel={isSubmitting || !formik.dirty}
        showApply={!readOnly}
        onApply={handleApply}
        disableApply={isSubmitting || !formik.dirty || !formik.isValid}
        applyButtonType="button"
        isLoading={isSubmitting}
      />
    </Form>
  )
}

export default AcrsForm
