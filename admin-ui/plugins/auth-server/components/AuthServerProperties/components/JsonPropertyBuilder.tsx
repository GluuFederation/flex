import React, { useState, useCallback, useEffect, useMemo, type JSX } from 'react'
import { DeleteOutline } from '@/components/icons'
import { Accordion, FormGroup, Col } from 'Components'
import { GluuButton } from '@/components'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import GluuInlineInput from 'Routes/Apps/Gluu/GluuInlineInput'
import GluuInputRow from 'Routes/Apps/Gluu/GluuInputRow'
import GluuAutocomplete from 'Routes/Apps/Gluu/GluuAutocomplete'
import GluuSelectRow from 'Routes/Apps/Gluu/GluuSelectRow'
import customColors from '@/customColors'
import { BORDER_RADIUS, CEDARLING_CONFIG_SPACING, SPACING } from '@/constants'
import { useTranslation } from 'react-i18next'
import { getIn } from 'formik'
import { buildKeyCandidates } from '@/utils/stringUtils'
import { REGEX_LEADING_SLASH, REGEX_NON_LOWERCASE_ALPHA } from '@/utils/regex'
import { getFieldPlaceholder } from '@/utils/placeholderUtils'
import type { AutocompleteOption } from 'Routes/Apps/Gluu/types/GluuAutocomplete.types'
import { useStyles } from '../../../common/JsonPropertyBuilder.style'
import useMediaQuery from '@mui/material/useMediaQuery'
import { MOBILE_MEDIA_QUERY } from '@/constants'
import type {
  JsonPropertyBuilderProps,
  AccordionWithSubComponents,
  AppConfiguration,
  StringArrayFieldProps,
  ArrayItemSelectProps,
  PropertyValue,
  EditedPropertyValue,
} from '../types'
import type { JsonPatch } from 'JansConfigApi'
import {
  isString,
  isStringArray,
  isEmptyArray,
  isBoolean,
  isNumber,
  shouldRenderAsBoolean,
  shouldRenderAsString,
  shouldRenderAsStringArray,
  isObjectArray,
  isObject,
  migratingTextIfRenamed,
  sortKeysByFieldType,
  LOGGING_LEVEL_FIELD_KEYS,
  LOGGING_LEVEL_OPTIONS,
} from '../../ConfigApiProperties/utils'
import { PROPERTY_OPTION_VALUES, NESTED_ITEMS_PER_CHUNK } from '../constants'
import { useChunkedCount } from '@/hooks/useChunkedCount'
import { getEditedValueAtPath } from 'Plugins/auth-server/common/propertiesUtils'

const AccordionWithSub = Accordion as AccordionWithSubComponents
const AccordionHeader = AccordionWithSub.Header
const AccordionBody = AccordionWithSub.Body

const toPairs = <T,>(items: T[]): Array<[T, T | null]> => {
  const pairs: Array<[T, T | null]> = []
  for (let i = 0; i < items.length; i += 2) {
    pairs.push([items[i], items[i + 1] ?? null])
  }
  return pairs
}

const ArrayItemSelect = React.memo(
  ({
    index,
    values,
    options,
    label,
    path,
    handler,
    formResetKey,
    allowCustom,
    disabled = false,
  }: ArrayItemSelectProps) => {
    return (
      <GluuAutocomplete
        key={`${path}-${formResetKey}`}
        label={label}
        name={String(index)}
        value={values}
        onChange={(newValues) => handler({ op: 'replace', path, value: newValues })}
        options={options}
        allowCustom={allowCustom}
        disabled={disabled}
        viewOnly={disabled}
      />
    )
  },
)

