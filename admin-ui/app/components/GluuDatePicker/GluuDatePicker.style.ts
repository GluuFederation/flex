import { useMemo } from 'react'
import { makeStyles } from 'tss-react/mui'
import type { SxProps, Theme } from '@mui/material/styles'
import type { SystemStyleObject } from '@mui/system'
import customColors, { getLoadingOverlayRgba } from '@/customColors'
import {
  getHoverOpacity,
  getDividerOpacity,
  OPACITY,
  BORDER_RADIUS,
  EXTRA_SMALL_MAX_MEDIA_QUERY,
  MOBILE_MEDIA_QUERY,
  MOBILE_SHEET_HEIGHT_VAR,
} from '@/constants'
import { SHEET } from '@/components/MobileBottomNav/sheetConstants'
import { fontFamily, fontSizes, fontWeights, letterSpacing } from '@/styles/fonts'
import type { ThemeConfig } from '@/context/theme/config'
import type { PickerThemeColors, GluuDatePickerStyleParams } from './types'

const TEXT_FIELD_SIZE = 'small' as const
const DOCKED_PICKER_HEIGHT = 340

const buildPickerThemeColors = (
  themeConfig: ThemeConfig,
  isDark: boolean,
  textColor?: string,
  backgroundColor?: string,
  inputBackgroundColor?: string,
): PickerThemeColors => {
  const inputText = textColor || themeConfig.fontColor
  const borderColor = isDark ? 'transparent' : themeConfig.borderColor
  const hoverBg = getLoadingOverlayRgba(themeConfig.fontColor, getHoverOpacity(isDark))
  return {
    labelBackground: backgroundColor || themeConfig.background,
    inputBackground: inputBackgroundColor || themeConfig.inputBackground,
    inputTextColor: inputText,
    labelColor: inputText,
    borderColor,
    popupBg: themeConfig.dashboard.supportCard,
    popupBorderColor: getLoadingOverlayRgba(themeConfig.fontColor, getDividerOpacity(isDark)),
    popupOuterBorderColor: getLoadingOverlayRgba(themeConfig.fontColor, isDark ? 0.55 : 0.35),
    selectedBg: themeConfig.fontColor,
    selectedText: themeConfig.background,
    hoverBg,
    placeholderColor: themeConfig.textMuted,
    iconColor: themeConfig.fontColor,
    requiredColor: themeConfig.errorColor,
  }
}

const useLayoutStyles = makeStyles<Pick<PickerThemeColors, 'labelColor' | 'requiredColor'>>()((
  _,
  { labelColor, requiredColor },
) => {
  const titleLabelBase = {
    fontFamily,
    fontSize: fontSizes.base,
    fontWeight: fontWeights.semiBold,
    color: labelColor,
    letterSpacing: letterSpacing.normal,
    display: 'block' as const,
  }
  return {
    pickerWrapper: {
      display: 'flex',
      flexDirection: 'column',
      gap: '6px',
      minWidth: 0,
      flex: '1 1 0',
    },
    rangeRowContainer: {
      'display': 'flex',
      'gap': 16,
      'width': '100%',
      'minWidth': 0,
      '& > *': { flex: '1 1 0', minWidth: 0 },
    },
    rangeGridContainer: {
      width: '100%',
    },
    titleLabel: { ...titleLabelBase, marginBottom: 0 },
    titleLabelGrid: { ...titleLabelBase, marginBottom: '6px' },
    requiredMark: { color: requiredColor },
  }
})

type PickerSxObject = SxProps<Theme>

const buildCommonInputStyles = (tc: PickerThemeColors): PickerSxObject => ({
  '& .MuiInputLabel-root': {
    'color': tc.labelColor,
    '&.Mui-focused': { color: tc.labelColor },
  },
  '& .MuiIconButton-root': {
    'color': tc.iconColor,
    '&:hover': {
      backgroundColor: tc.hoverBg,
      color: tc.inputTextColor,
    },
    '& .MuiSvgIcon-root': { color: tc.iconColor },
  },
  '& .MuiSvgIcon-root': { color: tc.iconColor },
})

