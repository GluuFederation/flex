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
import { isToday } from '../helper'
import { useLockListStyles, useLockToolbarStyles } from '../hooks/useLockListStyles'
import type { LockDateRange, LockSearchCardProps, LockSearchField } from '../types'

const SEARCH_DELAY_MS = 800
const ERRORS_ID = 'lock-search-errors'
const NO_FIELDS: LockSearchField[] = []

const LockSearchCard = <T extends string, V extends LockDateRange>({
  form,
  searchBy,
  fields = NO_FIELDS,
  showDates = true,
  datesInPopup = showDates && fields.length > 0,
  datesOptional = false,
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
  const { values, initialValues, getFieldProps, getFieldMeta, setFieldValue, setValues } = form
  const { handleSubmit, submitForm, submitCount } = form
  const { backgroundColor, textColor, borderColor } = themeColors.formFooter.apply
  const [isOpen, setIsOpen] = useState(false)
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
  const shouldSearch = searchesOnType && hasNewText && !isOpen && settledValues === values

  useEffect(() => {
    if (shouldSearch) void submitForm()
  }, [shouldSearch, submitForm])

  const searchOnEnter = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    void submitForm()
  }

  const cancelDates = () => {
    setIsOpen(false)
    const { startDate, endDate } = initialValues
    void setValues({ ...values, startDate, endDate })
  }

  const applyDates = () => {
    setIsOpen(false)
    if (!hasNewText) void submitForm()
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

  return (
    <div className={classes.searchCard}>
      <form onSubmit={handleSubmit} noValidate>
        <div className={toolbarClasses.container}>
          {searchBy && (
            <div className={cx(toolbarClasses.fieldGroup, classes.searchBy)}>
              <label htmlFor="searchBy" className={toolbarClasses.fieldLabel}>
                {t('fields.lock_search_by')}:
              </label>
              <div className={toolbarClasses.filterSelectWrapper}>
                <select
                  id="searchBy"
                  className={toolbarClasses.filterSelect}
                  value={searchBy.value}
                  onChange={({ target }) => {
                    const option = searchBy.options.find(({ value }) => value === target.value)
                    if (option) searchBy.onChange(option.value)
                  }}
                >
                  {searchBy.options.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {t(label)}
                    </option>
                  ))}
                </select>
                <span className={toolbarClasses.filterSelectChevron}>
                  <ChevronIcon width={ICON_SIZE.MD} height={ICON_SIZE.MD} direction="down" />
                </span>
              </div>
            </div>
          )}
          {fields.map(({ name, label, placeholder, maxLength, withIcon, required }) => {
            const hasError = Boolean(getFieldError(name))
            return (
              <div key={name} className={cx(toolbarClasses.fieldGroup, classes.searchField)}>
                <label htmlFor={name} className={toolbarClasses.fieldLabel}>
                  {t(label)}:{required && <span className={classes.requiredMark}> *</span>}
                </label>
                <div className={toolbarClasses.searchWrapper}>
                  {withIcon && (
                    <span className={toolbarClasses.searchIcon}>
                      <SearchIcon className={toolbarClasses.searchIconSvg} />
                    </span>
                  )}
                  <input
                    {...getFieldProps(name)}
                    onKeyDown={searchOnEnter}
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
              </div>
            )
          })}
          {showDates && !datesInPopup && (
            <div className={toolbarClasses.dateRangeSlot}>{datePicker}</div>
          )}
          <div className={cx(toolbarClasses.actionsGroup, !showDates && classes.fixedActions)}>
            <div className={toolbarClasses.buttonGroup}>
              {datesInPopup && (
                <GluuButton
                  type="button"
                  className={toolbarClasses.toolbarButton}
                  aria-expanded={isOpen}
                  onClick={isOpen ? cancelDates : () => setIsOpen(true)}
                  onMouseDown={(event) => event.stopPropagation()}
                  size="md"
                  outlined
                  minHeight={INPUT.HEIGHT}
                  textColor={themeColors.fontColor}
                  borderColor={themeColors.fontColor}
                  useOpacityOnHover
                >
                  <FilterListIcon className={toolbarClasses.searchIconSvg} />
                  {isToday(initialValues) ? t('titles.filters') : `${t('titles.filters')} (1)`}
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
              {!datesInPopup && (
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
          onApply={applyDates}
          onCancel={cancelDates}
        >
          <div className={classes.filterDates}>
            {datePicker}
            {renderErrors(dateError ? [t(dateError)] : [])}
          </div>
        </GluuFilterPopover>
      )}
    </div>
  )
}

export default LockSearchCard
