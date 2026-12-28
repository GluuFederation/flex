import { getIn, useFormik, FormikProps } from 'formik'
import React, { useState, useEffect, useCallback, useMemo } from 'react'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTranslation } from 'react-i18next'
import { Form } from 'Components'
import GluuCommitDialog from 'Routes/Apps/Gluu/GluuCommitDialog'
import { OpenInNew } from '@/components/icons'
import { adminUiFeatures, MOBILE_MEDIA_QUERY } from '@/constants'
import GluuThemeFormFooter from 'Routes/Apps/Gluu/GluuThemeFormFooter'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import GluuTabs from 'Routes/Apps/Gluu/GluuTabs'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import {
  getLockValidationSchema,
  getLockSections,
  getUnsupportedLockFields,
  transformToFormValues,
  createPatchOperations,
  buildLockChangedFieldOperations,
} from '../helper'
import type { JansLockConfigFormValues, JansLockConfigurationProps } from '../types'
import JansLockFieldRenderer from './JansLockFieldRenderer'
import JansLockListEditor from './JansLockListEditor'
import { JANS_LOCK_SECTIONS } from './constants'

const TAB_PANEL_SPACING = 3

const JansLockConfiguration: React.FC<JansLockConfigurationProps> = ({
  lockConfig,
  onUpdate,
  isSubmitting,
  canWriteLock = false,
  classes,
}) => {
  const { t } = useTranslation()
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
  const isReadOnly = !canWriteLock || isMobile
  const [modal, setModal] = useState(false)

  const sections = useMemo(() => getLockSections(lockConfig), [lockConfig])
  const unsupportedFields = useMemo(() => getUnsupportedLockFields(lockConfig), [lockConfig])
  const visibleSections = useMemo(
    () =>
      JANS_LOCK_SECTIONS.filter(({ requires }) => !requires || sections[requires]).map(
        (section) => ({
          ...section,
          fields: section.fields.filter(({ name }) => !unsupportedFields.has(name)),
        }),
      ),
    [sections, unsupportedFields],
  )
  const validationSchema = useMemo(
    () => getLockValidationSchema(t, sections, unsupportedFields),
    [t, sections, unsupportedFields],
  )

  useEffect(() => {
    if (isReadOnly) {
      setModal(false)
    }
  }, [isReadOnly])

  const toggle = useCallback((): void => {
    if (isReadOnly) return
    setModal((prev) => !prev)
  }, [isReadOnly])

  const initialFormValues = useMemo(() => transformToFormValues(lockConfig), [lockConfig])

  const formik: FormikProps<JansLockConfigFormValues> = useFormik<JansLockConfigFormValues>({
    initialValues: initialFormValues,
    enableReinitialize: true,
    onSubmit: () => toggle(),
    validationSchema,
    validateOnMount: true,
  })
  const { values, errors, isValid, resetForm, handleSubmit } = formik

  const handleCancel = useCallback(() => {
    resetForm()
  }, [resetForm])

  const patches = useMemo(() => createPatchOperations(values, lockConfig), [values, lockConfig])

  const isFormDirty = patches.length > 0

  const commitOperations = useMemo(() => buildLockChangedFieldOperations(patches, t), [patches, t])

  const fieldsGridClassName = `${classes.fieldsGrid} ${classes.formLabels} ${classes.formWithInputs}`

  const tabNames = useMemo(
    () => visibleSections.map(({ id, title }) => ({ id, name: t(title) })),
    [visibleSections, t],
  )
  const tabSetKey = tabNames.map(({ id }) => id).join()

  const tabsWithErrors = useMemo(
    () =>
      visibleSections
        .filter(({ fields, list }) =>
          [...fields, ...(list ? [list] : [])].some(({ name }) => getIn(errors, name)),
        )
        .map(({ title }) => t(title)),
    [visibleSections, errors, t],
  )

  const tabToShow = (tabId: string) => {
    const section = visibleSections.find(({ id }) => id === tabId)
    if (!section) return null
    return (
      <div className={classes.section}>
        <GluuText variant="p" className={classes.sectionDescription} disableThemeColor>
          {t(section.description)}
        </GluuText>
        {section.docsUrl && (
          <a
            href={section.docsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={classes.docsLink}
          >
            <span className={classes.docsLinkIcon}>
              <OpenInNew fontSize="small" />
            </span>
            <span className={classes.docsLinkText}>
              <span className={classes.docsLinkTitle}>{t('titles.admin_ui_documentation')}</span>{' '}
              <span className={classes.docsLinkUrl}>{section.docsUrl}</span>
            </span>
          </a>
        )}
        <div className={fieldsGridClassName}>
          {section.fields.map((fieldConfig) => (
            <JansLockFieldRenderer
              key={fieldConfig.name}
              config={fieldConfig}
              formik={formik}
              fieldItemClass={classes.fieldItem}
              fieldItemFullWidthClass={classes.fieldItemFullWidth}
              viewOnly={isReadOnly}
            />
          ))}
        </div>
        {section.list && (
          <JansLockListEditor
            config={section.list}
            formik={formik}
            classes={classes}
            viewOnly={isReadOnly}
          />
        )}
      </div>
    )
  }

  const submitForm = useCallback(
    (_userMessage: string) => {
      if (isReadOnly || patches.length === 0) return
      onUpdate(patches)
    },
    [patches, onUpdate, isReadOnly],
  )

  return (
    <GluuLoader blocking={isSubmitting ?? false}>
      <Form onSubmit={handleSubmit}>
        <GluuTabs
          key={tabSetKey}
          tabNames={tabNames}
          tabToShow={tabToShow}
          panelPt={TAB_PANEL_SPACING}
          spaceBetween
        />

        {isFormDirty && tabsWithErrors.length > 0 && (
          <div role="alert" className={classes.tabErrors}>
            {t('messages.lock_tabs_with_errors', { tabs: tabsWithErrors.join(', ') })}
          </div>
        )}

        <GluuThemeFormFooter
          showBack
          showCancel={!isReadOnly}
          showApply={!isReadOnly}
          onApply={toggle}
          onCancel={handleCancel}
          disableCancel={!isFormDirty}
          disableApply={!isValid || !isFormDirty}
          applyButtonType="submit"
          isLoading={isSubmitting ?? false}
        />
        <GluuCommitDialog
          handler={toggle}
          modal={modal}
          onAccept={submitForm}
          formik={formik}
          operations={commitOperations}
          feature={adminUiFeatures.jans_link_write}
        />
      </Form>
    </GluuLoader>
  )
}

export default React.memo(JansLockConfiguration)
