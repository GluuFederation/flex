import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import useMediaQuery from '@mui/material/useMediaQuery'
import { GluuButton } from '@/components/GluuButton'
import { GluuDatePicker } from '@/components/GluuDatePicker'
import { GluuFilterPopover } from '@/components/GluuFilterPopover'
import { GluuRefreshButton } from '@/components/GluuSearchToolbar'
import { FilterListIcon, SearchIcon } from '@/components/icons'
import { ChevronIcon } from '@/components/SVG'
import { ICON_SIZE, INPUT, MOBILE_MEDIA_QUERY } from '@/constants'
import { DATE_FORMATS } from '@/utils/dayjsUtils'
import { useDebounce } from '@/utils/hooks/useDebounce'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { isLastMonth } from '../helper'
import { useLockListStyles, useLockToolbarStyles } from '../hooks/useLockListStyles'
import type { LockDateRange, LockSearchCardProps, LockSearchField } from '../types'

const SEARCH_DELAY_MS = 800
const ERRORS_ID = 'lock-search-errors'
const NO_FIELDS: LockSearchField[] = []

const LockSearchCard = <T extends string, V extends LockDateRange>({
  form,
  searchBy,
  fields = NO_FIELDS,
  filters = NO_FIELDS,
  showDates = true,
  datesInPopup = showDates && fields.length > 0,
  datesOptional = false,
  isDefaultRange = isLastMonth,
  startDateLabel,
  endDateLabel,
  onRefresh,
  refreshDisabled = false,
  loading,
}: LockSearchCardProps<T, V>) => {
  const { t } = useTranslation()
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
  const { classes, cx, themeColors } = useLockListStyles()
  const toolbarClasses = useLockToolbarStyles()
  const { values, getFieldProps, getFieldMeta, setFieldValue, setValues } = form
  const { handleSubmit, submitForm, submitCount } = form
  const { backgroundColor, textColor, borderColor } = themeColors.formFooter.apply
  const [savedValues, setSavedValues] = useState<V | null>(null)
  const isOpen = savedValues !== null
  const dateError = getFieldMeta('startDate').error ?? getFieldMeta('endDate').error
  const getFieldError = (name: string) => (submitCount > 0 ? getFieldMeta(name).error : undefined)
  const fieldErrors = fields.flatMap(({ name, label }) => {
    const error = getFieldError(name)
    return error ? [`${t(label)}: ${t(error)}`] : []
  })
  const cardErrors = dateError && !datesInPopup ? [t(dateError), ...fieldErrors] : fieldErrors

  const hasNewText = fields.some(({ name }) => {
    const { value, initialValue = '' } = getFieldMeta<string>(name)
    return value.trim() !== initialValue.trim()
  })
  const settledValues = useDebounce(values, SEARCH_DELAY_MS)
  const searchesOnType = fields.every(({ required }) => !required)
  const hasThreeButtons = datesInPopup && !searchesOnType
  const shouldSearch = searchesOnType && hasNewText && !isOpen && settledValues === values

  useEffect(() => {
    if (shouldSearch) void submitForm()
  }, [shouldSearch, submitForm])

  const searchOnEnter = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    void submitForm()
  }

  const getFilters = (source: V) =>
    Object.entries(source).filter(([key]) => filters.some(({ name }) => name === key))

  const countFilters = (source: V) =>
    getFilters(source).filter(([, value]) => value).length + (isDefaultRange(source) ? 0 : 1)

  const cancelFilters = () => {
    setSavedValues(null)
    if (!savedValues) return
    const { startDate, endDate } = savedValues
    void setValues({
      ...values,
      ...Object.fromEntries(getFilters(savedValues)),
      startDate,
      endDate,
    })
  }

  const applyFilters = () => {
    setSavedValues(null)
    const isMissingText = fields.some(
      ({ name, required }) => required && !getFieldMeta<string>(name).value.trim(),
    )
    if (!isMissingText && !(searchesOnType && hasNewText)) void submitForm()
  }

  const datePicker = (
    <GluuDatePicker
      mode="range"
      layout={isMobile ? 'grid' : 'row'}
      forceIcon={isMobile}
      labelAsTitle
      required={!datesOptional}
      showTime
      inputHeight={INPUT.HEIGHT}
      dateFormat={DATE_FORMATS.DATE_PICKER_DATETIME}
      startDate={values.startDate}
      endDate={values.endDate}
      startDateLabel={startDateLabel}
      endDateLabel={endDateLabel}
      onStartDateChange={(date) => void setFieldValue('startDate', date)}
      onEndDateChange={(date) => void setFieldValue('endDate', date)}
      textColor={themeColors.fontColor}
      backgroundColor={themeColors.settings.cardBackground}
    />
  )

  const renderSelect = (
    id: string,
    options: NonNullable<LockSearchField['options']>,
    props: Pick<React.ComponentProps<'select'>, 'value' | 'onChange' | 'onBlur'>,
  ) => (
    <div className={toolbarClasses.filterSelectWrapper}>
      <select {...props} id={id} className={toolbarClasses.filterSelect}>
        {options.map(({ value, label }) => (
          <option key={value} value={value}>
            {t(label)}
          </option>
        ))}
      </select>
      <span className={toolbarClasses.filterSelectChevron}>
        <ChevronIcon width={ICON_SIZE.MD} height={ICON_SIZE.MD} direction="down" />
      </span>
    </div>
  )

  const renderField = (field: LockSearchField, className?: string) => {
    const { name, label, placeholder, maxLength, withIcon, required, options } = field
    const hasError = Boolean(getFieldError(name))
    return (
      <div key={name} className={cx(toolbarClasses.fieldGroup, className)}>
        <label htmlFor={name} className={toolbarClasses.fieldLabel}>
          {t(label)}:{required && <span className={classes.requiredMark}> *</span>}
        </label>
        {options ? (
          renderSelect(name, options, getFieldProps(name))
        ) : (
          <div className={toolbarClasses.searchWrapper}>
            {withIcon && (
              <span className={toolbarClasses.searchIcon}>
                <SearchIcon className={toolbarClasses.searchIconSvg} />
              </span>
            )}
            <input
              {...getFieldProps(name)}
              onKeyDown={isOpen ? undefined : searchOnEnter}
              id={name}
              type="text"
              maxLength={maxLength}
              placeholder={placeholder ? t(placeholder) : undefined}
              className={cx(toolbarClasses.searchInput, !withIcon && classes.searchInput)}
              autoComplete="off"
              aria-required={required}
              aria-invalid={hasError}
              aria-describedby={hasError ? ERRORS_ID : undefined}
            />
          </div>
        )}
      </div>
    )
  }

  const renderErrors = (errors: string[], id?: string) =>
    errors.length > 0 && (
      <div id={id} className={toolbarClasses.validationRow} role="alert">
        {errors.map((error) => (
          <GluuText
            key={error}
            variant="span"
            disableThemeColor
            className={toolbarClasses.validationError}
          >
            {error}
          </GluuText>
        ))}
      </div>
    )

  const filterCount = datesInPopup ? countFilters(savedValues ?? values) : 0

  return (
    <div className={classes.searchCard}>
      <form onSubmit={handleSubmit} noValidate>
        <div className={toolbarClasses.container}>
          {searchBy && (
            <div className={cx(toolbarClasses.fieldGroup, classes.searchBy)}>
              <label htmlFor="searchBy" className={toolbarClasses.fieldLabel}>
                {t('fields.lock_search_by')}:
              </label>
              {renderSelect('searchBy', searchBy.options, {
                value: searchBy.value,
                onChange: ({ target }) => {
                  const option = searchBy.options.find(({ value }) => value === target.value)
                  if (option) searchBy.onChange(option.value)
                },
              })}
            </div>
          )}
          {fields.map((field) =>
            renderField(
              field,
              cx(classes.searchField, hasThreeButtons && classes.searchFieldNarrow),
            ),
          )}
          {showDates && !datesInPopup && (
            <div className={toolbarClasses.dateRangeSlot}>{datePicker}</div>
          )}
          <div className={cx(toolbarClasses.actionsGroup, !showDates && classes.fixedActions)}>
            <div
              className={cx(toolbarClasses.buttonGroup, hasThreeButtons && classes.threeButtons)}
            >
              {datesInPopup && (
                <GluuButton
                  type="button"
                  className={toolbarClasses.toolbarButton}
                  aria-expanded={isOpen}
                  onClick={isOpen ? cancelFilters : () => setSavedValues(values)}
                  onMouseDown={(event) => event.stopPropagation()}
                  size="md"
                  outlined
                  minHeight={INPUT.HEIGHT}
                  textColor={themeColors.fontColor}
                  borderColor={themeColors.fontColor}
                  useOpacityOnHover
                >
                  <FilterListIcon className={toolbarClasses.searchIconSvg} />
                  {filterCount > 0
                    ? `${t('titles.filters')} (${filterCount})`
                    : t('titles.filters')}
                </GluuButton>
              )}
              {(!datesInPopup || hasThreeButtons) && (
                <GluuButton
                  type="submit"
                  className={toolbarClasses.toolbarButton}
                  disabled={loading}
                  size="md"
                  minHeight={INPUT.HEIGHT}
                  backgroundColor={backgroundColor}
                  textColor={textColor}
                  borderColor={borderColor}
                  useOpacityOnHover
                >
                  <SearchIcon className={toolbarClasses.searchIconSvg} />
                  {t('actions.search')}
                </GluuButton>
              )}
              <GluuRefreshButton
                className={toolbarClasses.toolbarButton}
                onClick={onRefresh}
                disabled={refreshDisabled}
                loading={loading}
                variant="outlined"
                minHeight={INPUT.HEIGHT}
              />
            </div>
          </div>
          {renderErrors(cardErrors, ERRORS_ID)}
        </div>
      </form>
      {datesInPopup && (
        <GluuFilterPopover
          open={isOpen}
          className={classes.filterPopover}
          fields={[]}
          applyDisabled={Boolean(dateError)}
          onApply={applyFilters}
          onCancel={cancelFilters}
        >
          <div className={classes.filterFields}>
            {filters.length > 0 && (
              <div className={classes.filterRow}>
                {filters.map((field) => renderField(field, classes.filterField))}
              </div>
            )}
            {datePicker}
            {renderErrors(dateError ? [t(dateError)] : [])}
          </div>
        </GluuFilterPopover>
      )}
    </div>
  )
}

export default LockSearchCard
