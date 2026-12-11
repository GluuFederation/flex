import React, { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import Autocomplete from '@mui/material/Autocomplete'
import TextField from '@mui/material/TextField'
import useMediaQuery from '@mui/material/useMediaQuery'
import { MOBILE_MEDIA_QUERY } from '@/constants'
import { Check as CheckIcon, Close as CloseIcon, HelpOutline } from '@/components/icons'
import { ChevronIcon } from '@/components/SVG'
import { Col, FormGroup } from 'Components'
import { GluuBadge } from '@/components/GluuBadge'
import GluuLabel from './GluuLabel'
import GluuTooltip from './GluuTooltip'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { DEFAULT_THEME } from '@/context/theme/constants'
import { useStyles } from './styles/GluuAutocomplete.style'
import GluuText from './GluuText'
import type { ModifierArguments, Obj, Placement } from '@popperjs/core'
import type { GluuAutocompleteProps } from './types/GluuAutocomplete.types'

const NEW_SELECTION_PREFIX = 'new-selection:'

const sameWidthModifier = ({ state }: ModifierArguments<Obj>): void => {
  const w = `${state.rects.reference.width}px`
  state.elements.popper.style.setProperty('width', w)
  state.elements.popper.style.setProperty('min-width', w)
}

const GluuAutocomplete = ({
  label,
  name,
  value,
  options,
  onChange,
  onBlur,
  disabled = false,
  viewOnly = false,
  placeholder,
  allowCustom = false,
  onSearch,
  isLoading = false,
  onRemoveField,
  doc_category,
  doc_entry,
  isDirect = false,
  surfaceColor,
  contrastOptionHover,
  withWrapper = true,
  hideLabel = false,
  required = false,
  showError = false,
  errorMessage,
  helperText,
  hideHelperWhenSelected = false,
  compactSelectionSpacing = false,
}: GluuAutocompleteProps) => {
  const { t, i18n } = useTranslation()
  const docEntry = doc_entry || name
  const showHelp = Boolean(
    doc_category &&
    docEntry &&
    (isDirect || i18n.exists(`documentation.${doc_category}.${docEntry}`)),
  )
  const { state: themeState } = useTheme()
  const selectedTheme = themeState?.theme ?? DEFAULT_THEME
  const themeColors = React.useMemo(() => getThemeColor(selectedTheme), [selectedTheme])
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
  const hideControls = viewOnly || disabled || isMobile
  const { classes } = useStyles({
    themeColors,
    allowCustom,
    surfaceColor,
    contrastOptionHover,
    withWrapper,
    compactSelectionSpacing,
    hideControls,
  })

  const resolvedHelperText = helperText ?? t('messages.multi_select_hint')

  const optionValues = React.useMemo(
    () => [...new Set(options.map((o) => (typeof o === 'string' ? o : o.value)))],
    [options],
  )
  const labelByValue = React.useMemo(() => {
    const map: Record<string, string> = {}
    for (const o of options) {
      if (typeof o !== 'string') map[o.value] = o.label
    }
    return map
  }, [options])
  const getDisplayLabel = useCallback(
    (val: string) =>
      val.startsWith(NEW_SELECTION_PREFIX)
        ? val.slice(NEW_SELECTION_PREFIX.length)
        : (labelByValue[val] ?? val),
    [labelByValue],
  )

  const selectedItems = React.useMemo(
    () =>
      Array.isArray(value)
        ? [...new Set(value.filter((v): v is string => typeof v === 'string'))]
        : [],
    [value],
  )

  const [inputValue, setInputValue] = React.useState('')
  const lockedPlacementRef = React.useRef<Placement | null>(null)

  const autocompleteOptions = React.useMemo(
    () =>
      allowCustom
        ? [...optionValues, ...selectedItems.filter((s) => !optionValues.includes(s))]
        : optionValues,
    [allowCustom, optionValues, selectedItems],
  )

  const popperSlotProps = React.useMemo(
    () => ({
      paper: { className: classes.dropdownPaper },
      popper: {
        placement: 'bottom-start' as const,
        className: classes.popperRoot,
        modifiers: [
          {
            name: 'computeStyles',
            options: { adaptive: false, gpuAcceleration: false },
          },
          {
            name: 'sameWidth',
            enabled: true,
            phase: 'afterWrite' as const,
            fn: sameWidthModifier,
          },
          {
            name: 'lockPlacement',
            enabled: true,
            phase: 'main' as const,
            requires: ['flip'],
            fn: ({ state }: ModifierArguments<Obj>) => {
              if (lockedPlacementRef.current == null) {
                lockedPlacementRef.current = state.placement
              } else if (state.placement !== lockedPlacementRef.current) {
                state.placement = lockedPlacementRef.current
                state.reset = true
              }
            },
          },
        ],
      },
    }),
    [classes.dropdownPaper, classes.popperRoot],
  )

  const handleChange = useCallback(
    (_event: React.SyntheticEvent, newValue: string[]) => {
      const normalized = newValue
        .map((v) =>
          typeof v === 'string' && v.startsWith(NEW_SELECTION_PREFIX)
            ? v.slice(NEW_SELECTION_PREFIX.length)
            : v,
        )
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      onChange(normalized)
      setInputValue('')
    },
    [onChange],
  )

  const filterOptions = useCallback(
    (opts: string[], state: { inputValue: string }) => {
      const query = state.inputValue.trim().toLowerCase()
      const filtered = opts.filter((o) => getDisplayLabel(o).toLowerCase().includes(query))
      if (
        allowCustom &&
        query &&
        !opts.some((o) => getDisplayLabel(o).toLowerCase() === query) &&
        !selectedItems.some((s) => getDisplayLabel(s).toLowerCase() === query)
      ) {
        filtered.push(`${NEW_SELECTION_PREFIX}${state.inputValue.trim()}`)
      }
      return filtered
    },
    [allowCustom, selectedItems, getDisplayLabel],
  )

  if (viewOnly) {
    return (
      <FormGroup row>
        {!hideLabel && (
          <GluuLabel
            label={label}
            size={12}
            required={required}
            doc_category={doc_category}
            doc_entry={docEntry}
            isDirect={isDirect}
          />
        )}
        <Col sm={12}>
          <div className={classes.readOnlyBox}>
            {selectedItems.length === 0 && (
              <GluuText variant="span" className={classes.readOnlyEmpty} disableThemeColor>
                {t('messages.no_data_available')}
              </GluuText>
            )}
            {selectedItems.map((item) => (
              <GluuBadge
                key={item}
                size="md"
                pill
                wrap
                backgroundColor={themeColors.badges.filledBadgeBg}
                textColor={themeColors.badges.filledBadgeText}
                borderColor="transparent"
                className={classes.readOnlyPill}
                title={getDisplayLabel(item)}
              >
                {getDisplayLabel(item)}
              </GluuBadge>
            ))}
          </div>
        </Col>
      </FormGroup>
    )
  }

  const content = (
    <div className={withWrapper ? classes.card : classes.plain}>
      {!hideLabel && (
        <div className={classes.header}>
          {label}:{required && <span className={classes.requiredMark}>*</span>}
          {showHelp && (
            <>
              <GluuTooltip
                tooltipOnly
                doc_entry={docEntry}
                doc_category={doc_category}
                isDirect={isDirect}
                place="right"
              />
              <HelpOutline
                className={classes.helpIcon}
                data-tooltip-id={docEntry}
                data-for={docEntry}
              />
            </>
          )}
        </div>
      )}
      {!viewOnly && (
        <div className={classes.controls}>
          <div className={classes.autocompleteWrapper}>
            <Autocomplete
              multiple
              loading={isLoading}
              loadingText={`${t('messages.loading')}...`}
              noOptionsText={t('messages.no_data_available')}
              clearText={t('actions.clear')}
              closeText={t('actions.close')}
              openText={t('actions.choose')}
              openOnFocus
              inputValue={inputValue}
              onInputChange={(_e, val, reason) => {
                if (reason !== 'reset') {
                  setInputValue(val)
                  onSearch?.(val)
                }
              }}
              options={autocompleteOptions}
              value={selectedItems}
              isOptionEqualToValue={(option, val) => option === val}
              onChange={handleChange}
              onBlur={onBlur}
              onClose={() => {
                lockedPlacementRef.current = null
              }}
              disabled={disabled}
              disableClearable
              disableCloseOnSelect
              disablePortal
              className={classes.autocompleteRoot}
              slotProps={popperSlotProps}
              forcePopupIcon
              popupIcon={<ChevronIcon width={20} height={20} direction="down" />}
              filterOptions={filterOptions}
              getOptionLabel={(option) => getDisplayLabel(option)}
              renderOption={(props, option) => {
                const isNewSelection =
                  typeof option === 'string' && option.startsWith(NEW_SELECTION_PREFIX)
                const selected = selectedItems.includes(option)
                return (
                  <li {...props} key={option}>
                    {!isNewSelection && (
                      <span
                        aria-hidden
                        className={
                          selected
                            ? `${classes.optionCheckbox} ${classes.optionCheckboxChecked}`
                            : classes.optionCheckbox
                        }
                      >
                        {selected && <CheckIcon />}
                      </span>
                    )}
                    {isNewSelection ? (
                      <>
                        <GluuText disableThemeColor className={classes.newSelectionPrefix}>
                          {t('placeholders.new_selection')}:&nbsp;
                        </GluuText>
                        <GluuText disableThemeColor className={classes.newSelectionValue}>
                          {option.slice(NEW_SELECTION_PREFIX.length)}
                        </GluuText>
                      </>
                    ) : (
                      <span className={classes.optionLabel}>{getDisplayLabel(option)}</span>
                    )}
                  </li>
                )
              }}
              renderInput={(params) => {
                const { slotProps: paramsSlotProps, ...restParams } = params
                const paramsInputProps = paramsSlotProps.htmlInput
                const paramsInputComponentProps = paramsSlotProps.input
                return (
                  <TextField
                    {...restParams}
                    placeholder={placeholder ?? t('placeholders.search_here')}
                    size="small"
                    fullWidth
                    slotProps={{
                      htmlInput: {
                        ...paramsInputProps,
                        onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
                          if (allowCustom && e.key === 'Enter') {
                            const trimmed = inputValue.trim()
                            if (
                              trimmed &&
                              !optionValues.some(
                                (o) => getDisplayLabel(o).toLowerCase() === trimmed.toLowerCase(),
                              ) &&
                              !selectedItems.some(
                                (s) => getDisplayLabel(s).toLowerCase() === trimmed.toLowerCase(),
                              )
                            ) {
                              e.preventDefault()
                              onChange([...selectedItems, trimmed])
                              setInputValue('')
                              e.currentTarget.blur()
                              return
                            }
                          }
                          paramsInputProps?.onKeyDown?.(e)
                        },
                      },
                      input: {
                        ...paramsInputComponentProps,
                        endAdornment: (
                          <>
                            {inputValue && (
                              <button
                                type="button"
                                onClick={() => setInputValue('')}
                                className={classes.endIconButton}
                                aria-label={t('actions.clear')}
                              >
                                <CloseIcon />
                              </button>
                            )}
                            {paramsInputComponentProps?.endAdornment}
                          </>
                        ),
                      },
                    }}
                  />
                )
              }}
              renderValue={() => null}
            />
          </div>
        </div>
      )}
      {resolvedHelperText &&
        !viewOnly &&
        !showError &&
        !(hideHelperWhenSelected && selectedItems.length > 0) && (
          <GluuText disableThemeColor className={classes.helperText}>
            {resolvedHelperText}
          </GluuText>
        )}
      {selectedItems.length > 0 && (
        <div className={classes.tags}>
          {selectedItems.map((item) => (
            <span key={item} className={classes.tag} title={getDisplayLabel(item)}>
              <GluuText disableThemeColor className={classes.tagLabel}>
                {getDisplayLabel(item)}
              </GluuText>
              {!hideControls && (
                <button
                  type="button"
                  className={classes.tagRemove}
                  onClick={() => {
                    const next = selectedItems.filter((x) => x !== item)
                    onChange(next)
                    onBlur?.()
                  }}
                  aria-label={t('actions.remove')}
                >
                  <CloseIcon />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
      {showError && errorMessage && (
        <GluuText disableThemeColor className={classes.error}>
          {errorMessage}
        </GluuText>
      )}
    </div>
  )

  if (onRemoveField && !hideControls) {
    return (
      <div className={classes.wrapper}>
        <div className={classes.cardWrapper}>{content}</div>
        <button
          type="button"
          className={classes.removeFieldButton}
          onClick={onRemoveField}
          aria-label={t('actions.remove')}
        >
          <CloseIcon />
        </button>
      </div>
    )
  }

  return content
}

export default GluuAutocomplete
