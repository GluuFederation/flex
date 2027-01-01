import { makeStyles } from 'tss-react/mui'
import type { Theme } from '@mui/material/styles'
import {
  SPACING,
  BORDER_RADIUS,
  CEDARLING_CONFIG_SPACING,
  OPACITY,
  ICON_SIZE,
  MOBILE_MEDIA_QUERY,
  createMobilePageTitleStyle,
} from '@/constants'
import { fontSizes, fontWeights } from '@/styles/fonts'
import { getDynamicListStyles } from '@/styles/dynamicListStyles'
import type { ThemeConfig } from '@/context/theme/config'
import { createFormCardStyles } from '@/styles/formStyles'
import { createDisabledInputStyles } from '@/styles/disabledFieldStyles'
import {
  createFormGroupOverrides,
  createFormLabelStyles,
  createFormInputStyles,
  createFormInputFocusStyles,
  createFormInputAutofillStyles,
} from '@/styles/formStyles'

type JansLockFormPageStylesParams = {
  isDark: boolean
  themeColors: ThemeConfig
}

const SELECT_ARROW_SPACE = 44
const ERROR_SPACE = 20
const DOCS_LINK_PADDING = 9
const DOCS_LINK_ICON_WIDTH = 45
const DOCS_LINK_ICON_HEIGHT = 42

const formGroupBase = createFormGroupOverrides()

const fieldItemBase = {
  'width': '100%',
  'boxSizing': 'border-box' as const,
  ...formGroupBase,
  '& .form-group [class*="col"]': {
    ...formGroupBase['& .form-group [class*="col"]'],
    position: 'relative' as const,
    paddingBottom: ERROR_SPACE,
  },
  [`@media ${MOBILE_MEDIA_QUERY}`]: {
    '& .form-group [class*="col"]': {
      paddingBottom: 0,
    },
  },
}

