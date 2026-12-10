import { makeStyles } from 'tss-react/mui'
import {
  createMobilePageTitleStyle,
  SPACING,
  BORDER_RADIUS,
  OPACITY,
  MOBILE_MEDIA_QUERY,
} from '@/constants'
import type { ThemeConfig } from '@/context/theme/config'
import { fontFamily, fontWeights, fontSizes, lineHeights } from '@/styles/fonts'
import { createFormCardStyles } from '@/styles/formStyles'

type StylesParams = {
  themeColors: ThemeConfig
  isDark: boolean
}

const INPUT_HEIGHT = 52
const INPUT_PADDING_VERTICAL = 14
const INPUT_PADDING_HORIZONTAL = 21
const SELECT_ARROW_SPACE = 44
const LABEL_MARGIN_BOTTOM = 2
const ERROR_SPACE = 12

export const useStyles = makeStyles<StylesParams>()((theme, { themeColors, isDark }) => {
  const settings = themeColors.settings
  const formCardStyles = createFormCardStyles({
    isDark,
    cardBg: settings?.cardBackground ?? themeColors.card.background,
  })
  const formInputBg = settings?.formInputBackground ?? themeColors.inputBackground
  const inputBorderColor = settings?.inputBorder ?? themeColors.borderColor

  return {
    mobilePageTitle: createMobilePageTitleStyle(themeColors.fontColor),
    licenseCard: formCardStyles.formCard,
    content: formCardStyles.content,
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
    },
    fieldItem: {
      'width': '100%',
      'minWidth': 0,
      'boxSizing': 'border-box' as const,
      '& .form-group': {
        display: 'flex',
        flexDirection: 'column',
        margin: 0,
        padding: 0,
      },
      '& .form-group.row': {
        marginLeft: 0,
        marginRight: 0,
        flexDirection: 'column' as const,
        flexWrap: 'nowrap' as const,
      },
      '& .form-group > label': {
        flex: '0 0 auto',
        width: '100%',
        maxWidth: '100%',
        paddingLeft: 0,
        paddingRight: 0,
        paddingTop: '0 !important',
        paddingBottom: '0 !important',
        marginBottom: `${LABEL_MARGIN_BOTTOM}px !important`,
      },
      '& .form-group > label h5, & .form-group > label h5 span': {
        margin: '0 !important',
      },
      '& .form-group [class*="col"]': {
        flex: '0 0 100%',
        width: '100%',
        maxWidth: '100%',
        paddingLeft: 0,
        paddingRight: 0,
        position: 'relative',
        paddingBottom: ERROR_SPACE,
        minWidth: 0,
        boxSizing: 'border-box',
      },
      '& .input-group': {
        margin: 0,
      },
      '& [data-field-error]': {
        position: 'absolute',
        fontSize: `${fontSizes.sm} !important`,
      },
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        '& .form-group [class*="col"]': {
          paddingBottom: 0,
        },
      },
    },
    formLabels: {
      '& label, & label h5, & label h5 span, & label .MuiSvgIcon-root': {
        color: `${themeColors.fontColor} !important`,
        fontFamily: `${fontFamily} !important`,
        fontSize: `${fontSizes.base} !important`,
        fontStyle: 'normal',
        fontWeight: `${fontWeights.semiBold} !important`,
        lineHeight: `${lineHeights.normal} !important`,
        margin: '0 !important',
      },
    },
    formWithInputs: {
      '& input, & select, & .custom-select': {
        backgroundColor: `${formInputBg} !important`,
        border: `1px solid ${inputBorderColor}`,
        borderRadius: BORDER_RADIUS.SMALL,
        color: `${themeColors.fontColor} !important`,
        minHeight: INPUT_HEIGHT,
        height: 'auto',
        paddingTop: INPUT_PADDING_VERTICAL,
        paddingBottom: INPUT_PADDING_VERTICAL,
        paddingLeft: INPUT_PADDING_HORIZONTAL,
        paddingRight: INPUT_PADDING_HORIZONTAL,
      },
      '& select, & .custom-select': {
        paddingRight: SELECT_ARROW_SPACE,
      },
      '& input:disabled, & select:disabled': {
        backgroundColor: `${formInputBg} !important`,
        border: `1px solid ${inputBorderColor} !important`,
        color: `${themeColors.fontColor} !important`,
        WebkitTextFillColor: `${themeColors.fontColor} !important`,
        opacity: `${OPACITY.FULL} !important`,
        cursor: 'not-allowed',
      },
    },
    card: {
      backgroundColor: settings?.cardBackground ?? themeColors.card.background,
      borderRadius: '16px',
      border: `1px solid ${themeColors.card.border}`,
    },
    cardBody: {
      padding: '15px',
    },
  }
})
