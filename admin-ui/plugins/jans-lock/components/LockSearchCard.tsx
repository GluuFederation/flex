import React, { useId } from 'react'
import { useTranslation } from 'react-i18next'
import useMediaQuery from '@mui/material/useMediaQuery'
import { GluuButton } from '@/components/GluuButton'
import { GluuDatePicker } from '@/components/GluuDatePicker'
import { GluuRefreshButton } from '@/components/GluuSearchToolbar'
import { SearchIcon } from '@/components/icons'
import { ChevronIcon } from '@/components/SVG'
import { ICON_SIZE, INPUT, MOBILE_MEDIA_QUERY } from '@/constants'
import { DATE_FORMATS } from '@/utils/dayjsUtils'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { useLockListStyles } from '../hooks/useLockListStyles'
import type { LockSearchCardProps, LockSearchField } from '../types'

const NO_FIELDS: LockSearchField[] = []

const LockSearchCard = <T extends string>({
  form,
  searchBy,
  fields = NO_FIELDS,
  dates,
  datesOptional = false,
  startDateLabel,
  endDateLabel,
  onRefresh,
  refreshDisabled = false,
  loading,
}: LockSearchCardProps<T>) => {
  const { t } = useTranslation()
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
  const { classes, cx, themeColors, toolbarClasses } = useLockListStyles()
  const errorsId = useId()
  const { getFieldProps, getFieldMeta, setFieldValue, handleSubmit, submitCount } = form
  const { backgroundColor, textColor, borderColor } = themeColors.formFooter.apply
  const getError = (name: string) => (submitCount > 0 ? getFieldMeta(name).error : undefined)
  const dateError = getError('startDate') ?? getError('endDate')
  const fieldErrors = fields.flatMap(({ name, label }) => {
    const error = getError(name)
    return error ? [`${t(label)}: ${error}`] : []
  })
  const errors = dateError ? [dateError, ...fieldErrors] : fieldErrors

  const dateRange = dates && (
    <div className={toolbarClasses.dateRangeSlot}>
      <GluuDatePicker
        mode="range"
        layout={isMobile ? 'grid' : 'row'}
        forceIcon={isMobile}
        labelAsTitle
        required={!datesOptional}
        showTime
        inputHeight={INPUT.HEIGHT}
        dateFormat={DATE_FORMATS.DATE_PICKER_DATETIME}
        startDate={dates.startDate}
        endDate={dates.endDate}
        startDateLabel={startDateLabel}
        endDateLabel={endDateLabel}
        onStartDateChange={(date) => void setFieldValue('startDate', date)}
        onEndDateChange={(date) => void setFieldValue('endDate', date)}
        textColor={themeColors.fontColor}
        backgroundColor={themeColors.settings.cardBackground}
      />
    </div>
  )

  return (
    <form className={classes.searchCard} onSubmit={handleSubmit} noValidate>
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
        {fields.map(({ name, label, placeholder, maxLength, required }) => {
          const hasError = Boolean(getError(name))
          return (
            <div key={name} className={cx(toolbarClasses.fieldGroup, classes.searchField)}>
              <label htmlFor={name} className={toolbarClasses.fieldLabel}>
                {t(label)}:{required && <span className={classes.requiredMark}> *</span>}
              </label>
              <input
                {...getFieldProps(name)}
                id={name}
                type="text"
                maxLength={maxLength}
                placeholder={placeholder ? t(placeholder) : undefined}
                className={cx(toolbarClasses.searchInput, classes.searchInput)}
                autoComplete="off"
                aria-required={required}
                aria-invalid={hasError}
                aria-describedby={hasError ? errorsId : undefined}
              />
            </div>
          )
        })}
        {dateRange}
        <div className={cx(toolbarClasses.actionsGroup, classes.searchActions)}>
          <div className={toolbarClasses.buttonGroup}>
            <GluuRefreshButton
              className={cx(toolbarClasses.toolbarButton, classes.searchButton)}
              onClick={onRefresh}
              disabled={refreshDisabled}
              loading={loading}
              variant="outlined"
              minHeight={INPUT.HEIGHT}
            />
            <GluuButton
              type="submit"
              className={cx(toolbarClasses.toolbarButton, classes.searchButton)}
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
          </div>
        </div>
        {errors.length > 0 && (
          <div id={errorsId} className={toolbarClasses.validationRow} role="alert">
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
        )}
      </div>
    </form>
  )
}

export default LockSearchCard
