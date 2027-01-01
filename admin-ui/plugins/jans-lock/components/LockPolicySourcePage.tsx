import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useFormik } from 'formik'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation, useMatch } from 'react-router-dom'
import useMediaQuery from '@mui/material/useMediaQuery'
import { GluuPageContent } from '@/components'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import { MOBILE_MEDIA_QUERY, adminUiFeatures } from '@/constants'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK } from '@/context/theme/constants'
import { useTheme } from '@/context/theme/themeContext'
import { ROUTES, useAppNavigation } from '@/helpers/navigation'
import GluuCommitDialog from 'Routes/Apps/Gluu/GluuCommitDialog'
import GluuInputRow from 'Routes/Apps/Gluu/GluuInputRow'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import GluuThemeFormFooter from 'Routes/Apps/Gluu/GluuThemeFormFooter'
import GluuToggleRow from 'Routes/Apps/Gluu/GluuToggleRow'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'
import SetTitle from 'Utils/SetTitle'
import { getPolicySourceValidationSchema, jansLockConstants } from '../helper'
import { usePolicySources } from '../hooks/usePolicySources'
import type { LockPolicySource, PolicySourceState } from '../types'
import { useStyles } from './styles/JansLockFormPage.style'

const NEW_SOURCE: LockPolicySource = { policyStoreUri: '', enabled: true }
const FULL_WIDTH = 12

const LockPolicySourcePage: React.FC = () => {
  const { t } = useTranslation()
  const { canRead, canWrite } = usePermission(ADMIN_UI_RESOURCES.Lock)
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
  const isReadOnly = !canWrite || isMobile
  const { navigateBack } = useAppNavigation()
  const { state }: { state: PolicySourceState | null } = useLocation()
  const isNew = Boolean(useMatch(ROUTES.JANS_LOCK_POLICY_STORES_ADD))
  const original = isNew ? undefined : state?.source
  const title = t(isNew ? 'actions.lock_add_policy_source' : 'titles.lock_edit_policy_source')

  const { theme } = useTheme().state
  const styleParams = useMemo(
    () => ({ themeColors: getThemeColor(theme), isDark: theme === THEME_DARK }),
    [theme],
  )
  const { classes } = useStyles(styleParams)

  const { sources, isFetching, savePolicySource, isBusy } = usePolicySources(canRead)
  const [isConfirming, setIsConfirming] = useState(false)

  SetTitle(title)

  const validationSchema = useMemo(
    () =>
      isNew
        ? getPolicySourceValidationSchema(sources.map(({ policyStoreUri }) => policyStoreUri))
        : undefined,
    [isNew, sources],
  )
  const formik = useFormik<LockPolicySource>({
    initialValues: original ?? NEW_SOURCE,
    validationSchema,
    onSubmit: () => setIsConfirming(true),
  })
  const { values, errors, touched, dirty, isValid, handleSubmit, resetForm } = formik
  const uriError = touched.policyStoreUri && errors.policyStoreUri

  useEffect(() => {
    if (isReadOnly) setIsConfirming(false)
  }, [isReadOnly])

  const operations = useMemo(
    () => [
      {
        path: 'policyStoreUri',
        label: t('fields.lock_policy_store_uri'),
        value: values.policyStoreUri.trim(),
      },
      { path: 'enabled', label: t('fields.enabled'), value: values.enabled },
    ],
    [values, t],
  )

  const goBack = useCallback(() => navigateBack(ROUTES.JANS_LOCK_POLICY_STORES), [navigateBack])

  const handleCommit = useCallback(
    async (message: string) => {
      const { policyStoreUri, enabled } = values
      await savePolicySource({ policyStoreUri: policyStoreUri.trim(), enabled }, isNew, message)
      goBack()
    },
    [values, savePolicySource, isNew, goBack],
  )

  if (!isNew && !original) return <Navigate to={ROUTES.JANS_LOCK_POLICY_STORES} replace />

  return (
    <GluuPageContent>
      <GluuViewWrapper canShow={canRead}>
        <GluuLoader blocking={isFetching || isBusy}>
          <GluuText variant="h1" className={classes.mobilePageTitle}>
            {title}
          </GluuText>
          <div className={classes.formCard}>
            <form onSubmit={handleSubmit} className={classes.content} noValidate>
              <div
                className={`${classes.fieldsGrid} ${classes.formLabels} ${classes.formWithInputs}`}
              >
                <div className={classes.fieldItemFullWidth}>
                  <GluuInputRow
                    label="fields.lock_policy_store_uri"
                    name="policyStoreUri"
                    value={values.policyStoreUri}
                    formik={formik}
                    lsize={FULL_WIDTH}
                    rsize={FULL_WIDTH}
                    required={isNew}
                    disabled={!isNew || isReadOnly}
                    showError={Boolean(uriError)}
                    errorMessage={uriError ? t(uriError) : undefined}
                    placeholder={t('placeholders.enter_lock_policy_store_uri')}
                    doc_category={jansLockConstants.DOC_CATEGORY}
                    doc_entry="policyStores.policyStoreUri"
                  />
                </div>
                <div className={classes.fieldItem}>
                  <GluuToggleRow
                    label="fields.enabled"
                    name="enabled"
                    value={values.enabled}
                    formik={formik}
                    lsize={FULL_WIDTH}
                    rsize={FULL_WIDTH}
                    disabled={isReadOnly}
                    doc_category={jansLockConstants.DOC_CATEGORY}
                    doc_entry="policyStores.enabled"
                  />
                </div>
              </div>
              <GluuThemeFormFooter
                showBack
                onBack={goBack}
                showCancel={!isReadOnly}
                onCancel={() => resetForm()}
                disableCancel={!dirty}
                showApply={!isReadOnly}
                disableApply={!dirty || !isValid}
                isLoading={isBusy}
              />
            </form>
          </div>
        </GluuLoader>
      </GluuViewWrapper>
      <GluuCommitDialog
        handler={() => setIsConfirming(false)}
        modal={isConfirming}
        onAccept={handleCommit}
        operations={operations}
        feature={adminUiFeatures.jans_link_write}
      />
    </GluuPageContent>
  )
}

export default LockPolicySourcePage
