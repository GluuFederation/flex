import React, { useMemo, useCallback, useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Input } from '@/components'
import { Add as AddIcon, Delete as DeleteIcon } from '@/components/icons'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import getThemeColor from '@/context/theme/config'
import { DEFAULT_THEME, THEME_DARK } from '@/context/theme/constants'
import { useTheme } from '@/context/theme/themeContext'
import { GluuButton } from '../GluuButton'
import { useStyles } from './GluuDynamicList.style'
import type { GluuDynamicListProps } from './types'

const joinClasses = (...classNames: Array<string | false | undefined>) =>
  classNames.filter(Boolean).join(' ')

const GluuDynamicListBase: React.FC<GluuDynamicListProps> = ({
  title,
  label,
  required = false,
  items,
  mode = 'pair',
  disabled = false,
  hideControls = false,
  keyPlaceholder,
  valuePlaceholder,
  addButtonLabel,
  removeButtonLabel,
  validateItem,
  onAdd,
  onRemove,
  onChange,
  showError = false,
  errorMessage,
  getItemError,
  getItemKey,
  className,
  style,
}) => {
  const { t } = useTranslation()
  const { state } = useTheme()
  const selectedTheme = state?.theme ?? DEFAULT_THEME
  const isDark = selectedTheme === THEME_DARK
  const themeColors = useMemo(() => getThemeColor(selectedTheme), [selectedTheme])
  const { classes } = useStyles({ isDark, themeColors })
  const isEmpty = items.length === 0
  const errorId = useId()
  const hasListError = showError && Boolean(errorMessage?.trim())
  const hasIncompleteItem = useMemo(
    () =>
      items.some((item) => {
        const value = item.value?.trim() ?? ''
        if (mode === 'single') return value.length === 0
        const key = item.key?.trim() ?? ''
        return key.length === 0 || value.length === 0
      }),
    [items, mode],
  )
  const hasInvalidItem = useMemo(
    () =>
      Boolean(
        validateItem &&
        items.some((item) => {
          const value = item.value?.trim() ?? ''
          const key = item.key?.trim() ?? ''
          const isComplete =
            mode === 'single' ? value.length > 0 : key.length > 0 && value.length > 0
          return isComplete && !validateItem(item, mode)
        }),
      ),
    [items, mode, validateItem],
  )
  const isAddDisabled = disabled || hasIncompleteItem || hasInvalidItem
  const controlsHidden = hideControls || disabled
  const emptyText = t('messages.no_data_available')
  const keyHint = disabled ? emptyText : keyPlaceholder
  const valueHint = disabled ? emptyText : valuePlaceholder
  const titleText = !label && (
    <GluuText variant="h5" disableThemeColor>
      <span className={classes.title}>{title}</span>
    </GluuText>
  )

  const handleKeyChange = useCallback(
    (index: number) => (event: React.ChangeEvent<HTMLInputElement>) => {
      onChange(index, 'key', event.target.value)
    },
    [onChange],
  )

  const handleValueChange = useCallback(
    (index: number) => (event: React.ChangeEvent<HTMLInputElement>) => {
      onChange(index, 'value', event.target.value)
    },
    [onChange],
  )

  const handleRemove = useCallback(
    (index: number) => () => {
      onRemove(index)
    },
    [onRemove],
  )

  return (
    <div className={joinClasses(classes.wrapper, className)} style={style}>
      {label && (
        <label className={classes.outerLabel}>
          {label}
          {required && (
            <GluuText variant="span" className="text-danger" disableThemeColor>
              {'*'}
            </GluuText>
          )}
        </label>
      )}
      {disabled && isEmpty ? (
        <>
          {titleText}
          <div className={classes.readOnlyBox}>
            <GluuText variant="span" className={classes.readOnlyEmpty} disableThemeColor>
              {emptyText}
            </GluuText>
          </div>
        </>
      ) : (
        <div className={joinClasses(classes.box, isEmpty && classes.boxEmpty)}>
          <div
            className={joinClasses(classes.header, isEmpty && classes.headerEmpty)}
            style={label && !isEmpty ? { justifyContent: 'flex-end' } : undefined}
          >
            {titleText}
            {label && isEmpty && (
              <GluuText variant="span" className={classes.emptyState} disableThemeColor>
                {emptyText}
              </GluuText>
            )}
            {!controlsHidden && (
              <button
                type="button"
                disabled={isAddDisabled}
                aria-describedby={hasListError ? errorId : undefined}
                className={classes.addBtn}
                onClick={onAdd}
              >
                <AddIcon className={classes.addBtnIcon} />
                {addButtonLabel}
              </button>
            )}
          </div>

          <div className={classes.body}>
            {items.map((item, index) => (
              <div
                key={getItemKey ? getItemKey(item, index) : (item.id ?? index)}
                className={joinClasses(classes.row, mode === 'single' && classes.singleRow)}
              >
                {mode === 'pair' && (
                  <Input
                    value={item.key ?? ''}
                    disabled={disabled}
                    onChange={handleKeyChange(index)}
                    placeholder={keyHint}
                    className={joinClasses(classes.input, 'gluu-dynamic-list-input')}
                  />
                )}

                {mode === 'single' && getItemError ? (
                  <div className={classes.inputWrapper}>
                    <Input
                      value={item.value ?? ''}
                      disabled={disabled}
                      onChange={handleValueChange(index)}
                      placeholder={valueHint}
                      className={joinClasses(
                        classes.input,
                        classes.singleInput,
                        'gluu-dynamic-list-input',
                      )}
                    />
                    {getItemError(item, index) && (
                      <GluuText variant="span" className={classes.itemError} disableThemeColor>
                        {getItemError(item, index)}
                      </GluuText>
                    )}
                  </div>
                ) : (
                  <Input
                    value={item.value ?? ''}
                    disabled={disabled}
                    onChange={handleValueChange(index)}
                    placeholder={valueHint}
                    className={joinClasses(
                      classes.input,
                      mode === 'single' && classes.singleInput,
                      'gluu-dynamic-list-input',
                    )}
                  />
                )}

                {!controlsHidden && (
                  <GluuButton
                    type="button"
                    backgroundColor={themeColors.settings.removeButton.bg}
                    textColor={themeColors.settings.removeButton.text}
                    useOpacityOnHover
                    className={classes.actionBtn}
                    onClick={handleRemove(index)}
                  >
                    <DeleteIcon className={classes.actionBtnIcon} />
                    {removeButtonLabel}
                  </GluuButton>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {hasListError && (
        <GluuText
          variant="span"
          id={errorId}
          role="alert"
          className={classes.error}
          disableThemeColor
        >
          {errorMessage}
        </GluuText>
      )}
    </div>
  )
}

export const GluuDynamicList = React.memo(GluuDynamicListBase)