const buildTextFieldSx = (
  tc: PickerThemeColors,
  common: PickerSxObject,
  inputHeight?: number,
  forceIcon?: boolean,
): SxProps<Theme> => ({
  'width': '100%',
  'maxWidth': '100%',
  'boxSizing': 'border-box',
  ...(common as SxProps<Theme>),
  // On short screens the calendar icon squeezes the date text and clips it;
  // hide the adornment so the full date shows (the field still opens on tap).
  '& .MuiInputAdornment-root': {
    ...(forceIcon ? {} : { [HIDE_ICON_QUERY]: { display: 'none' } }),
  },
  '& .MuiInputBase-root, & .MuiPickersInputBase-root': {
    color: tc.inputTextColor,
    backgroundColor: tc.inputBackground,
    borderRadius: `${BORDER_RADIUS.SMALL}px`,
    ...(inputHeight != null ? { height: inputHeight, minHeight: inputHeight } : {}),
    // With the calendar icon hidden on mobile, center the date in the freed space.
    ...(forceIcon ? {} : { [HIDE_ICON_QUERY]: { justifyContent: 'center' } }),
  },
  '& .MuiInputBase-input, & .MuiPickersInputBase-sectionContent, & .MuiPickersSectionList-sectionContent':
    {
      fontFamily,
      'fontSize': fontSizes.base,
      'color': tc.inputTextColor,
      '&::placeholder': { color: tc.placeholderColor, opacity: OPACITY.PLACEHOLDER },
      ...(forceIcon ? {} : { [HIDE_ICON_QUERY]: { textAlign: 'center' } }),
    },
  '& .MuiPickersInputBase-sectionsContainer': {
    ...(forceIcon ? {} : { [HIDE_ICON_QUERY]: { justifyContent: 'center', flexGrow: 0 } }),
  },
  '& .MuiPickersInputBase-root': {
    color: tc.inputTextColor,
  },
  '& .MuiOutlinedInput-root, & .MuiPickersOutlinedInput-root': {
    '& fieldset, & .MuiPickersOutlinedInput-notchedOutline': {
      borderColor: tc.borderColor,
      borderRadius: `${BORDER_RADIUS.SMALL}px`,
    },
    '&:hover fieldset, &:hover .MuiPickersOutlinedInput-notchedOutline': {
      borderColor: tc.borderColor,
    },
    '&.Mui-focused fieldset, &.Mui-focused .MuiPickersOutlinedInput-notchedOutline': {
      borderColor: tc.borderColor,
    },
  },
})

// Below this width the calendar icon is dropped and the date is centered in the
// freed space; above it the icon stays and the date is left-aligned as usual.
const HIDE_ICON_QUERY = `@media ${EXTRA_SMALL_MAX_MEDIA_QUERY}`

const POPUP_BOX_SHADOW = '0 8px 24px rgba(0, 0, 0, 0.18)'

const FORCED_POPPER_Z_INDEX = 10010

const DOCKED_CLOCK_MAX_HEIGHT = 336

const DOCKED_CALENDAR_WIDTH = '238px'

const DOCKED_DAY_WIDTH = 'min(28px, calc(100% / 7 - 2px))'

const FORCED_POPPER_MODIFIERS = [
  { name: 'flip', enabled: false },
  { name: 'preventOverflow', enabled: false },
  { name: 'offset', enabled: false },
  { name: 'computeStyles', options: { adaptive: false } },
]

const buildPopperMobileSx = (): SystemStyleObject<Theme> => ({
  '& .MuiPaper-root': {
    width: 'min(256px, calc(100vw - 32px))',
    maxWidth: 'calc(100vw - 32px)',
    boxSizing: 'border-box',
  },
  '& .MuiDateCalendar-root': {
    width: '100%',
    maxWidth: '100%',
    height: 'auto',
    maxHeight: 'none',
  },
  '& .MuiDayCalendar-slideTransition': {
    minHeight: '180px',
  },
  '& .MuiDayCalendar-header, & .MuiDayCalendar-weekContainer': {
    justifyContent: 'space-around',
  },
  '& .MuiPickersDay-root, & .MuiPickerDay-root': {
    width: '28px',
    height: '28px',
    margin: '1px',
    fontSize: '12px',
  },
  '& .MuiDayCalendar-weekDayLabel': {
    width: '28px',
    margin: '1px',
    fontSize: '12px',
  },
  '& .MuiPickersCalendarHeader-root': {
    paddingLeft: '12px',
    paddingRight: '8px',
    marginTop: '8px',
  },
})

