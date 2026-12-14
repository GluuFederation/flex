import React, { useState, useMemo, useCallback, useEffect, type JSX } from 'react'
import { DeleteOutline } from '@/components/icons'
import { Accordion, FormGroup, Col } from 'Components'
import { GluuButton } from '@/components'
import GluuInlineInput from 'Routes/Apps/Gluu/GluuInlineInput'
import GluuInputRow from 'Routes/Apps/Gluu/GluuInputRow'
import GluuAutocomplete from 'Routes/Apps/Gluu/GluuAutocomplete'
import GluuSelectRow from 'Routes/Apps/Gluu/GluuSelectRow'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { useTranslation } from 'react-i18next'
import { getIn } from 'formik'
import customColors from '@/customColors'
import { BORDER_RADIUS, CEDARLING_CONFIG_SPACING, SPACING } from '@/constants'
import { buildKeyCandidates } from '@/utils/stringUtils'
import { REGEX_LEADING_SLASH, REGEX_FORWARD_SLASH, REGEX_NON_LOWERCASE_ALPHA } from '@/utils/regex'
import { getFieldPlaceholder } from '@/utils/placeholderUtils'
import { useStyles } from '../../../common/JsonPropertyBuilder.style'
import {
  ERROR_CONTAINER_STYLE,
  FORM_GROUP_STYLE,
  ERROR_COL_STYLE,
  ERROR_TEXT_STYLE,
} from './styles'
import type { AutocompleteOption } from 'Routes/Apps/Gluu/types/GluuAutocomplete.types'
import useMediaQuery from '@mui/material/useMediaQuery'
import { MOBILE_MEDIA_QUERY } from '@/constants'
import type { JsonPropertyBuilderConfigApiProps, AccordionWithSubComponents } from '../types'
import type { JsonPatch } from 'JansConfigApi'
import {
  isNumber,
  isBoolean,
  isString,
  isStringArray,
  shouldRenderAsBoolean,
  shouldRenderAsString,
  shouldRenderAsStringArray,
  shouldRenderAsNumber,
  getBooleanValue,
  getStringValue,
  getNumberValue,
  getStringArrayValue,
  generateLabel,
  isObject,
  isObjectArray,
  LOGGING_LEVEL_FIELD_KEYS,
  LOGGING_LEVEL_OPTIONS,
  NESTED_ITEMS_PER_CHUNK,
} from '../utils'
import { useChunkedCount } from '@/hooks/useChunkedCount'
import type { AppConfiguration } from '../../AuthServerProperties/types'
import { getEditedValueAtPath } from 'Plugins/auth-server/common/propertiesUtils'

const AccordionWithSub = Accordion as AccordionWithSubComponents
const AccordionHeader = AccordionWithSub.Header
const AccordionBody = AccordionWithSub.Body

