import React from 'react'
import Box from '@mui/material/Box'
import Grid from '@mui/material/Grid'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK } from '@/context/theme/constants'
import customColors from '@/customColors'
import { MEDIA_QUERY_OPTIONS, MOBILE_MEDIA_QUERY } from '@/constants'
import { GluuButton } from '@/components/GluuButton'
import { GluuDatePicker } from '@/components/GluuDatePicker'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { fontWeights, fontSizes } from '@/styles/fonts'
import { DATE_FORMATS, formatDate, isCompleteDate } from '@/utils/dayjsUtils'
import type { GluuDateRangeSelectorProps } from './types'
import { useStyles, VIEW_BUTTON_STYLE, getPresetButtonStyle } from './GluuDateRangeSelector.style'

type DateRangeErrorProps = Pick<GluuDateRangeSelectorProps, 'startDate' | 'endDate' | 'maxDate'>

const rangeErrorKey = ({ startDate, endDate, maxDate }: DateRangeErrorProps): string | null => {
  if (!isCompleteDate(startDate) || !isCompleteDate(endDate)) return 'messages.date_invalid'
  if (maxDate && endDate.isAfter(maxDate, 'day')) return 'messages.date_after_last'
  if (startDate.isAfter(endDate, 'day')) return 'messages.date_start_after_end'
  return null
}

const useRangeStyles = () => {
  const { state } = useTheme()
  const themeColors = getThemeColor(state.theme)
  return useStyles({
    errorColor:
      state.theme === THEME_DARK ? themeColors.badges.statusInactive : themeColors.errorColor,
  })
}

const GluuDateRangeError: React.FC<DateRangeErrorProps> = ({ startDate, endDate, maxDate }) => {
  const { t } = useTranslation()
  const { classes } = useRangeStyles()
  const errorKey = rangeErrorKey({ startDate, endDate, maxDate })

  if (!errorKey) return null

  return (
    <GluuText variant="p" role="alert" disableThemeColor className={classes.dateError}>
      {t(errorKey, { date: formatDate(maxDate, DATE_FORMATS.DATE_PICKER_DISPLAY_US) })}
    </GluuText>
  )
}

const GluuDateRangeSelector: React.FC<GluuDateRangeSelectorProps> = ({
  startDate,
  endDate,
  maxDate,
  selectedPreset,
  selectedPresetLabel,
  onStartDateChange,
  onEndDateChange,
  onPresetSelect,
  onApply,
  isLoading,
  headingKey,
  presets,
  presetMenu,
  presetMenuAnchor,
  presetMenuId,
}) => {
  const { t } = useTranslation()
  const { state } = useTheme()
  const selectedTheme = state.theme
  const themeColors = getThemeColor(selectedTheme)
  const { classes, cx } = useRangeStyles()
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY, MEDIA_QUERY_OPTIONS)

  const errorKey = rangeErrorKey({ startDate, endDate, maxDate })

  const unselectedBg = themeColors.dashboard.supportCard ?? themeColors.menu.background

  return (
    <Grid container spacing={2} className={classes.container}>
      <Grid className={classes.headingCol}>
        <GluuText variant="h5" className={classes.heading}>
          {t(headingKey)}
        </GluuText>
      </Grid>
      <Grid className={classes.controlsCol}>
        <Box className={classes.controls}>
          <Box className={classes.presetGroup}>
            {presets.map((preset, index) => {
              const isSelected = selectedPreset === preset.value
              const isMenuOpen = Boolean(presetMenu) && presetMenuAnchor === preset.value
              return (
                <Box key={preset.value} className={classes.presetSlot}>
                  <GluuButton
                    block
                    onClick={() => onPresetSelect(preset.value)}
                    theme={selectedTheme}
                    outlined={!isSelected}
                    textColor={themeColors.fontColor}
                    backgroundColor={isSelected ? themeColors.inputBackground : unselectedBg}
                    borderColor={themeColors.borderColor}
                    disableHoverStyles
                    style={getPresetButtonStyle(index === 0, index === presets.length - 1)}
                    aria-pressed={isSelected}
                    aria-haspopup={presetMenu ? 'listbox' : undefined}
                    aria-expanded={presetMenu ? isMenuOpen : undefined}
                    aria-controls={isMenuOpen ? presetMenuId : undefined}
                  >
                    {(isSelected && selectedPresetLabel) || t(preset.labelKey)}
                  </GluuButton>
                  {presetMenu && presetMenuAnchor === preset.value ? (
                    <Box className={classes.presetMenu}>{presetMenu}</Box>
                  ) : null}
                </Box>
              )
            })}
          </Box>
          <Box className={classes.dateGroup}>
            <Box className={cx(classes.datePickerCol, errorKey && classes.invalidDates)}>
              <GluuDatePicker
                mode="range"
                layout="row"
                forceIcon={isMobile}
                format={DATE_FORMATS.DATE_PICKER_DISPLAY_US}
                startDate={startDate}
                endDate={endDate}
                maxDate={maxDate}
                onStartDateChange={onStartDateChange}
                onEndDateChange={onEndDateChange}
                inputBackgroundColor={unselectedBg}
                backgroundColor={unselectedBg}
              />
            </Box>
            <Box className={classes.viewCol}>
              <GluuButton
                block
                backgroundColor={customColors.statusActive}
                textColor={customColors.white}
                onClick={onApply}
                disabled={isLoading || errorKey !== null}
                disableHoverStyles
                fontSize={fontSizes.base}
                fontWeight={fontWeights.bold}
                style={VIEW_BUTTON_STYLE}
              >
                {t('actions.view')}
              </GluuButton>
            </Box>
          </Box>
        </Box>
        <GluuDateRangeError startDate={startDate} endDate={endDate} maxDate={maxDate} />
      </Grid>
    </Grid>
  )
}

export { GluuDateRangeError }
export default GluuDateRangeSelector