const buildForcedDockSx = (): SystemStyleObject<Theme> => ({
  'position': 'fixed !important',
  'left': '0 !important',
  'right': '0 !important',
  'top': 'auto !important',
  'bottom': `max(0px, min(var(${MOBILE_SHEET_HEIGHT_VAR}, 0px), 100vh - ${DOCKED_PICKER_HEIGHT}px)) !important`,
  'transform': 'none !important',
  'width': '100vw !important',
  'maxWidth': '100vw !important',
  '&::before': {
    content: '""',
    position: 'fixed',
    inset: 0,
    backgroundColor: getLoadingOverlayRgba(customColors.black, SHEET.SCRIM_OPACITY),
    zIndex: -1,
    pointerEvents: 'none',
  },
})

const buildForcedDockMobileSx = (): SystemStyleObject<Theme> => ({
  '& .MuiPaper-root': {
    width: '100%',
    maxWidth: '100vw',
    margin: 0,
    maxHeight: `max(100vh - var(${MOBILE_SHEET_HEIGHT_VAR}, 0px), ${DOCKED_PICKER_HEIGHT}px)`,
    borderRadius: `${BORDER_RADIUS.MOBILE_SHEET}px !important`,
    boxSizing: 'border-box',
    display: 'flex',
    justifyContent: 'center',
  },
  '& .MuiPickersLayout-contentWrapper': {
    gridTemplateColumns: `minmax(0, ${DOCKED_CALENDAR_WIDTH})`,
    maxWidth: 'calc(100vw - 2px)',
  },
  '& .MuiDateCalendar-root': {
    width: DOCKED_CALENDAR_WIDTH,
    maxWidth: '100%',
  },
  '& .MuiDayCalendar-monthContainer': {
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-evenly',
  },
  '& .MuiMultiSectionDigitalClock-root': {
    maxHeight: `${DOCKED_CLOCK_MAX_HEIGHT}px`,
  },
  '& .MuiDayCalendar-header, & .MuiDayCalendar-weekContainer': {
    justifyContent: 'space-around',
  },
  '& .MuiPickersDay-root, & .MuiPickerDay-root': {
    width: DOCKED_DAY_WIDTH,
    height: 'auto',
    aspectRatio: '1',
    margin: '1px',
    fontSize: '12px',
  },
  '& .MuiDayCalendar-weekDayLabel': {
    width: DOCKED_DAY_WIDTH,
    margin: '1px',
    fontSize: '12px',
  },
  '& .MuiPickersCalendarHeader-root': {
    paddingLeft: '12px',
    paddingRight: '4px',
    marginTop: '8px',
  },
  '& .MuiMultiSectionDigitalClockSection-root': {
    'width': '42px',
    'maxHeight': '100%',
    'scrollbarWidth': 'none',
    '&::-webkit-scrollbar': { display: 'none' },
  },
  '& .MuiMultiSectionDigitalClockSection-item': {
    width: '34px',
    minWidth: '34px',
    height: '34px',
    minHeight: '34px',
    padding: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '13px',
    borderRadius: '50%',
  },
})

