import { makeStyles } from 'tss-react/mui'
import customColors, { getLoadingOverlayRgba } from '@/customColors'
import { fontFamily, fontWeights, fontSizes, lineHeights, letterSpacing } from '@/styles/fonts'
import { getCardBorderStyle } from '@/styles/cardBorderStyles'
import { createInfoAlertStyles } from '@/styles/formStyles'
import {
  BORDER_RADIUS,
  CEDARLING_CONFIG_SPACING,
  getScrollbarStyles,
  MAPPING_SPACING,
  MOBILE_MEDIA_QUERY,
  MODAL,
  OPACITY,
} from '@/constants'
import type { ThemeConfig } from '@/context/theme/config'

interface StylesParams {
  isDark: boolean
  themeColors: ThemeConfig
}

const OVERLAY_BG_LIGHT = getLoadingOverlayRgba(customColors.black, OPACITY.OVERLAY)
const OVERLAY_BG_DARK = getLoadingOverlayRgba(customColors.darkCardBg, OPACITY.OVERLAY)

const TITLE_HALF_LEADING = (parseFloat(lineHeights.XXXLoose) - parseFloat(fontSizes['3xl'])) / 2

const CONTENT_WIDTH = 898
const CONTENT_GAP = 16
const TEXTAREA_HEIGHT = 161
const CLOSE_BUTTON_SIZE = 32
const CLOSE_BUTTON_OFFSET = 16
const BUTTON_MIN_HEIGHT = '40px'
const BUTTON_PADDING = '8px 28px'

const SCROLL_VIEWPORT_PADDING = 24

// Figma insets the dialog content 25px, with the title starting 20px from the top.
const MOBILE_CONTENT_PAD = 25
const MOBILE_CONTENT_PAD_TOP = 20
const MOBILE_CONTENT_GAP = 14

// Figma reason textarea: 15px horizontal / 20px top inner inset.
const MOBILE_TEXTAREA_PADDING_X = 15
const MOBILE_TEXTAREA_PADDING_Y = 20

const CONTENT_BUTTONS_PADDING = CEDARLING_CONFIG_SPACING.BUTTONS_MT + 5
const CHECKBOX_LABEL_GAP_ADJUST = MAPPING_SPACING.CHECKBOX_LABEL_GAP - 1
const BORDER_RADIUS_SMALL_ADJUST = BORDER_RADIUS.SMALL - 2
const CHECKBOX_LABEL_GAP_PLUS = MAPPING_SPACING.CHECKBOX_LABEL_GAP + 3
const OPERATIONS_VISIBLE_ROWS = 5
const OPERATIONS_ROW_HEIGHT = 36
const OPERATIONS_GAP = CHECKBOX_LABEL_GAP_PLUS
const OPERATIONS_SCROLL_MAX_HEIGHT =
  OPERATIONS_ROW_HEIGHT * OPERATIONS_VISIBLE_ROWS + OPERATIONS_GAP * (OPERATIONS_VISIBLE_ROWS - 1)

