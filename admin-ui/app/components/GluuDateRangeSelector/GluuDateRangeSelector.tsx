import React from 'react'
import Box from '@mui/material/Box'
import Grid from '@mui/material/Grid'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import customColors from '@/customColors'
import { MEDIA_QUERY_OPTIONS, MOBILE_MEDIA_QUERY } from '@/constants'
import { GluuButton } from '@/components/GluuButton'
import { GluuDatePicker } from '@/components/GluuDatePicker'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { fontWeights, fontSizes } from '@/styles/fonts'
import { DATE_FORMATS } from '@/utils/dayjsUtils'
import type { GluuDateRangeSelectorProps } from './types'
import { useStyles, VIEW_BUTTON_STYLE, getPresetButtonStyle } from './GluuDateRangeSelector.style'

const FIRST_YEAR = 1900

const isValidRange = ({
  startDate,
  endDate,
  maxDate,
}: Pick<GluuDateRangeSelectorProps, 'startDate' | 'endDate' | 'maxDate'>): boolean =>
  startDate.isValid() &&
  endDate.isValid() &&
  startDate.year() >= FIRST_YEAR &&
  !startDate.isAfter(endDate, 'day') &&
  !(maxDate && endDate.isAfter(maxDate, 'day'))

const GluuDateRangeSelector: React.FC<GluuDateRangeSelectorProps> = ({
  startDate,
  endDate,
  maxDate,
  selectedPreset,
  onStartDateChange,
  onEndDateChange,
  onPresetSelect,
  onApply,
  isLoading,
  headingKey,
  presets,
  presetMenu,
  presetMenuAnchor,
}) => {
  const { t } = useTranslation()
  const { state } = useTheme()
  const selectedTheme = state.theme
  const themeColors = getThemeColor(selectedTheme)
  const { classes } = useStyles()
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY, MEDIA_QUERY_OPTIONS)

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
                  >
                    {t(preset.labelKey)}
                  </GluuButton>
                  {presetMenu && presetMenuAnchor === preset.value ? (
                    <Box className={classes.presetMenu}>{presetMenu}</Box>
                  ) : null}
                </Box>
              )
            })}
          </Box>
          <Box className={classes.dateGroup}>
            <Box className={classes.datePickerCol}>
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
                disabled={isLoading || !isValidRange({ startDate, endDate, maxDate })}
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
      </Grid>
    </Grid>
  )
}

export default GluuDateRangeSelector
