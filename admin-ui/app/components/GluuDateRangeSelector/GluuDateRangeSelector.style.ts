import { makeStyles } from 'tss-react/mui'
import { fontFamily, fontWeights, fontSizes, lineHeights, letterSpacing } from '@/styles/fonts'
import {
  BORDER_RADIUS,
  getSegmentedButtonStyle,
  INPUT,
  SEGMENTED_CONTROL,
  SPACING,
} from '@/constants'
import { SHARED_DROPDOWN_STYLES } from '@/components/GluuDropdown/sharedDropdownStyles'

const PRESET_GROUP_WIDTH = SEGMENTED_CONTROL.BUTTON_MIN_WIDTH * 3
const DATE_GROUP_MIN_WIDTH = 440
const DATE_PICKERS_MIN_WIDTH = 300
const VIEW_BUTTON_MIN_WIDTH = 96
const FILL_ROW = 999

const PRESET_MENU_Z_INDEX = SHARED_DROPDOWN_STYLES.menuZIndex
const PRESET_MENU_EDGE = 64

export const VIEW_BUTTON_STYLE = {
  minWidth: VIEW_BUTTON_MIN_WIDTH,
  minHeight: INPUT.COMPACT_HEIGHT,
  borderRadius: BORDER_RADIUS.SMALL,
  fontFamily,
  fontStyle: 'normal' as const,
  lineHeight: lineHeights.normal,
  letterSpacing: letterSpacing.button,
}

export const getPresetButtonStyle = (isFirst: boolean, isLast: boolean) => ({
  ...getSegmentedButtonStyle(isFirst, isLast),
  marginLeft: 0,
})

const useStyles = makeStyles<{ errorColor: string }>()((theme, { errorColor }) => ({
  container: {
    alignItems: 'center',
    justifyContent: 'space-between',
    flexDirection: 'column-reverse',
    [theme.breakpoints.up('md')]: {
      flexDirection: 'row',
    },
  },
  headingCol: {
    width: '100%',
    marginTop: SPACING.CARD_BUTTON_GAP,
    [theme.breakpoints.up('md')]: {
      width: 'auto',
      marginTop: 0,
    },
  },
  heading: {
    fontFamily,
    fontSize: fontSizes['2xl'],
    fontStyle: 'normal',
    fontWeight: fontWeights.medium,
    lineHeight: lineHeights.relaxed,
    margin: 0,
    [theme.breakpoints.up('md')]: {
      lineHeight: lineHeights.tight,
    },
  },
  controlsCol: {
    width: '100%',
    [theme.breakpoints.up('md')]: {
      width: 'auto',
    },
  },
  controls: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: SPACING.CARD_BUTTON_GAP,
    rowGap: SPACING.CARD_GAP,
  },
  presetGroup: {
    'display': 'flex',
    'flex': `1 1 ${PRESET_GROUP_WIDTH}px`,
    'minWidth': 0,
    '& > *': {
      flex: '1 1 0',
      minWidth: 0,
    },
    '& > * + *': {
      marginLeft: SEGMENTED_CONTROL.BORDER_OVERLAP,
    },
  },
  dateGroup: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: SPACING.CARD_BUTTON_GAP,
    flex: `${FILL_ROW} 1 ${DATE_GROUP_MIN_WIDTH}px`,
    minWidth: 0,
  },
  presetSlot: {
    'position': 'relative',
    '&:first-of-type > div': { left: `max(50%, ${PRESET_MENU_EDGE}px)` },
    '&:last-of-type > div': { left: `min(50%, calc(100% - ${PRESET_MENU_EDGE}px))` },
  },
  presetMenu: {
    position: 'absolute',
    top: '100%',
    left: '50%',
    transform: 'translateX(-50%)',
    zIndex: PRESET_MENU_Z_INDEX,
    display: 'flex',
    whiteSpace: 'nowrap',
  },
  datePickerCol: {
    flex: `${FILL_ROW} 1 ${DATE_PICKERS_MIN_WIDTH}px`,
    minWidth: 0,
  },
  invalidDates: {
    '&& .Mui-error .MuiPickersOutlinedInput-notchedOutline': {
      borderColor: errorColor,
    },
  },
  dateError: {
    fontFamily,
    fontSize: fontSizes.base,
    color: errorColor,
    margin: 0,
    marginTop: SPACING.CARD_BUTTON_GAP,
    [theme.breakpoints.up('md')]: {
      textAlign: 'right',
    },
  },
  viewCol: {
    flex: '1 0 auto',
  },
}))

export { useStyles }