const NumberField = React.memo(
  ({
    propKey,
    value,
    label,
    path,
    handler,
    lSize,
    formResetKey,
    docCategory = 'json_properties',
    disabled = false,
  }: {
    propKey: string
    value: number
    label: string
    path: string
    handler: (patch: JsonPatch) => void
    lSize: number
    formResetKey: number
    docCategory?: string
    disabled?: boolean
  }) => {
    const [localValue, setLocalValue] = useState<number>(value)

    useEffect(() => {
      setLocalValue(value)
    }, [value])

    const handleChange = useCallback(
      (e: { target: { name: string; value: string } }) => {
        const numVal = Number(e.target.value)
        setLocalValue(numVal)
        handler({ op: 'replace', path, value: numVal })
      },
      [handler, path],
    )

    return (
      <GluuInputRow
        key={`${path}-${formResetKey}`}
        name={propKey}
        type="number"
        lsize={lSize}
        rsize={lSize}
        label={label}
        value={localValue}
        doc_category={docCategory}
        doc_entry={propKey}
        handleChange={handleChange}
        disabled={disabled}
      />
    )
  },
)

const StringArrayField = React.memo(
  ({
    propKey,
    label,
    values,
    options,
    path,
    handler,
    formResetKey,
    allowCustom,
    disabled = false,
  }: StringArrayFieldProps) => {
    return (
      <GluuAutocomplete
        key={`${path}-${formResetKey}`}
        label={label}
        name={propKey}
        doc_category="json_properties"
        value={values}
        onChange={(newValues) => handler({ op: 'replace', path, value: newValues })}
        options={options}
        allowCustom={allowCustom}
        disabled={disabled}
        viewOnly={disabled}
      />
    )
  },
)