export const useStyles = makeStyles<StylesParams>()((_theme, { isDark, themeColors }) => {
  const cardBorderStyle = getCardBorderStyle({ isDark })
  const modalBg = themeColors.settings?.cardBackground ?? themeColors.card.background
  const infoAlertStyles = createInfoAlertStyles(themeColors.infoAlert)

  return {
    modalScroll: {
      position: 'fixed',
      inset: 0,
      zIndex: 1050,
      display: 'flex',
      padding: `${SCROLL_VIEWPORT_PADDING}px 0`,
      overflowY: 'auto',
      boxSizing: 'border-box',
    },
    modalContainer: {
      ...cardBorderStyle,
      outline: 'none',
      position: 'relative',
      margin: 'auto',
      backgroundColor: modalBg,
      borderRadius: BORDER_RADIUS.DEFAULT,
      width: `min(${MODAL.WIDTH}px, ${MODAL.MAX_VW})`,
      maxWidth: `${MODAL.WIDTH}px`,
      height: 'auto',
      flexShrink: 0,
      display: 'flex',
      flexDirection: 'column',
      padding: 0,
      boxSizing: 'border-box',
      overflow: 'visible',
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        borderRadius: BORDER_RADIUS.MEDIUM_SMALL,
      },
    },
    contentArea: {
      display: 'flex',
      flexDirection: 'column',
      flex: 1,
      padding: `${CONTENT_BUTTONS_PADDING}px`,
      gap: CONTENT_GAP,
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        padding: `${MOBILE_CONTENT_PAD_TOP}px ${MOBILE_CONTENT_PAD}px ${MOBILE_CONTENT_PAD}px`,
        gap: MOBILE_CONTENT_GAP,
      },
    },
    overlay: {
      position: 'fixed',
      inset: 0,
      backgroundColor: isDark ? OVERLAY_BG_DARK : OVERLAY_BG_LIGHT,
      backdropFilter: 'blur(4px)',
      WebkitBackdropFilter: 'blur(4px)',
      zIndex: 1040,
      cursor: 'pointer',
      border: 'none',
      padding: 0,
      margin: 0,
    },
    title: {
      fontFamily,
      fontWeight: fontWeights.bold,
      fontSize: fontSizes['3xl'],
      lineHeight: lineHeights.XXXLoose,
      color: themeColors.fontColor,
      margin: 0,
      paddingLeft: 0,
      textAlign: 'left',
      wordWrap: 'break-word',
      overflowWrap: 'break-word',
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        fontSize: fontSizes['2xl'],
        lineHeight: lineHeights.snug,
      },
    },
    description: {
      margin: 0,
      color: themeColors.fontColor,
      fontSize: fontSizes.md,
      lineHeight: lineHeights.normal,
    },
    closeButton: {
      'position': 'absolute',
      'top': `${CLOSE_BUTTON_OFFSET}px`,
      'right': `${CLOSE_BUTTON_OFFSET}px`,
      'width': `${CLOSE_BUTTON_SIZE}px`,
      'height': `${CLOSE_BUTTON_SIZE}px`,
      'minHeight': `${CLOSE_BUTTON_SIZE}px`,
      'padding': 0,
      'border': 'none',
      'background': 'transparent',
      'cursor': 'pointer',
      'display': 'flex',
      'alignItems': 'center',
      'justifyContent': 'center',
      'fontSize': fontSizes.content,
      'lineHeight': 1,
      'color': themeColors.fontColor,
      'borderRadius': '50%',
      '& i': {
        fontSize: 'inherit',
        lineHeight: 1,
      },
      '&:hover': {
        opacity: OPACITY.FULL - OPACITY.DISABLED,
      },
    },
    textareaContainer: {
      width: '100%',
      maxWidth: `${CONTENT_WIDTH}px`,
      height: `${TEXTAREA_HEIGHT}px`,
      flexShrink: 0,
      backgroundColor: themeColors.inputBackground,
      border: `1px solid ${themeColors.borderColor}`,
      borderRadius: BORDER_RADIUS.SMALL,
      padding: 0,
      boxSizing: 'border-box',
    },
    textarea: {
      'width': '100%',
      'height': '100%',
      'padding': '14px 21px',
      'backgroundColor': 'transparent',
      'border': 'none',
      'borderRadius': BORDER_RADIUS.SMALL,
      fontFamily,
      'fontSize': fontSizes.base,
      'fontWeight': fontWeights.medium,
      'lineHeight': lineHeights.relaxed,
      'color': themeColors.fontColor,
      'resize': 'none',
      'outline': 'none',
      'boxSizing': 'border-box',
      '&::placeholder': {
        color: themeColors.textMuted,
        opacity: OPACITY.FULL,
      },
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        padding: `${MOBILE_TEXTAREA_PADDING_Y}px ${MOBILE_TEXTAREA_PADDING_X}px`,
      },
    },
    alertBanner: infoAlertStyles.infoAlert,
    alertText: infoAlertStyles.infoText,
    alertIconInfo: infoAlertStyles.infoIcon,
    alertIconSuccess: {
      ...infoAlertStyles.infoIcon,
      color: themeColors.badges.statusActive,
    },
    alertIconWarning: {
      ...infoAlertStyles.infoIcon,
      color: themeColors.warningColor,
    },
    alertIconError: {
      ...infoAlertStyles.infoIcon,
      color: themeColors.errorColor,
    },
    errorMessage: {
      fontFamily,
      fontWeight: fontWeights.medium,
      fontSize: fontSizes.base,
      lineHeight: lineHeights.relaxed,
      margin: 0,
    },
    operationsList: {
      display: 'flex',
      flexDirection: 'column',
      gap: OPERATIONS_GAP,
      paddingTop: TITLE_HALF_LEADING,
      paddingBottom: TITLE_HALF_LEADING,
      overflowX: 'hidden',
      width: '80%',
      alignSelf: 'flex-start',
    },
    operationsTitle: {
      fontFamily,
      fontWeight: fontWeights.bold,
      fontSize: fontSizes.xl,
      lineHeight: lineHeights.normal,
      color: themeColors.fontColor,
      margin: 0,
    },
    operationsScroll: {
      ...getScrollbarStyles(themeColors),
      display: 'flex',
      flexDirection: 'column',
      gap: OPERATIONS_GAP,
      maxHeight: OPERATIONS_SCROLL_MAX_HEIGHT,
      overflowY: 'auto',
      overflowX: 'hidden',
      paddingRight: CHECKBOX_LABEL_GAP_ADJUST,
    },
    operationRow: {
      display: 'grid',
      gridTemplateColumns: 'auto 1fr auto 2fr',
      alignItems: 'start',
      columnGap: OPERATIONS_GAP,
    },
    operationLabel: {
      fontFamily,
      fontWeight: fontWeights.bold,
      fontSize: fontSizes.md,
      color: themeColors.fontColor,
      textAlign: 'center',
      whiteSpace: 'nowrap' as const,
    },
    operationBadge: {
      fontFamily,
      fontWeight: fontWeights.medium,
      fontSize: fontSizes.sm,
      lineHeight: lineHeights.normal,
      backgroundColor: themeColors.fontColor,
      color: themeColors.card.background,
      borderRadius: BORDER_RADIUS_SMALL_ADJUST,
      padding: '4px 10px',
      width: 'fit-content',
      maxWidth: '100%',
      overflowWrap: 'break-word' as const,
      wordBreak: 'break-word' as const,
      whiteSpace: 'normal' as const,
    },
    operationBadgeEmpty: {
      backgroundColor: 'transparent',
      color: themeColors.fontColor,
      padding: '4px 0',
    },
    buttonRow: {
      display: 'flex',
      alignItems: 'center',
      gap: CHECKBOX_LABEL_GAP_PLUS,
    },
    yesButton: {
      minHeight: BUTTON_MIN_HEIGHT,
      padding: BUTTON_PADDING,
      // GluuButton writes its colors to an inline `style` attribute.
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        backgroundColor: `${customColors.mobileNavActive} !important`,
        borderColor: `${customColors.mobileNavActive} !important`,
        borderRadius: `${BORDER_RADIUS.SMALL}px !important`,
        fontSize: `${fontSizes.base} !important`,
        fontWeight: `${fontWeights.bold} !important`,
        letterSpacing: `${letterSpacing.button} !important`,
      },
    },
    noButton: {
      minHeight: BUTTON_MIN_HEIGHT,
      padding: BUTTON_PADDING,
    },
  }
})
