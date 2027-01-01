import React, { useMemo } from 'react'
import { useFormik } from 'formik'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK } from '@/context/theme/constants'
import { GluuButton } from '@/components/GluuButton'
import { GluuModalShell } from '@/components/GluuModalShell'
import GluuInputRow from 'Routes/Apps/Gluu/GluuInputRow'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import GluuToggleRow from 'Routes/Apps/Gluu/GluuToggleRow'
import { useStyles as useCommitDialogStyles } from 'Routes/Apps/Gluu/styles/GluuCommitDialog.style'
import { getPolicySourceValidationSchema, jansLockConstants } from '../helper'
import type { LockPolicySource, PolicySourceDialogProps } from '../types'
import { useStyles as useFormStyles } from './styles/JansLockFormPage.style'
import { useStyles } from './styles/PolicySourceDialog.style'

const TITLE_ID = 'lock-policy-source-title'
const FULL_WIDTH = 12

const PolicySourceDialog = ({
  source,
  original,
  registeredUris,
  onSubmit,
  onClose,
}: PolicySourceDialogProps) => {
  const { t } = useTranslation()
  const { state: themeState } = useTheme()
  const isDark = themeState.theme === THEME_DARK
  const themeColors = useMemo(() => getThemeColor(themeState.theme), [themeState.theme])
  const { classes: commitClasses } = useCommitDialogStyles({ isDark, themeColors })
  const { classes: formClasses } = useFormStyles({ isDark, themeColors })
  const { classes } = useStyles()

  const formik = useFormik<LockPolicySource>({
    initialValues: source,
    validationSchema: original ? undefined : getPolicySourceValidationSchema(registeredUris),
    onSubmit: ({ policyStoreUri, enabled }) =>
      onSubmit({ policyStoreUri: original?.policyStoreUri ?? policyStoreUri.trim(), enabled }),
  })
  const { values, errors, touched, handleSubmit } = formik
  const uriError = touched.policyStoreUri && errors.policyStoreUri

  return (
    <GluuModalShell
      onClose={onClose}
      ariaLabelledBy={TITLE_ID}
      containerClassName={classes.modalContainer}
    >
      <GluuText variant="h2" className={commitClasses.title} id={TITLE_ID}>
        {t(original ? 'titles.lock_edit_policy_source' : 'actions.lock_add_policy_source')}
      </GluuText>
      <form
        onSubmit={handleSubmit}
        className={`${classes.form} ${formClasses.formLabels} ${formClasses.formWithInputs}`}
        noValidate
      >
        <div className={formClasses.fieldItem}>
          <GluuInputRow
            label="fields.lock_policy_store_uri"
            name="policyStoreUri"
            value={values.policyStoreUri}
            formik={formik}
            lsize={FULL_WIDTH}
            rsize={FULL_WIDTH}
            required={!original}
            disabled={Boolean(original)}
            showError={Boolean(uriError)}
            errorMessage={uriError ? t(uriError) : undefined}
            placeholder={t('placeholders.enter_lock_policy_store_uri')}
            doc_category={jansLockConstants.DOC_CATEGORY}
            doc_entry="policyStores.policyStoreUri"
          />
        </div>
        <div className={formClasses.fieldItem}>
          <GluuToggleRow
            label="fields.enabled"
            name="enabled"
            value={values.enabled}
            formik={formik}
            lsize={FULL_WIDTH}
            rsize={FULL_WIDTH}
            doc_category={jansLockConstants.DOC_CATEGORY}
            doc_entry="policyStores.enabled"
          />
        </div>
        <div className={commitClasses.buttonRow}>
          <GluuButton
            type="submit"
            disabled={original?.enabled === values.enabled}
            backgroundColor={themeColors.formFooter.back.backgroundColor}
            textColor={themeColors.formFooter.back.textColor}
            borderColor="transparent"
            padding="8px 28px"
            minHeight="40"
            useOpacityOnHover
            className={commitClasses.yesButton}
          >
            {t(original ? 'actions.save' : 'actions.add')}
          </GluuButton>
        </div>
      </form>
    </GluuModalShell>
  )
}

export default PolicySourceDialog