const JsonPropertyBuilder = ({
  propKey,
  propValue,
  lSize,
  path: initialPath,
  handler,
  parentIsArray = false,
  schema,
  isRenamedKey = false,
  errors,
  editedTopLevelValue,
  formResetKey = 0,
}: JsonPropertyBuilderProps): JSX.Element => {
  const { t, i18n } = useTranslation()
  const { classes } = useStyles()
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
  const [show, setShow] = useState<boolean>(true)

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
        const fallback = migratingTextIfRenamed(isRenamedKey, key)
        i18n.addResource(i18n.language, 'translation', fallbackKey, fallback, { silent: true })
      }
      return fallbackKey
    },
    [i18n, isRenamedKey],
  )

  const path = initialPath ? `${initialPath}/${propKey}` : `/${propKey}`

  const formikPathSegments = useMemo(() => {
    if (!path || path === '/') return [propKey]
    const trimmed = path.replace(REGEX_LEADING_SLASH, '')
    if (!trimmed) return [propKey]
    return trimmed.split('/')
  }, [path, propKey])

  const currentValue = useMemo<EditedPropertyValue>(() => {
    const editedValue = getEditedValueAtPath(editedTopLevelValue, formikPathSegments)
    return editedValue !== undefined ? editedValue : propValue
  }, [editedTopLevelValue, formikPathSegments, propValue])

  const fieldError = useMemo(() => {
    if (!errors) return undefined
    return getIn(errors, formikPathSegments)
  }, [errors, formikPathSegments])

  const renderError = useCallback(() => {
    if (!fieldError) return null

    let errorMessage: string | null

    if (Array.isArray(fieldError)) {
      const firstScalar = fieldError.find((item) => typeof item === 'string' && item.trim() !== '')
      errorMessage = firstScalar || null
    } else if (typeof fieldError === 'string') {
      errorMessage = fieldError
    } else if (typeof fieldError === 'object' && fieldError !== null) {
      return null
    } else {
      errorMessage = String(fieldError)
    }

    if (!errorMessage || errorMessage.trim() === '') return null

    return (
      <div className={classes.errorContainer}>
        <FormGroup row className={classes.formGroupNoMargin}>
          <Col sm={10}>
            <FormGroup row className={classes.formGroupNoMargin}>
              <Col sm={lSize}></Col>
              <Col sm={lSize} className={classes.errorCol}>
                <GluuText
                  variant="small"
                  className={`text-danger ${classes.errorText}`}
                  disableThemeColor
                >
                  {errorMessage}
                </GluuText>
              </Col>
            </FormGroup>
          </Col>
        </FormGroup>
      </div>
    )
  }, [fieldError, lSize, classes])

  const removeHandler = useCallback(() => {
    const patch: JsonPatch = {
      path,
      op: 'remove',
    }
    handler(patch)
    setShow(false)
  }, [path, handler])

  const selectFormikAdapter = useMemo(
    () => ({
      handleChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        handler({ op: 'replace', path, value: event.target.value })
      },
      handleBlur: () => {},
    }),
    [handler, path],
  )

  const sortedObjectKeys = useMemo(() => {
    if (!isObject(propValue)) return []
    const objVal = propValue as AppConfiguration
    return sortKeysByFieldType(Object.keys(objVal), objVal as Record<string, PropertyValue>)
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
          key={`${path}-${formResetKey}`}
          id={propKey}
          name={propKey}
          lsize={lSize}
          rsize={lSize}
          label={getLocalizedLabelKey(propKey)}
          isBoolean={true}
          handler={handler}
          value={propValue as boolean}
          parentIsArray={parentIsArray}
          path={path}
          showSaveButtons={false}
          disabled={isMobile}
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
          name={propKey}
          value={typeof currentValue === 'string' ? currentValue : (propValue as string)}
          formik={selectFormikAdapter}
          values={LOGGING_LEVEL_OPTIONS}
          lsize={lSize}
          rsize={lSize}
          doc_category="json_properties"
          doc_entry={propKey}
          showError={typeof fieldError === 'string'}
          errorMessage={typeof fieldError === 'string' ? fieldError : undefined}
          disabled={isMobile}
        />
      )
    }

    return (
      <>
        <GluuInlineInput
          key={`${path}-${formResetKey}`}
          id={propKey}
          name={propKey}
          lsize={lSize}
          rsize={lSize}
          label={getLocalizedLabelKey(propKey)}
          handler={handler}
          value={propValue as string}
          parentIsArray={parentIsArray}
          path={path}
          showSaveButtons={false}
          placeholder={getFieldPlaceholder(t, getLocalizedLabelKey(propKey))}
          disabled={isMobile}
        />
        {renderError()}
      </>
    )
  }

  if (isNumber(propValue)) {
    return (
      <>
        <NumberField
          propKey={propKey}
          value={typeof currentValue === 'number' ? currentValue : (propValue as number)}
          label={getLocalizedLabelKey(propKey)}
          path={path}
          handler={handler}
          lSize={lSize}
          formResetKey={formResetKey}
          disabled={isMobile}
        />
        {renderError()}
      </>
    )
  }

  if (isStringArray(propValue) || isEmptyArray(propValue) || shouldRenderAsStringArray(schema)) {
    const loadedValues = Array.isArray(propValue) ? (propValue as string[]) : []
    const arrayValues = Array.isArray(currentValue) ? (currentValue as string[]) : loadedValues
    const enumOptions = [
      ...new Set([
        ...(schema?.items?.enum || PROPERTY_OPTION_VALUES[propKey] || []),
        ...loadedValues,
        ...arrayValues,
      ]),
    ]
    const selectOptions: AutocompleteOption[] = enumOptions.map((v: string) => ({
      value: v,
      label: v,
    }))
    return (
      <>
        <StringArrayField
          propKey={propKey}
          label={t(getLocalizedLabelKey(propKey))}
          values={arrayValues}
          options={selectOptions}
          path={path}
          handler={handler}
          formResetKey={formResetKey}
          allowCustom={!schema?.items?.enum}
          disabled={isMobile}
        />
        {renderError()}
      </>
    )
  }

  if (isObjectArray(propValue)) {
    const arrayValue = (Array.isArray(propValue) ? propValue : []) as AppConfiguration[]
    const isArrayOfArrays = arrayValue.every((nestedValue) => Array.isArray(nestedValue))

    if (isArrayOfArrays) {
      const loadedRows = arrayValue as string[][]
      const stringRows = (Array.isArray(currentValue) ? currentValue : loadedRows) as string[][]
      const allValues = new Set<string>(PROPERTY_OPTION_VALUES[propKey] ?? [])
      for (const subArray of [...loadedRows, ...stringRows]) {
        for (const item of subArray) {
          if (item != null) allValues.add(item)
        }
      }
      const multiSelectOptions: AutocompleteOption[] = Array.from(allValues).map((v) => ({
        value: v,
        label: v,
      }))
      const rowItems = stringRows
        .slice(0, renderedNestedCount)
        .map((nestedValue, index) => ({ nestedValue, index }))
      const paired = toPairs(rowItems)

      return (
        <Accordion className={`${classes.accordionSpacing} b-primary`} initialOpen>
          <AccordionHeader>
            <GluuText variant="span">{t(getLocalizedLabelKey(propKey))}</GluuText>
          </AccordionHeader>
          <AccordionBody>
            {paired.map(([leftItem, rightItem]) => (
              <FormGroup
                row
                className={classes.arrayPairRow}
                key={`pair-${leftItem.index}-${rightItem?.index ?? 'none'}`}
              >
                <Col sm={12} md={6} className={classes.arrayPairCol}>
                  <ArrayItemSelect
                    index={leftItem.index}
                    values={leftItem.nestedValue}
                    options={multiSelectOptions}
                    label={t(getLocalizedLabelKey(String(leftItem.index)))}
                    path={`${path}/${leftItem.index}`}
                    handler={handler}
                    formResetKey={formResetKey}
                    allowCustom={!schema?.items?.enum}
                    disabled={isMobile}
                  />
                </Col>
                <Col sm={12} md={6} className={classes.arrayPairCol}>
                  {rightItem && (
                    <ArrayItemSelect
                      index={rightItem.index}
                      values={rightItem.nestedValue}
                      options={multiSelectOptions}
                      label={t(getLocalizedLabelKey(String(rightItem.index)))}
                      path={`${path}/${rightItem.index}`}
                      handler={handler}
                      formResetKey={formResetKey}
                      allowCustom={!schema?.items?.enum}
                      disabled={isMobile}
                    />
                  )}
                </Col>
              </FormGroup>
            ))}
          </AccordionBody>
        </Accordion>
      )
    }

    return (
      <Accordion className={`${classes.accordionSpacing} b-primary`} initialOpen>
        <AccordionHeader>
          <div className={classes.accordionHeaderRow}>
            <GluuText variant="span">{t(getLocalizedLabelKey(propKey))}</GluuText>
          </div>
        </AccordionHeader>
        <AccordionBody>
          {arrayValue.length === 0 ? (
            <GluuText variant="span">{t('messages.no_data_available')}</GluuText>
          ) : (
            arrayValue.slice(0, renderedNestedCount).map((nestedValue, index) => (
              <div key={String(index)} className={classes.nestedAccordionItem}>
                <JsonPropertyBuilder
                  propKey={String(index)}
                  propValue={nestedValue}
                  handler={handler}
                  lSize={lSize}
                  parentIsArray={true}
                  path={path}
                  errors={errors}
                  editedTopLevelValue={editedTopLevelValue}
                  formResetKey={formResetKey}
                />
              </div>
            ))
          )}
        </AccordionBody>
      </Accordion>
    )
  }

  if (isObject(propValue)) {
    const objectValue = propValue as AppConfiguration
    return (
      <div>
        {show && (
          <Accordion className={`${classes.accordionSpacing} b-primary`} initialOpen>
            <AccordionHeader>
              <div className={classes.accordionHeaderRow}>
                <GluuText variant="span">{t(getLocalizedLabelKey(propKey))}</GluuText>
                {parentIsArray && !isMobile && (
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
              {Object.keys(objectValue).length === 0 ? (
                <GluuText variant="span">{t('messages.no_data_available')}</GluuText>
              ) : (
                <div className={classes.objectFieldsGrid}>
                  {sortedObjectKeys.slice(0, renderedNestedCount).map((objKey) => {
                    const nestedValue = objectValue[objKey]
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
                        <JsonPropertyBuilder
                          propKey={objKey}
                          propValue={nestedValue}
                          handler={handler}
                          lSize={12}
                          parentIsArray={false}
                          path={path}
                          errors={errors}
                          editedTopLevelValue={editedTopLevelValue}
                          formResetKey={formResetKey}
                        />
                      </div>
                    )
                  })}
                </div>
              )}
            </AccordionBody>
          </Accordion>
        )}
      </div>
    )
  }

  return <></>
}

export default React.memo(JsonPropertyBuilder)
