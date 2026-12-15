import { makeStyles } from 'tss-react/mui'
import type { ThemeConfig } from '@/context/theme/config'
import { BORDER_RADIUS, SPACING } from '@/constants'
import { fontFamily, fontSizes } from '@/styles/fonts'
import {
  createFormGroupOverrides,
  createFormLabelStyles,
  createFormInputStyles,
  createFormInputFocusStyles,
  createFormInputAutofillStyles,
} from '@/styles/formStyles'
import { createDisabledInputStyles } from '@/styles/disabledFieldStyles'

type SsaFormStylesParams = {
  isDark: boolean
  themeColors: ThemeConfig
}

export const useStyles = makeStyles<SsaFormStylesParams>()((_, { isDark, themeColors }) => {
  const settings = themeColors.settings
  const inputBorderColor = settings?.inputBorder ?? themeColors.borderColor
  const inputBg = themeColors.inputBackground
  const inputColors = {
    inputBg,
    inputBorderColor,
    fontColor: themeColors.fontColor,
    textMuted: themeColors.textMuted,
  }

  const formGroupNoErrors = createFormGroupOverrides()

  return {
    formRoot: {
      fontFamily,
      'display': 'flex',
      'alignItems': 'stretch',
      'flexWrap': 'wrap' as const,

      '& > [class*="col-"]': {
        display: 'flex',
        flexDirection: 'column',
      },

      ...createFormLabelStyles(themeColors.fontColor),

      '& input::placeholder, & textarea::placeholder': {
        color: `${themeColors.textMuted} !important`,
      },

      '& input:not(.MuiOutlinedInput-input):not(.react-toggle-screenreader-only), & select, & textarea, & .custom-select':
        createFormInputStyles(inputColors),

      '& select, & .custom-select': {
        paddingRight: 44,
      },

      '& input:focus, & input:active, & select:focus, & select:active, & textarea:focus, & textarea:active, & .custom-select:focus, & .custom-select:active, & .form-control:focus, & .form-control:active':
        createFormInputFocusStyles(inputColors),

      '& input:disabled, & select:disabled, & textarea:disabled, & .custom-select:disabled':
        createDisabledInputStyles(themeColors.fontColor),

      '& input:-webkit-autofill, & input:-webkit-autofill:hover, & input:-webkit-autofill:focus, & input:-webkit-autofill:active':
        createFormInputAutofillStyles(inputColors),
    },

    leftStack: {
      display: 'flex',
      flexDirection: 'column',
      gap: SPACING.CARD_CONTENT_GAP,
      minWidth: 0,
      flex: 1,
    },
    sectionCard: {
      'backgroundColor': isDark
        ? (settings?.cardBackground ?? themeColors.card.background)
        : themeColors.background,
      'border': isDark ? 'none' : `1px solid ${themeColors.borderColor}`,
      'borderRadius': BORDER_RADIUS.DEFAULT,
      'padding': 20,
      'boxSizing': 'border-box',
      'display': 'flex',
      'flexDirection': 'column',
      'gap': SPACING.CARD_CONTENT_GAP,
      ...formGroupNoErrors,
      '& > .form-group [data-field-error]': {
        display: 'none !important',
      },
    },
    fieldsGrid: {
      'display': 'grid',
      'gridTemplateColumns': 'repeat(2, minmax(0, 1fr))',
      'columnGap': SPACING.SECTION_GAP,
      'rowGap': SPACING.SECTION_GAP,
      'alignItems': 'start' as const,
      '@media (max-width: 900px)': {
        gridTemplateColumns: '1fr',
      },
      ...formGroupNoErrors,
      '& .form-group > label': {
        ...formGroupNoErrors['& .form-group > label'],
        paddingTop: '0 !important',
        paddingBottom: '0 !important',
        marginBottom: '4px !important',
      },
      '& .form-group > label[class*="col"]': {
        flexBasis: 'auto',
        flexGrow: 0,
        flexShrink: 0,
        position: 'static' as const,
        paddingBottom: '0 !important',
      },
    },
    fullRow: {
      gridColumn: '1 / -1',
    },
    toggleCell: {
      'minWidth': 0,
      'boxSizing': 'border-box' as const,
      ...createFormGroupOverrides(),
      '& .form-group > label': {
        ...createFormGroupOverrides()['& .form-group > label'],
        paddingTop: '0 !important',
        paddingBottom: '0 !important',
        marginBottom: '2px !important',
      },
      '& .form-group [class*="col"]': {
        boxSizing: 'border-box' as const,
      },
    },
    autocompleteFieldWrap: {
      display: 'flex',
      flexDirection: 'column',
      minWidth: 0,
    },
    autocompleteCardWrap: {
      'width': '100%',
      '& > div': {
        padding: '12px !important',
        width: '100%',
        boxSizing: 'border-box' as const,
      },
      '& > div > div:first-of-type': {
        marginBottom: '4px !important',
      },
      '& > div > div:nth-of-type(2)': {
        display: 'block !important',
        width: '100%',
      },
      '& > div > div:nth-of-type(2) > div': {
        width: '100%',
      },
      '& .MuiAutocomplete-root, & .MuiFormControl-root, & .MuiOutlinedInput-root': {
        width: '100% !important',
      },
      '& .MuiOutlinedInput-root [role="combobox"]': {
        backgroundColor: 'transparent !important',
      },
    },
    autocompleteFieldError: {
      display: 'block',
      color: themeColors.errorColor,
      fontSize: fontSizes.sm,
      margin: '1px 2px',
    },
    toggleError: {
      display: 'block',
      color: themeColors.errorColor,
      fontSize: fontSizes.sm,
      margin: '2px 2px 0',
    },
    datePickerCell: {
      'position': 'relative' as const,
      'minWidth': 0,
      'boxSizing': 'border-box' as const,
      'display': 'flex',
      'flexDirection': 'column',
      'alignItems': 'stretch',
      '& .MuiInputBase-root': {
        backgroundColor: `${inputBg} !important`,
      },
      // The picker renders its value in section spans rather than an input, so the
      // solid disabled colour has to be applied there too.
      '& .MuiPickersInputBase-root.Mui-disabled': {
        ...createDisabledInputStyles(themeColors.fontColor),
        '& .MuiPickersInputBase-sectionContent, & .MuiPickersSectionList-sectionContent': {
          color: `${themeColors.fontColor} !important`,
          WebkitTextFillColor: `${themeColors.fontColor} !important`,
        },
      },
      '& .MuiInputLabel-root, & .MuiPickersInputBase-root .MuiInputLabel-root': {
        display: 'none',
      },
      '& .MuiOutlinedInput-notchedOutline legend, & .MuiPickersOutlinedInput-notchedOutline legend':
        {
          display: 'none',
          width: 0,
          maxWidth: 0,
        },
      '& label': {
        flex: '0 0 auto',
        display: 'block',
        width: '100%',
        maxWidth: '100%',
        paddingTop: 0,
        paddingBottom: 0,
        paddingLeft: 0,
        paddingRight: 0,
        marginBottom: '4px !important',
      },
    },
    datePickerError: {
      position: 'absolute' as const,
      top: '100%',
      left: 0,
      marginTop: 2,
      color: themeColors.errorColor,
      fontSize: fontSizes.sm,
    },
    claimsPanelWrap: {
      flex: 1,
      minHeight: 0,
      display: 'flex',
      flexDirection: 'column',
    },
    dynamicClaimsWrap: {
      'display': 'flex',
      'flexDirection': 'column',
      'gap': 0,
      '& > *': {
        paddingBottom: SPACING.CARD_CONTENT_GAP,
      },
      ...formGroupNoErrors,
      '& .form-group': {
        ...formGroupNoErrors['& .form-group'],
        paddingBottom: 0,
      },
    },
  }
})
