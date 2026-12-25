import React from 'react'
import { useTranslation } from 'react-i18next'
import useMediaQuery from '@mui/material/useMediaQuery'
import { GluuButton } from '@/components/GluuButton'
import { GluuDatePicker } from '@/components/GluuDatePicker'
import { GluuRefreshButton } from '@/components/GluuSearchToolbar'
import { SearchIcon } from '@/components/icons'
import { INPUT, MOBILE_MEDIA_QUERY } from '@/constants'
import { DATE_FORMATS } from '@/utils/dayjsUtils'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { useLockListStyles } from '../hooks/useLockListStyles'
import type { LockSearchCardProps, LockSearchField } from '../types'

const ERRORS_ID = 'lock-search-errors'
const NO_FIELDS: LockSearchField[] = []

const LockSearchCard = ({ form, fields = NO_FIELDS, onRefresh, loading }: LockSearchCardProps) => {
  const { t } = useTranslation()
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
  const { classes, cx, themeColors, toolbarClasses } = useLockListStyles()
  const { values, getFieldProps, getFieldMeta, setFieldValue, handleSubmit } = form
  const { backgroundColor, textColor, borderColor } = themeColors.formFooter.apply
  const dateError = getFieldMeta('startDate').error ?? getFieldMeta('endDate').error
  const fieldErrors = fields.flatMap(({ name, label }) => {
    const { error } = getFieldMeta(name)
    return error ? [`${t(label)}: ${error}`] : []
  })
  const errors = dateError ? [dateError, ...fieldErrors] : fieldErrors

  return (
    <form className={classes.searchCard} onSubmit={handleSubmit} noValidate>
      <div className={toolbarClasses.container}>
        {fields.map(({ name, label, placeholder, maxLength }) => {
          const hasError = Boolean(getFieldMeta(name).error)
          return (
            <div key={name} className={cx(toolbarClasses.fieldGroup, classes.searchField)}>
              <label htmlFor={name} className={toolbarClasses.fieldLabel}>
                {t(label)}:
              </label>
              <input
                {...getFieldProps(name)}
                id={name}
                type="text"
                maxLength={maxLength}
                placeholder={placeholder ? t(placeholder) : undefined}
                className={cx(toolbarClasses.searchInput, classes.searchInput)}
                autoComplete="off"
                aria-invalid={hasError}
                aria-describedby={hasError ? ERRORS_ID : undefined}
              />
            </div>
          )
        })}
        <div className={toolbarClasses.dateRangeSlot}>
          <GluuDatePicker
            mode="range"
            layout={isMobile ? 'grid' : 'row'}
            forceIcon={isMobile}
            labelAsTitle
            required
            showTime
            inputHeight={INPUT.HEIGHT}
            dateFormat={DATE_FORMATS.DATE_PICKER_DATETIME}
            startDate={values.startDate}
            endDate={values.endDate}
            onStartDateChange={(date) => void setFieldValue('startDate', date)}
            onEndDateChange={(date) => void setFieldValue('endDate', date)}
            textColor={themeColors.fontColor}
            backgroundColor={themeColors.settings.cardBackground}
          />
        </div>
        <div className={cx(toolbarClasses.actionsGroup, classes.searchActions)}>
          <div className={toolbarClasses.buttonGroup}>
            <GluuRefreshButton
              className={cx(toolbarClasses.toolbarButton, classes.searchButton)}
              onClick={onRefresh}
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
          <div id={ERRORS_ID} className={toolbarClasses.validationRow} role="alert">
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