export const useStyles = makeStyles<JansLockFormPageStylesParams>()((
  theme: Theme,
  { isDark, themeColors },
) => {
  const cardBg = themeColors.settings?.cardBackground ?? themeColors.card.background
  const formCardStyles = createFormCardStyles({ isDark, cardBg })
  const formInputBg = themeColors.settings?.formInputBackground ?? themeColors.inputBackground
  const inputBorderColor = themeColors.settings?.inputBorder ?? themeColors.borderColor
  const createFieldInputStyles = (inputBg: string) => {
    const inputColors = {
      inputBg,
      inputBorderColor,
      fontColor: themeColors.fontColor,
      textMuted: themeColors.textMuted,
    }
    return {
      '& input, & select, & .custom-select': {
        ...createFormInputStyles(inputColors),
        backgroundColor: `${inputBg} !important`,
        borderRadius: BORDER_RADIUS.SMALL,
      },
      '& select, & .custom-select': {
        paddingRight: SELECT_ARROW_SPACE,
      },
      '& input:focus, & input:focus-visible, & input:active, & select:focus, & select:focus-visible, & select:active':
        {
          ...createFormInputFocusStyles(inputColors),
          outlineOffset: '0 !important',
        },
      '& input:disabled, & select:disabled': {
        backgroundColor: `${inputBg} !important`,
        border: `1px solid ${inputBorderColor} !important`,
        ...createDisabledInputStyles(themeColors.fontColor),
      },
      '& input::placeholder': {
        color: `${themeColors.textMuted} !important`,
        opacity: OPACITY.PLACEHOLDER,
      },
      '& input:-webkit-autofill, & input:-webkit-autofill:hover, & input:-webkit-autofill:focus': {
        ...createFormInputAutofillStyles(inputColors),
        backgroundColor: `${inputBg} !important`,
      },
    }
  }
  const dl = getDynamicListStyles({
    boxBg: formInputBg,
    inputBg: cardBg,
    borderColor: inputBorderColor,
    fontColor: themeColors.fontColor,
    textMuted: themeColors.textMuted,
    errorColor: themeColors.errorColor,
  })

  return {
    mobilePageTitle: createMobilePageTitleStyle(themeColors.fontColor),
    formCard: {
      ...formCardStyles.formCard,
      'backgroundColor': `${cardBg} !important`,
      '& .card-body': {
        backgroundColor: `${cardBg} !important`,
        borderRadius: BORDER_RADIUS.DEFAULT,
      },
    },
    content: formCardStyles.content,
    section: {
      width: '100%',
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        '& input, & select, & textarea, & .custom-select, & .form-control, & .react-toggle': {
          pointerEvents: 'none' as const,
        },
      },
    },
    docsLink: {
      'display': 'flex',
      'alignItems': 'center',
      'gap': SPACING.CARD_BUTTON_GAP,
      'padding': DOCS_LINK_PADDING,
      'marginBottom': SPACING.SECTION_GAP,
      'backgroundColor': formInputBg,
      'border': `1px solid ${inputBorderColor}`,
      'borderRadius': BORDER_RADIUS.SMALL,
      '&, &:hover, &:focus': {
        textDecoration: 'none',
      },
      '&:hover, &:focus-visible': {
        borderColor: themeColors.formFooter.back.backgroundColor,
      },
    },
    docsLinkIcon: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      width: DOCS_LINK_ICON_WIDTH,
      height: DOCS_LINK_ICON_HEIGHT,
      color: themeColors.formFooter.back.textColor,
      backgroundColor: themeColors.formFooter.back.backgroundColor,
      borderRadius: BORDER_RADIUS.SMALL,
    },
    docsLinkText: {
      display: 'flex',
      flexDirection: 'column' as const,
      minWidth: 0,
      overflowWrap: 'anywhere' as const,
      lineHeight: 1.3,
    },
    docsLinkTitle: {
      color: themeColors.fontColor,
      fontSize: fontSizes.description,
      fontWeight: fontWeights.semiBold,
    },
    docsLinkUrl: {
      color: isDark ? themeColors.fontColor : themeColors.textMuted,
      fontSize: fontSizes.base,
      fontWeight: fontWeights.medium,
    },
    fieldsGrid: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      columnGap: SPACING.SECTION_GAP,
      rowGap: SPACING.CARD_CONTENT_GAP,
      width: '100%',
      alignItems: 'start',
      minWidth: 0,
      [theme.breakpoints.down('md')]: {
        gridTemplateColumns: '1fr',
      },
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        rowGap: SPACING.SECTION_GAP,
      },
    },
    fieldItem: {
      ...fieldItemBase,
      minWidth: 0,
    },
    fieldItemFullWidth: {
      ...fieldItemBase,
      gridColumn: '1 / -1',
    },
    formLabels: createFormLabelStyles(themeColors.fontColor),
    formWithInputs: createFieldInputStyles(formInputBg),
    listBox: {
      ...dl.listBox,
      padding: SPACING.CARD_PADDING,
      marginTop: SPACING.CARD_CONTENT_GAP,
    },
    listHeader: dl.listHeader,
    listTitle: dl.listTitle,
    listBody: {
      ...dl.listBody,
      gap: SPACING.CARD_PADDING,
    },
    listRow: {
      'paddingBottom': SPACING.CARD_PADDING - ERROR_SPACE,
      'borderBottom': `1px solid ${isDark ? cardBg : inputBorderColor}`,
      '&:last-child': {
        paddingBottom: 0,
        marginBottom: -ERROR_SPACE,
        borderBottom: 'none',
      },
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        'paddingBottom': SPACING.CARD_PADDING,
        '&:last-child': {
          paddingBottom: 0,
          marginBottom: 0,
        },
      },
    },
    listRowFields: {
      ...createFieldInputStyles(cardBg),
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      columnGap: SPACING.SECTION_GAP,
      minWidth: 0,
      width: '100%',
      [theme.breakpoints.down('md')]: {
        gridTemplateColumns: '1fr',
      },
    },
    listRowAction: {
      display: 'flex',
      alignItems: 'center',
      gridColumn: 3,
      gridRow: 1,
      alignSelf: 'end',
      height: CEDARLING_CONFIG_SPACING.INPUT_HEIGHT,
      marginBottom: ERROR_SPACE,
      [theme.breakpoints.down('md')]: {
        gridColumn: 'auto',
        gridRow: 'auto',
        height: 'auto',
      },
    },
    listEmpty: {
      color: isDark ? themeColors.fontColor : themeColors.textMuted,
      fontSize: fontSizes.base,
    },
    listActionBtn: dl.listActionBtn,
    listActionIcon: {
      fontSize: ICON_SIZE.SM,
      marginRight: theme.spacing(0.5),
      flexShrink: 0,
    },
  }
})
