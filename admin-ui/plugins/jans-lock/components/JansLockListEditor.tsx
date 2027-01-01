import React, { useCallback, useEffect, useMemo, useRef } from 'react'
import { getIn } from 'formik'
import { useTranslation } from 'react-i18next'
import GluuNoDataText from 'Routes/Apps/Gluu/GluuNoDataText'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { GluuButton } from '@/components/GluuButton'
import { Add as AddIcon, Delete as DeleteIcon } from '@/components/icons'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { DEFAULT_THEME } from '@/context/theme/constants'
import JansLockFieldRenderer from './JansLockFieldRenderer'
import { hasSameFieldState } from '../helper'
import type { JsonValue } from 'Routes/Apps/Gluu/types/common'
import type { JansLockListEditorProps } from '../types'

const JansLockListEditor: React.FC<JansLockListEditorProps> = ({
  config,
  formik,
  classes,
  viewOnly,
  isLoading,
}) => {
  const { t } = useTranslation()
  const { state } = useTheme()
  const themeColors = useMemo(() => getThemeColor(state?.theme ?? DEFAULT_THEME), [state?.theme])
  const { name, title, addLabel, emptyText, fields, keyFields, newItem } = config
  const { setFieldValue } = formik

  const items = useMemo(() => {
    const value: JsonValue | undefined = getIn(formik.values, name)
    return Array.isArray(value) ? value : []
  }, [formik.values, name])

  const rows = useMemo(
    () =>
      Array.from({ length: items.length }, (_, index) =>
        fields.map((field) => ({ ...field, name: `${name}.${index}.${field.name}` })),
      ),
    [fields, name, items.length],
  )

  const bodyRef = useRef<HTMLDivElement>(null)
  const wasAdded = useRef(false)

  useEffect(() => {
    if (!wasAdded.current) return
    wasAdded.current = false
    bodyRef.current?.lastElementChild?.querySelector('input')?.focus()
  }, [items.length])

  const handleAdd = useCallback(() => {
    wasAdded.current = true
    setFieldValue(name, [...items, { ...newItem }])
  }, [setFieldValue, name, items, newItem])

  const handleRemove = useCallback(
    (index: number) => () => {
      setFieldValue(
        name,
        items.filter((_, itemIndex) => itemIndex !== index),
      )
    },
    [setFieldValue, name, items],
  )

  const isEmpty = items.length === 0
  const hasIncompleteItem = items.some((item) =>
    keyFields.some((key) => !String(getIn(item, key) ?? '').trim()),
  )
  const isAddDisabled = hasIncompleteItem || Boolean(getIn(formik.errors, name))
  const rowFieldsClassName = `${classes.listRowFields} ${classes.formLabels}`

  return (
    <div className={classes.listBox}>
      <div className={classes.listHeader}>
        <GluuText variant="h5" disableThemeColor>
          <span className={classes.listTitle}>{t(title)}</span>
        </GluuText>
        {!viewOnly && (
          <GluuButton
            type="button"
            backgroundColor={themeColors.settings.addPropertyButton.bg}
            textColor={themeColors.settings.addPropertyButton.text}
            useOpacityOnHover
            className={classes.listActionBtn}
            disabled={isAddDisabled}
            onClick={handleAdd}
          >
            <AddIcon className={classes.listActionIcon} />
            {t(addLabel)}
          </GluuButton>
        )}
      </div>
      <div ref={bodyRef} className={classes.listBody}>
        {isEmpty &&
          !isLoading &&
          (viewOnly ? (
            <GluuNoDataText />
          ) : (
            <GluuText variant="span" className={classes.listEmpty} disableThemeColor>
              {t(emptyText)}
            </GluuText>
          ))}
        {rows.map((rowFields, index) => (
          <div key={`${name}.${index}`} className={classes.listRow}>
            <div className={rowFieldsClassName}>
              {rowFields.map((field) => (
                <JansLockFieldRenderer
                  key={`${items.length}.${field.name}`}
                  config={field}
                  formik={formik}
                  fieldItemClass={classes.fieldItem}
                  fieldItemFullWidthClass={classes.fieldItemFullWidth}
                  viewOnly={viewOnly}
                  isLoading={isLoading}
                />
              ))}
              {!viewOnly && (
                <div className={classes.listRowAction}>
                  <GluuButton
                    type="button"
                    backgroundColor={themeColors.settings.removeButton.bg}
                    textColor={themeColors.settings.removeButton.text}
                    useOpacityOnHover
                    className={classes.listActionBtn}
                    onClick={handleRemove(index)}
                  >
                    <DeleteIcon className={classes.listActionIcon} />
                    {t('actions.remove')}
                  </GluuButton>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

const arePropsEqual = (prev: JansLockListEditorProps, next: JansLockListEditorProps): boolean =>
  prev.config === next.config &&
  prev.classes === next.classes &&
  prev.viewOnly === next.viewOnly &&
  prev.isLoading === next.isLoading &&
  hasSameFieldState(prev.formik, next.formik, next.config.name)

export default React.memo(JansLockListEditor, arePropsEqual)