const JsonPropertyBuilderConfigApi = ({
  propKey,
  propValue,
  lSize,
  path: initialPath,
  handler,
  parentIsArray = false,
  schema,
  doc_category = 'json_properties',
  tooltipPropKey = '',
  parent,
  disabled = false,
  errors,
  editedTopLevelValue,
}: JsonPropertyBuilderConfigApiProps): JSX.Element => {
  const { t, i18n } = useTranslation()
  const { classes } = useStyles()
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
  const [show, setShow] = useState(true)

  const getLocalizedLabelKey = useCallback(
    (key: string): string => {
      const candidates = buildKeyCandidates(key)

      for (const candidate of candidates) {
        const i18nKey = `fields.${candidate}`
        if (i18n.exists(i18nKey)) {
          return i18nKey
        }
      }

      const fallbackKey = `fields.${key}`
      if (!i18n.exists(fallbackKey)) {
        i18n.addResource(i18n.language, 'translation', fallbackKey, generateLabel(key), {
          silent: true,
        })
      }
      return fallbackKey
    },
    [i18n],
  )

  useEffect(() => {
    setShow(true)
  }, [propValue])

  const path = useMemo(() => {
    if (!initialPath) {
      return `/${propKey}`
    }
    if (parentIsArray && !isNaN(parseInt(propKey))) {
      return initialPath
    }
    return `${initialPath}/${propKey}`
  }, [initialPath, propKey, parentIsArray])

  const uniqueId = useMemo(
    () => path.replace(REGEX_FORWARD_SLASH, '-').substring(1) || propKey,
    [path, propKey],
  )

  const formikPath = useMemo(() => {
    if (!path) return propKey
    return path.replace(REGEX_LEADING_SLASH, '').replace(REGEX_FORWARD_SLASH, '.')
  }, [path, propKey])

  const fieldError = useMemo(() => {
    if (!errors) return undefined
    return getIn(errors, formikPath)
  }, [errors, formikPath])

  const editedValue = useMemo(
    () =>
      getEditedValueAtPath(editedTopLevelValue, path.replace(REGEX_LEADING_SLASH, '').split('/')),
    [editedTopLevelValue, path],
  )

  const removeHandler = useCallback(() => {
    if (!show) {
      return
    }

    const patch: JsonPatch = {
      path,
      op: 'remove',
    }

    setShow(false)
    handler(patch)
  }, [path, handler, show])

  const renderError = useCallback(() => {
    if (!fieldError) return null
    if (typeof fieldError === 'object' && fieldError !== null) return null
    return (
      <div style={ERROR_CONTAINER_STYLE}>
        <FormGroup row style={FORM_GROUP_STYLE}>
          <Col sm={10}>
            <FormGroup row style={FORM_GROUP_STYLE}>
              <Col sm={lSize}></Col>
              <Col sm={lSize} style={ERROR_COL_STYLE}>
                <div className="text-danger small" style={ERROR_TEXT_STYLE}>
                  {String(fieldError)}
                </div>
              </Col>
            </FormGroup>
          </Col>
        </FormGroup>
      </div>
    )
  }, [fieldError, lSize])

  const selectFormikAdapter = useMemo(
    () => ({
      handleChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        if (!path) return
        handler({ op: 'replace', path, value: event.target.value })
      },
      handleBlur: () => {},
    }),
    [handler, path],
  )

  const loadedArrayValues = useMemo(
    () =>
      isStringArray(propValue) || shouldRenderAsStringArray(schema)
        ? getStringArrayValue(propValue, schema)
        : [],
    [propValue, schema],
  )

  const arrayValues = useMemo(
    () =>
      isStringArray(propValue) || shouldRenderAsStringArray(schema)
        ? getStringArrayValue(
            Array.isArray(editedValue) ? (editedValue as string[]) : propValue,
            schema,
          )
        : [],
    [propValue, editedValue, schema],
  )

  const selectOptions = useMemo<AutocompleteOption[]>(() => {
    if (!isStringArray(propValue) && !shouldRenderAsStringArray(schema)) return []
    const enumOptions = Array.from(
      new Set(schema?.items?.enum || [...loadedArrayValues, ...arrayValues]),
    )
    return enumOptions.map((v: string) => ({ value: v, label: v }))
  }, [propValue, schema, loadedArrayValues, arrayValues])

  const sortedObjectKeys = useMemo(() => {
    if (!isObject(propValue)) return []
    const objVal = propValue as AppConfiguration
    const allKeys = Object.keys(objVal)
    const inputKeys = allKeys.filter((k) => {
      const v = objVal[k]
      return typeof v === 'string' || typeof v === 'number'
    })
    const booleanKeys = allKeys.filter((k) => typeof objVal[k] === 'boolean')
    const arrKeys = allKeys.filter((k) => {
      const v = objVal[k]
      return Array.isArray(v) && !isObjectArray(v)
    })
    const complexKeys = allKeys.filter((k) => isObject(objVal[k]) || isObjectArray(objVal[k]))
    return [...inputKeys, ...booleanKeys, ...arrKeys, ...complexKeys]
  }, [propValue])

  const nestedItemCount =
    Array.isArray(propValue) && isObjectArray(propValue)
      ? propValue.length
      : sortedObjectKeys.length
  const renderedNestedCount = useChunkedCount(nestedItemCount, NESTED_ITEMS_PER_CHUNK, {
    initialCount: NESTED_ITEMS_PER_CHUNK,
  })

  if (isBoolean(propValue) || shouldRenderAsBoolean(schema)) {
    return (
      <>
        <GluuInlineInput
          id={uniqueId}
          name={tooltipPropKey || propKey}
          lsize={lSize}
          rsize={lSize}
          label={getLocalizedLabelKey(propKey)}
          isBoolean={true}
          handler={handler}
          value={getBooleanValue(propValue, schema)}
          parentIsArray={parentIsArray}
          path={path}
          doc_category={doc_category}
          disabled={disabled}
          showSaveButtons={false}
        />
        {renderError()}
      </>
    )
  }

  if (isString(propValue) || shouldRenderAsString(schema)) {
    const normalizedKey = propKey.toLowerCase().replace(REGEX_NON_LOWERCASE_ALPHA, '')
    const isLoggingLevelField = LOGGING_LEVEL_FIELD_KEYS.has(normalizedKey)

    if (isLoggingLevelField) {
      return (
        <GluuSelectRow
          label={getLocalizedLabelKey(propKey)}
          name={tooltipPropKey || propKey}
          value={getStringValue(typeof editedValue === 'string' ? editedValue : propValue, schema)}
          formik={selectFormikAdapter}
          values={LOGGING_LEVEL_OPTIONS}
          lsize={lSize}
          rsize={lSize}
          doc_category={doc_category}
          doc_entry={tooltipPropKey || propKey}
          disabled={disabled}
          showError={typeof fieldError === 'string'}
          errorMessage={typeof fieldError === 'string' ? fieldError : undefined}
        />
      )
    }

    const isPasswordField = propKey.toLowerCase().includes('password')

    if (isPasswordField) {
      return (
        <>
          <GluuInputRow
            name={tooltipPropKey || propKey}
            type="password"
            lsize={lSize}
            rsize={lSize}
            label={getLocalizedLabelKey(propKey)}
            value={getStringValue(propValue, schema)}
            doc_category={doc_category}
            doc_entry={tooltipPropKey || propKey}
            disabled={disabled}
            allowPasswordToggleWhenDisabled
            placeholder={getFieldPlaceholder(t, getLocalizedLabelKey(propKey))}
          />
          {renderError()}
        </>
      )
    }

    return (
      <>
        <GluuInlineInput
          id={uniqueId}
          name={tooltipPropKey || propKey}
          lsize={lSize}
          rsize={lSize}
          label={getLocalizedLabelKey(propKey)}
          handler={handler}
          value={getStringValue(propValue, schema)}
          parentIsArray={parentIsArray}
          path={path}
          doc_category={doc_category}
          disabled={disabled}
          showSaveButtons={false}
          placeholder={getFieldPlaceholder(t, getLocalizedLabelKey(propKey))}
        />
        {renderError()}
      </>
    )
  }

  if (isNumber(propValue, schema) || shouldRenderAsNumber(schema)) {
    return (
      <>
        <GluuInputRow
          name={tooltipPropKey || propKey}
          type="number"
          lsize={lSize}
          rsize={lSize}
          label={getLocalizedLabelKey(propKey)}
          value={
            getNumberValue(typeof editedValue === 'number' ? editedValue : propValue, schema) ?? 0
          }
          doc_category={doc_category}
          doc_entry={tooltipPropKey || propKey}
          disabled={disabled}
          handleChange={(e) => {
            if (!path) return
            const patch: JsonPatch = {
              op: 'replace',
              path,
              value: Number(e.target.value),
            }
            handler(patch)
          }}
        />
        {renderError()}
      </>
    )
  }

  if (isStringArray(propValue) || shouldRenderAsStringArray(schema)) {
    return (
      <>
        <GluuAutocomplete
          label={t(getLocalizedLabelKey(propKey))}
          name={tooltipPropKey || propKey}
          doc_category={doc_category}
          value={arrayValues}
          onChange={(newValues) => {
            if (!path) return
            handler({ op: 'replace', path, value: newValues })
          }}
          options={selectOptions}
          allowCustom={!schema?.items?.enum}
          disabled={disabled}
          viewOnly={disabled}
        />
        {renderError()}
      </>
    )
  }

  if (isObjectArray(propValue)) {
    const arrayValue = (Array.isArray(propValue) ? propValue : []) as AppConfiguration[]
    return (
      <Accordion className={`${classes.accordionSpacing} b-primary`} initialOpen>
        <AccordionHeader>
          <span>{t(getLocalizedLabelKey(propKey))}</span>
        </AccordionHeader>
        <AccordionBody>
          {arrayValue.length === 0 ? (
            <GluuText variant="span">{t('messages.no_data_available')}</GluuText>
          ) : (
            arrayValue.slice(0, renderedNestedCount).map((item, index) => {
              const itemPath = `${path}/${index}`
              const itemObj = item as AppConfiguration
              const itemIdentifier =
                (itemObj.directory as string) || (itemObj.name as string) || `item-${index}`
              const stableKey = `${path}-${itemIdentifier}`
              return (
                <div key={stableKey} className={classes.nestedAccordionItem}>
                  <JsonPropertyBuilderConfigApi
                    propKey={String(index)}
                    propValue={item}
                    handler={handler}
                    lSize={lSize}
                    parentIsArray={true}
                    parent={propKey}
                    path={itemPath}
                    doc_category={doc_category}
                    disabled={disabled}
                    errors={errors}
                    editedTopLevelValue={editedTopLevelValue}
                  />
                </div>
              )
            })
          )}
        </AccordionBody>
      </Accordion>
    )
  }

  if (isObject(propValue)) {
    const isArrayItem = !isNaN(parseInt(propKey))

    const getLabelForArrayItem = (): string => {
      if (parent && isNaN(parseInt(parent))) {
        return `${generateLabel(parent)} ${parseInt(propKey) + 1}`
      }
      return `Item ${parseInt(propKey) + 1}`
    }
    const displayLabel = isArrayItem ? getLabelForArrayItem() : t(getLocalizedLabelKey(propKey))

    return (
      <>
        {show && (
          <Accordion className={`${classes.accordionSpacing} b-primary`} initialOpen>
            <AccordionHeader>
              <div className={classes.accordionHeaderRow}>
                <GluuText variant="span">{displayLabel}</GluuText>
                {parentIsArray && !isMobile && !disabled && (
                  <GluuButton
                    type="button"
                    className="remove-btn"
                    onClick={removeHandler}
                    backgroundColor={customColors.accentRed}
                    textColor={customColors.white}
                    borderColor={customColors.accentRed}
                    fontSize="14px"
                    fontWeight={600}
                    minHeight={36}
                    borderRadius={BORDER_RADIUS.SMALL}
                    padding={`${CEDARLING_CONFIG_SPACING.RADIO_LABEL_MB}px ${SPACING.SECTION_GAP / 2}px`}
                    useOpacityOnHover
                  >
                    <DeleteOutline className={classes.removeButtonIcon} aria-hidden />
                    {t('actions.remove')}
                  </GluuButton>
                )}
              </div>
            </AccordionHeader>
            <AccordionBody>
              {Object.keys(propValue as AppConfiguration).length === 0 ? (
                <GluuText variant="span">{t('messages.no_data_available')}</GluuText>
              ) : (
                <div className={classes.objectFieldsGrid}>
                  {sortedObjectKeys.slice(0, renderedNestedCount).map((objKey) => {
                    const objVal = propValue as AppConfiguration
                    let tooltipKey = ''

                    if (isNaN(parseInt(propKey))) {
                      tooltipKey = `${propKey}.${objKey}`
                    } else if (parent) {
                      tooltipKey = `${parent}.${objKey}`
                    }

                    const nestedValue = objVal[objKey]
                    const isComplex = isObject(nestedValue) || isObjectArray(nestedValue)
                    return (
                      <div
                        key={objKey}
                        className={
                          isComplex || sortedObjectKeys.length === 1
                            ? classes.objectFieldItemFullWidth
                            : classes.objectFieldItem
                        }
                      >
                        <JsonPropertyBuilderConfigApi
                          propKey={objKey}
                          tooltipPropKey={tooltipKey}
                          propValue={nestedValue}
                          handler={handler}
                          lSize={12}
                          parentIsArray={false}
                          path={path}
                          doc_category={doc_category}
                          disabled={disabled}
                          errors={errors}
                          editedTopLevelValue={editedTopLevelValue}
                        />
                      </div>
                    )
                  })}
                </div>
              )}
            </AccordionBody>
          </Accordion>
        )}
      </>
    )
  }

  return <></>
}

export default React.memo(JsonPropertyBuilderConfigApi)
