import React, { useState, use, useCallback, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Close } from '@/components/icons'
import { OPACITY } from '@/constants'
import GluuLabel from './GluuLabel'
import GluuToggle from './GluuToggle'
import GluuAutocomplete from './GluuAutocomplete'
import type { AutocompleteOption } from './types/GluuAutocomplete.types'
import applicationStyle from '@/routes/Apps/Gluu/styles/applicationStyle'
import { useStyles } from '@/routes/Apps/Gluu/styles/GluuInlineInput.style'
import { Col, FormGroup, Input, Button } from 'Components'
import { ThemeContext } from 'Context/theme/themeContext'
import customColors from '@/customColors'
import type { JsonPatch } from 'JansConfigApi'
import type { GluuInlineInputProps, ThemeContextValue } from './types'

const GluuInlineInput = ({
  label,
  name,
  type = 'text',
  value,
  required = false,
  lsize = 3,
  rsize = 9,
  isBoolean,
  isArray,
  handler,
  options,
  path,
  doc_category = 'json_properties',
  disabled = false,
  id,
  showSaveButtons = true,
  placeholder,
}: GluuInlineInputProps) => {
  const { classes } = useStyles()
  const { t } = useTranslation()
  const theme = use(ThemeContext) as ThemeContextValue
  const selectedTheme = theme.state.theme
  const [show, setShow] = useState(false)
  const [correctValue, setCorrectValue] = useState<string[]>([])
  const [data, setData] = useState<string | number | boolean>(
    value !== undefined && !Array.isArray(value) ? (value as string | number | boolean) : '',
  )

  useEffect(() => {
    if (value !== undefined && !Array.isArray(value)) {
      setData(value as string | number | boolean)
    }
  }, [value])

  const isValidPath = useMemo(() => path && typeof path === 'string' && path.trim() !== '', [path])

  const onValueChanged = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (disabled) {
        return
      }
      const nextValue = isBoolean ? e.target.checked : e.target.value
      setData(nextValue)
      if (showSaveButtons) {
        setShow(true)
      } else if (isValidPath) {
        const patch: JsonPatch = {
          op: 'replace',
          path: path as string,
          value: nextValue,
        }
        handler(patch)
      }
    },
    [disabled, isBoolean, showSaveButtons, isValidPath, path, handler],
  )

  const handleTypeAheadChange = useCallback(
    (selectedOptions: (string | Record<string, string>)[]) => {
      if (disabled) {
        return
      }
      const object = selectedOptions.filter(
        (item): item is Record<string, string> => typeof item === 'object',
      )
      const arrayItems = selectedOptions.filter(
        (item): item is string => typeof item !== 'object',
      ) as string[]

      for (const obj of object) {
        if (!obj.tokenEndpointAuthMethodsSupported) {
          const value = obj[name]
          if (typeof value === 'string') {
            arrayItems.push(value)
          }
        } else {
          const value = obj.tokenEndpointAuthMethodsSupported
          if (typeof value === 'string') {
            arrayItems.push(value)
          }
        }
      }
      setCorrectValue(arrayItems)
      if (showSaveButtons) {
        setShow(true)
      } else if (isValidPath) {
        const patch: JsonPatch = {
          op: 'replace',
          path: path as string,
          value: arrayItems,
        }
        handler(patch)
      }
    },
    [disabled, name, showSaveButtons, isValidPath, path, handler],
  )

  const onAccept = useCallback(() => {
    if (disabled || !isValidPath) {
      return
    }
    const patch: JsonPatch = {
      op: 'replace',
      path,
      value: isArray ? correctValue : data,
    } as JsonPatch
    handler(patch)
    setShow((prev) => !prev)
  }, [disabled, isValidPath, isArray, correctValue, data, handler, path])

  const onCancel = useCallback(() => {
    setCorrectValue([])
    setShow((prev) => !prev)
  }, [])

  const disabledStyle = useMemo(
    () => (disabled ? { cursor: 'not-allowed', opacity: OPACITY.PLACEHOLDER } : {}),
    [disabled],
  )

  const filteredValue = useMemo(
    () => (Array.isArray(value) ? value.filter((item) => item != null) : []),
    [value],
  )

  const filteredOptions = useMemo<AutocompleteOption[]>(
    () =>
      Array.isArray(options)
        ? options.filter((item) => item != null).map((item) => ({ value: item, label: item }))
        : [],
    [options],
  )
  const resolvedId = id || name
  return (
    <FormGroup row>
      <Col sm={10}>
        <FormGroup row>
          <GluuLabel
            label={label}
            size={lsize}
            required={required}
            doc_category={doc_category}
            doc_entry={name}
          />
          <Col sm={rsize}>
            {!isBoolean && !isArray && (
              <Input
                id={resolvedId}
                data-testid={resolvedId}
                name={name}
                type={type}
                defaultValue={String(data)}
                onChange={onValueChanged}
                disabled={disabled}
                style={disabledStyle}
                placeholder={disabled ? t('messages.no_data_available') : placeholder}
              />
            )}
            {isBoolean && (
              <GluuToggle
                id={resolvedId}
                data-testid={resolvedId}
                name={name}
                handler={onValueChanged}
                value={Boolean(data)}
                disabled={disabled}
              />
            )}
            {isArray && (
              <GluuAutocomplete
                hideLabel
                allowCustom
                name={name}
                label={label}
                value={filteredValue}
                options={filteredOptions}
                onChange={handleTypeAheadChange}
                disabled={disabled}
              />
            )}
          </Col>
        </FormGroup>
      </Col>
      <Col sm={2}>
        {show && showSaveButtons && !disabled && (
          <>
            <Button
              color={`primary-${selectedTheme}`}
              style={applicationStyle.buttonStyle}
              size="sm"
              onClick={onAccept}
            >
              <Check fontSize="small" className={classes.actionButton} />
            </Button>
            <Button
              style={{
                backgroundColor: customColors.accentRed,
                color: customColors.white,
                border: 'none',
              }}
              size="sm"
              onClick={onCancel}
            >
              <Close fontSize="small" className={classes.actionButton} />
            </Button>
          </>
        )}
      </Col>
    </FormGroup>
  )
}

export default GluuInlineInput
