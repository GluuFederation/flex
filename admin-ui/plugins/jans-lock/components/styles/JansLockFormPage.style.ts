import { makeStyles } from 'tss-react/mui'
import type { Theme } from '@mui/material/styles'
import {
  SPACING,
  BORDER_RADIUS,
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
  const secondaryText = isDark ? themeColors.fontColor : themeColors.textMuted
  const inputColors = {
    inputBg: formInputBg,
    inputBorderColor,
    fontColor: themeColors.fontColor,
    textMuted: themeColors.textMuted,
  }
  const dl = getDynamicListStyles({
    boxBg: cardBg,
    inputBg: formInputBg,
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
    sectionDescription: {
      color: secondaryText,
      fontSize: fontSizes.md,
      marginBottom: SPACING.SECTION_GAP,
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
      color: secondaryText,
      fontSize: fontSizes.base,
      fontWeight: fontWeights.medium,
    },
    tabErrors: {
      color: themeColors.errorColor,
      fontSize: fontSizes.base,
      marginTop: SPACING.CARD_CONTENT_GAP,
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
    formWithInputs: {
      '& input, & select, & .custom-select': {
        ...createFormInputStyles(inputColors),
        backgroundColor: `${formInputBg} !important`,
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
        backgroundColor: `${formInputBg} !important`,
        border: `1px solid ${inputBorderColor} !important`,
        ...createDisabledInputStyles(themeColors.fontColor),
      },
      '& input::placeholder': {
        color: `${themeColors.textMuted} !important`,
        opacity: OPACITY.PLACEHOLDER,
      },
      '& input:-webkit-autofill, & input:-webkit-autofill:hover, & input:-webkit-autofill:focus': {
        ...createFormInputAutofillStyles(inputColors),
        backgroundColor: `${formInputBg} !important`,
      },
    },
    listBox: {
      ...dl.listBox,
      marginTop: SPACING.CARD_CONTENT_GAP,
    },
    listBoxEmpty: dl.listBoxEmpty,
    listHeader: dl.listHeader,
    listTitle: dl.listTitle,
    listBody: dl.listBody,
    listRow: {
      'display': 'flex',
      'alignItems': 'flex-start',
      'gap': SPACING.SECTION_GAP,
      'paddingBottom': SPACING.CARD_CONTENT_GAP,
      'borderBottom': `1px solid ${inputBorderColor}`,
      '&:last-child': {
        paddingBottom: 0,
        borderBottom: 'none',
      },
      [theme.breakpoints.down('md')]: {
        flexDirection: 'column',
      },
    },
    listRowFields: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      columnGap: SPACING.SECTION_GAP,
      flex: 1,
      minWidth: 0,
      width: '100%',
      [theme.breakpoints.down('md')]: {
        gridTemplateColumns: '1fr',
      },
    },
    listEmpty: {
      color: themeColors.textMuted,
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