const buildPopperSx = (tc: PickerThemeColors, forceIcon?: boolean): SxProps<Theme> => ({
  ...(forceIcon ? { zIndex: FORCED_POPPER_Z_INDEX, ...buildForcedDockSx() } : {}),
  [`@media ${MOBILE_MEDIA_QUERY}`]: forceIcon ? buildForcedDockMobileSx() : buildPopperMobileSx(),
  '& .MuiPaper-root': {
    'backgroundColor': tc.popupBg,
    'color': tc.inputTextColor,
    'borderRadius': `${BORDER_RADIUS.SMALL}px`,
    'border': `1px solid ${tc.popupOuterBorderColor}`,
    'boxShadow': POPUP_BOX_SHADOW,
    'overflow': 'hidden',
    '& .MuiOutlinedInput-root, & .MuiPickersOutlinedInput-root': {
      '& fieldset, & .MuiPickersOutlinedInput-notchedOutline': { borderColor: tc.borderColor },
      '&:hover fieldset, &:hover .MuiPickersOutlinedInput-notchedOutline': {
        borderColor: tc.borderColor,
      },
      '&.Mui-focused fieldset, &.Mui-focused .MuiPickersOutlinedInput-notchedOutline': {
        borderColor: tc.borderColor,
      },
    },
    // Calendar header
    '& .MuiPickersCalendarHeader-root': {
      'color': tc.inputTextColor,
      '& .MuiPickersCalendarHeader-switchViewButton': { color: tc.inputTextColor },
      '& .MuiPickersCalendarHeader-switchViewIcon': { color: tc.inputTextColor },
    },
    // Day cells
    '& .MuiPickerDay-root, & .MuiPickersDay-root': {
      'backgroundColor': 'transparent',
      'color': tc.inputTextColor,
      '&.MuiPickerDay-today, &.MuiPickersDay-today': {
        'borderColor': tc.inputTextColor,
        '&.Mui-selected': { borderColor: 'transparent' },
      },
      '&.Mui-selected': {
        'backgroundColor': tc.selectedBg,
        'color': tc.selectedText,
        '&:hover': { backgroundColor: tc.selectedBg },
      },
      '&:hover': { backgroundColor: tc.hoverBg },
      '&.Mui-disabled': { color: tc.placeholderColor, opacity: OPACITY.PLACEHOLDER },
    },
    '& .MuiDayCalendar-weekContainer': {
      '& .MuiTypography-root': { color: tc.inputTextColor },
    },
    '& .MuiDayCalendar-header': {
      '& .MuiDayCalendar-weekDayLabel': { color: tc.inputTextColor },
    },
    '& .MuiPickersArrowSwitcher-root': {
      '& .MuiIconButton-root': {
        'color': tc.inputTextColor,
        '&:hover': { backgroundColor: tc.hoverBg },
      },
    },
    // Toolbar (date/time display at top of dialog)
    '& .MuiPickersToolbar-root': {
      backgroundColor: tc.popupBg,
      color: tc.inputTextColor,
    },
    '& .MuiDateTimePickerToolbar-root': {
      backgroundColor: tc.popupBg,
    },
    '& .MuiPickersToolbar-content .MuiTypography-root': {
      color: tc.inputTextColor,
    },
    '& .MuiDateTimePickerToolbar-dateContainer .MuiTypography-root': {
      color: tc.inputTextColor,
    },
    '& .MuiDateTimePickerToolbar-timeContainer .MuiTypography-root': {
      color: tc.inputTextColor,
    },
    '& .MuiPickersToolbarButton-root': {
      color: tc.inputTextColor,
    },
    // Tabs (Date / Time switch)
    '& .MuiDateTimePickerTabs-root': {
      backgroundColor: tc.popupBg,
      borderBottom: `1px solid ${tc.borderColor}`,
    },
    '& .MuiTab-root': {
      'color': tc.placeholderColor,
      '&.Mui-selected': { color: tc.inputTextColor },
    },
    '& .MuiTabs-indicator': {
      backgroundColor: tc.inputTextColor,
    },
    // Clock face
    '& .MuiClock-root': {
      backgroundColor: tc.popupBg,
    },
    '& .MuiClock-clock': {
      backgroundColor: tc.hoverBg,
    },
    '& .MuiClock-pin': {
      backgroundColor: tc.iconColor,
    },
    '& .MuiClockPointer-root': {
      backgroundColor: tc.iconColor,
    },
    '& .MuiClockPointer-thumb': {
      backgroundColor: tc.iconColor,
      borderColor: tc.iconColor,
    },
    '& .MuiClockNumber-root': {
      'color': tc.inputTextColor,
      '&.Mui-selected': {
        backgroundColor: tc.iconColor,
        color: tc.popupBg,
      },
    },
    // Digital clock / multi-section time field
    '& .MuiDigitalClock-root': {
      backgroundColor: tc.popupBg,
    },
    '& .MuiDigitalClock-item': {
      'color': tc.inputTextColor,
      '&.Mui-selected': {
        'backgroundColor': tc.selectedBg,
        'color': tc.selectedText,
        '&:hover': { backgroundColor: tc.selectedBg },
      },
      '&:hover': { backgroundColor: tc.hoverBg },
    },
    '& .MuiMultiSectionDigitalClock-root': {
      backgroundColor: tc.popupBg,
      borderTop: `1px solid ${tc.borderColor}`,
      maxHeight: `${DOCKED_CLOCK_MAX_HEIGHT}px`,
    },
    '& .MuiMultiSectionDigitalClockSection-root': {
      'borderRight': `1px solid ${tc.borderColor}`,
      'maxHeight': '100%',
      '&:last-child': { borderRight: 'none' },
    },
    '& .MuiDayCalendar-monthContainer': {
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-evenly',
    },
    '& .MuiMultiSectionDigitalClockSection-item': {
      'color': tc.inputTextColor,
      '&.Mui-selected': {
        'backgroundColor': tc.selectedBg,
        'color': tc.selectedText,
        '&:hover': { backgroundColor: tc.selectedBg },
      },
      '&:hover': { backgroundColor: tc.hoverBg },
    },
    // Dialog divider
    '& .MuiDivider-root': {
      borderColor: tc.borderColor,
    },
    // Action buttons (OK / Cancel)
    '& .MuiDialogActions-root': {
      backgroundColor: tc.popupBg,
      borderTop: `1px solid ${tc.borderColor}`,
    },
    '& .MuiDialogActions-root .MuiButton-root': {
      color: tc.inputTextColor,
    },
  },
})

