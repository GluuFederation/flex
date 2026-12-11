import { makeStyles } from 'tss-react/mui'
import type { Theme } from '@mui/material/styles'
import type { ThemeConfig } from '@/context/theme/config'
import {
  SPACING,
  BORDER_RADIUS,
  MAPPING_SPACING,
  OPACITY,
  MOBILE_MEDIA_QUERY,
  createMobilePageTitleStyle,
} from '@/constants'
import { fontSizes, fontWeights } from '@/styles/fonts'
import { getCardBorderStyle } from '@/styles/cardBorderStyles'
import { createEmptyReadOnlyTextStyles } from '@/styles/disabledFieldStyles'
import {
  createFormGroupOverrides,
  createFormLabelStyles,
  createFormInputStyles,
  createFormInputFocusStyles,
  createInfoAlertStyles,
} from '@/styles/formStyles'

type StyleProps = {
  isDark: boolean
  themeColors: ThemeConfig
}

export const useStyles = makeStyles<StyleProps>()((theme: Theme, { isDark, themeColors }) => {
  const cardBorderStyle = getCardBorderStyle({ isDark })
  const cardBg = themeColors.settings?.cardBackground ?? themeColors.card.background
  const formInputBg = themeColors.settings?.formInputBackground ?? themeColors.inputBackground
  const inputBorderColor = themeColors.settings?.inputBorder ?? themeColors.borderColor
  const fontColor = themeColors.fontColor
  const textMuted = themeColors.textMuted
  const inputColors = { inputBg: formInputBg, inputBorderColor, fontColor, textMuted }

  return {
    mobilePageTitle: createMobilePageTitleStyle(fontColor),
    pageCard: {
      backgroundColor: cardBg,
      borderRadius: BORDER_RADIUS.DEFAULT,
      ...cardBorderStyle,
      padding: SPACING.CARD_PADDING,
    },
    sectionTitle: {
      color: fontColor,
      fontSize: fontSizes.lg,
      fontWeight: fontWeights.bold,
      marginBottom: 0,
    },
    list: {
      display: 'flex',
      flexDirection: 'column',
      gap: SPACING.SECTION_GAP,
      marginTop: SPACING.SECTION_GAP,
    },
    accordionWrapper: {
      marginBottom: 0,
    },
    accordionHeader: {
      'display': 'flex',
      'alignItems': 'center',
      'justifyContent': 'space-between',
      'padding': `14px ${SPACING.SECTION_GAP}px`,
      'backgroundColor': formInputBg,
      'border': `1px solid ${inputBorderColor}`,
      'borderRadius': MAPPING_SPACING.INFO_ALERT_BORDER_RADIUS,
      'cursor': 'pointer',
      'transition': 'background-color 0.15s ease-in-out',
      'color': fontColor,
      'fontWeight': fontWeights.semiBold,
      'fontSize': fontSizes.base,
      'userSelect': 'none' as const,
      'outline': 'none',
      '&:hover': {
        opacity: OPACITY.OVERLAY,
      },
      '&:focus': {
        outline: 'none',
      },
      '&:focus-visible': {
        outline: 'none',
      },
    },
    accordionHeaderOpen: {
      borderBottomLeftRadius: 0,
      borderBottomRightRadius: 0,
      borderBottom: 'none',
    },
    chevronIcon: {
      width: 18,
      height: 18,
      color: fontColor,
      flexShrink: 0,
      transition: 'transform 0.3s ease',
    },
    chevronIconOpen: {
      transform: 'rotate(180deg)',
    },
    accordionBody: {
      'display': 'flex',
      'flexDirection': 'column',
      'gap': SPACING.CARD_CONTENT_GAP,
      'padding': `${SPACING.SECTION_GAP}px ${SPACING.SECTION_GAP}px ${SPACING.CARD_CONTENT_GAP}px`,
      'border': `1px solid ${inputBorderColor}`,
      'borderTop': 'none',
      'borderBottomLeftRadius': MAPPING_SPACING.INFO_ALERT_BORDER_RADIUS,
      'borderBottomRightRadius': MAPPING_SPACING.INFO_ALERT_BORDER_RADIUS,
      'backgroundColor': cardBg,
      ...createFormGroupOverrides(),
      ...createFormLabelStyles(fontColor),
      '& input, & textarea': {
        ...createFormInputStyles(inputColors),
        cursor: 'not-allowed',
      },
      '& textarea': {
        height: 'auto',
        overflow: 'auto',
      },
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        '& textarea': {
          resize: 'none' as const,
        },
      },
      '& input:focus, & input:focus-visible, & input:active, & textarea:focus, & textarea:focus-visible':
        {
          ...createFormInputFocusStyles(inputColors),
        },
      '& input::placeholder, & textarea::placeholder': createEmptyReadOnlyTextStyles(fontColor),
    },
    fieldsGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(2, 1fr)',
      columnGap: SPACING.SECTION_GAP,
      rowGap: SPACING.CARD_CONTENT_GAP,
      [theme.breakpoints.down('md')]: {
        gridTemplateColumns: '1fr',
      },
    },
    fieldItem: {
      minWidth: 0,
    },
    fieldItemFullWidth: {
      gridColumn: '1 / -1',
      minWidth: 0,
    },
    formLabels: createFormLabelStyles(fontColor),
    ...createInfoAlertStyles(themeColors.infoAlert),
  }
})