const buildDatePickerRootSx = (tc: PickerThemeColors, common: PickerSxObject): SxProps<Theme> => ({
  'width': '100%',
  'maxWidth': '100%',
  'minWidth': 0,
  'flex': '1 1 auto',
  'boxSizing': 'border-box',
  ...(common as SxProps<Theme>),
  '& .MuiInputLabel-sizeSmall': {
    fontFamily,
    'padding': '0px 2px',
    'background': tc.labelBackground,
    'color': tc.labelColor,
    'fontSize': fontSizes.base,
    'fontWeight': fontWeights.medium,
    'marginTop': '-2px',
    '&.Mui-focused': { color: tc.labelColor },
  },
})

export const useDatePickerStyles = (params: GluuDatePickerStyleParams) => {
  const {
    themeColors,
    isDark,
    textColor,
    backgroundColor,
    inputBackgroundColor,
    inputHeight,
    labelShrink = true,
    forceIcon = false,
  } = params
  const pickerTheme = useMemo(
    () =>
      buildPickerThemeColors(themeColors, isDark, textColor, backgroundColor, inputBackgroundColor),
    [themeColors, isDark, textColor, backgroundColor, inputBackgroundColor],
  )
  const { classes } = useLayoutStyles({
    labelColor: pickerTheme.labelColor,
    requiredColor: pickerTheme.requiredColor,
  })

  const sx = useMemo(() => {
    const common = buildCommonInputStyles(pickerTheme)
    const textFieldSx = buildTextFieldSx(pickerTheme, common, inputHeight, forceIcon)
    const popperSx = buildPopperSx(pickerTheme, forceIcon)
    const datePickerSx = buildDatePickerRootSx(pickerTheme, common)
    const paperSx: SxProps<Theme> = {
      backgroundColor: pickerTheme.popupBg,
      color: pickerTheme.inputTextColor,
      border: `1px solid ${pickerTheme.popupOuterBorderColor}`,
      borderRadius: `${BORDER_RADIUS.SMALL}px`,
      boxShadow: POPUP_BOX_SHADOW,
      overflow: 'hidden',
    }
    const slotProps = {
      textField: {
        size: TEXT_FIELD_SIZE,
        slotProps: { inputLabel: { shrink: labelShrink } },
        sx: textFieldSx,
      },
      popper: {
        sx: popperSx,
        ...(forceIcon ? { modifiers: FORCED_POPPER_MODIFIERS } : {}),
      },
      desktopPaper: { sx: paperSx },
      paper: { sx: paperSx },
      ...(forceIcon ? { actionBar: { actions: [] } } : {}),
    }
    return {
      textFieldSx,
      popperSx,
      datePickerSx,
      slotProps,
    }
  }, [pickerTheme, inputHeight, labelShrink, forceIcon])

  return {
    classes,
    ...sx,
  }
}
