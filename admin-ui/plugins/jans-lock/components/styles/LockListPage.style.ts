import { makeStyles } from 'tss-react/mui'
import customColors from '@/customColors'
import type { ThemeConfig } from '@/context/theme/config'
import {
  BORDER_RADIUS,
  ICON_SIZE,
  INPUT,
  MOBILE_MEDIA_QUERY,
  SPACING,
  TOOLBAR,
  createMobilePageTitleStyle,
} from '@/constants'
import { getCardBorderStyle } from '@/styles/cardBorderStyles'
import { fontFamily, fontSizes, fontWeights, lineHeights } from '@/styles/fonts'
import { SEARCH_CARD_PADDING_HORIZONTAL, createSearchCardStyle } from '@/styles/searchCardStyle'

const ONE_ROW_BOARD_HEIGHT = 340.5
const MOBILE_ONE_CARD_BOARD_HEIGHT = 279

type LockListPageStylesParams = {
  isDark: boolean
  themeColors: ThemeConfig
}

export const useDateBadgeStyles = makeStyles()({
  dateBadge: {
    flexShrink: 0,
    gap: 6,
    verticalAlign: 'middle',
  },
  dateIcon: {
    fontSize: ICON_SIZE.SM - 2,
  },
})

export const useStyles = makeStyles<LockListPageStylesParams>()((_, { isDark, themeColors }) => {
  const cardBg = themeColors.settings?.cardBackground ?? themeColors.card.background

  return {
    page: {
      fontFamily,
      paddingTop: SPACING.PAGE,
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        paddingBottom: SPACING.CONTENT_PADDING,
        boxSizing: 'border-box',
      },
    },
    mobilePageTitle: createMobilePageTitleStyle(themeColors.fontColor),
    searchCard: { ...createSearchCardStyle({ cardBg, isDark }), zIndex: 3 },
    tableCard: {
      'width': '100%',
      'minWidth': 0,
      'backgroundColor': cardBg,
      ...getCardBorderStyle({ isDark, borderRadius: BORDER_RADIUS.DEFAULT }),
      'borderRadius': BORDER_RADIUS.DEFAULT,
      'padding': SPACING.CARD_PADDING,
      'position': 'relative',
      'boxSizing': 'border-box',
      'containerType': 'inline-size',
      '& table td, & table th': {
        verticalAlign: 'middle',
        lineHeight: lineHeights.relaxed,
      },
    },
    tableTitle: {
      fontSize: fontSizes.xl,
      fontWeight: fontWeights.bold,
      color: themeColors.fontColor,
      margin: 0,
    },
    tableDescription: {
      color: themeColors.textMuted,
      fontSize: fontSizes.base,
      margin: `${SPACING.CARD_CONTENT_GAP}px 0 ${SPACING.CARD_BUTTON_GAP}px`,
    },
    breakableCell: {
      color: themeColors.fontColor,
      overflowWrap: 'anywhere',
    },
    searchBy: {
      flex: '0 0 auto',
      minWidth: TOOLBAR.CONTROL_WIDTH,
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        width: '100%',
      },
    },
    requiredMark: {
      color: customColors.accentRed,
    },
    auditTable: {
      '& > tbody > tr > td:not([colspan])': {
        verticalAlign: 'top',
        lineHeight: '28px',
      },
      '& > thead > tr > th:nth-of-type(1), & > tbody > tr > td:not([colspan]):nth-of-type(1)': {
        padding: `12px ${SPACING.CARD_CONTENT_GAP}px`,
      },
      '& > thead > tr > th:nth-of-type(4), & > tbody > tr > td:not([colspan]):nth-of-type(4)': {
        paddingInline: SPACING.SECTION_GAP,
        [`@media ${MOBILE_MEDIA_QUERY}`]: {
          paddingInline: SPACING.CARD_CONTENT_GAP,
        },
      },
    },
    logEntry: {
      display: 'flex',
      alignItems: 'flex-start',
      gap: SPACING.SECTION_GAP,
      minWidth: 0,
      color: themeColors.fontColor,
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        flexWrap: 'wrap',
        gap: `0 ${SPACING.CARD_CONTENT_GAP}px`,
      },
    },
    logText: {
      flex: 1,
      minWidth: 0,
      overflowWrap: 'anywhere',
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        flexBasis: '100%',
      },
    },
    logTextCollapsed: {
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
    },
    searchField: {
      flex: '1 1 160px',
      minWidth: 0,
    },
    filterDates: {
      marginBottom: SPACING.CARD_CONTENT_GAP * 2,
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        marginBottom: 0,
      },
    },
    filterPopover: {
      'top': `calc(100% - ${SPACING.PAGE}px) !important`,
      'left': 'auto !important',
      'right': SEARCH_CARD_PADDING_HORIZONTAL,
      'transform': 'none !important',
      '@media (max-width: 1200px)': {
        left: `${SEARCH_CARD_PADDING_HORIZONTAL}px !important`,
        right: 'auto',
      },
    },
    searchInput: {
      paddingLeft: INPUT.PADDING_HORIZONTAL,
      paddingRight: INPUT.PADDING_HORIZONTAL,
    },
    limitNotice: {
      color: themeColors.warningColor,
      fontSize: fontSizes.base,
      margin: `0 0 ${SPACING.CARD_CONTENT_GAP}px`,
    },
    badgeGroup: {
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: SPACING.CARD_CONTENT_GAP / 2,
    },
    healthBoard: {
      minHeight: ONE_ROW_BOARD_HEIGHT,
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        minHeight: MOBILE_ONE_CARD_BOARD_HEIGHT,
      },
    },
    nodeReport: {
      display: 'flex',
      flexWrap: 'wrap',
      columnGap: SPACING.CARD_CONTENT_GAP * 2,
      fontFamily,
      fontSize: fontSizes.base,
      color: themeColors.fontColor,
      overflowWrap: 'anywhere',
    },
    nodeComponents: {
      display: 'flex',
      marginTop: SPACING.CARD_CONTENT_GAP / 2,
      flexWrap: 'wrap',
      gap: SPACING.CARD_CONTENT_GAP / 2,
    },
    expandedContent: {
      position: 'sticky',
      left: SPACING.CARD_PADDING,
      width: `calc(100cqi - ${SPACING.CARD_PADDING * 2}px)`,
    },
    dialogTabs: {
      '& .MuiTabs-list': {
        justifyContent: 'safe center',
      },
      '& .MuiTab-root + .MuiTab-root::before': {
        content: '""',
        position: 'absolute',
        left: 0,
        top: '30%',
        bottom: '30%',
        width: 2,
        borderRadius: BORDER_RADIUS.THIN,
        backgroundColor: themeColors.borderColor,
      },
    },
    count: {
      color: themeColors.badges.filledBadgeBg,
      fontSize: fontSizes.base,
      fontWeight: fontWeights.regular,
      textDecoration: 'underline',
    },
    countLink: {
      cursor: 'pointer',
    },
    dialogSubtitle: {
      color: themeColors.textMuted,
      fontSize: fontSizes.base,
      margin: `0 0 ${SPACING.CARD_CONTENT_GAP}px`,
    },
    emptyPanel: {
      color: themeColors.textMuted,
      fontSize: fontSizes.base,
      textAlign: 'center',
      margin: `${SPACING.CARD_CONTENT_GAP}px 0`,
    },
    panel: {
      width: '100%',
      boxSizing: 'border-box',
      textAlign: 'left',
    },
    panelTitle: {
      fontSize: fontSizes.lg,
      fontWeight: fontWeights.bold,
      color: themeColors.fontColor,
      margin: `0 0 ${SPACING.CARD_CONTENT_GAP}px`,
    },
    panelToolbar: {
      marginBottom: SPACING.CARD_CONTENT_GAP,
    },
    resultsTitle: {
      marginBottom: SPACING.CARD_CONTENT_GAP,
    },
    link: {
      'color': themeColors.badges.filledBadgeBg,
      'textDecoration': 'underline',
      'overflowWrap': 'anywhere',
      '&:hover': {
        color: themeColors.badges.filledBadgeBg,
        textDecoration: 'underline',
      },
    },
    breadcrumb: {
      color: themeColors.fontColor,
      fontSize: fontSizes.base,
      margin: `0 0 ${SPACING.CARD_BUTTON_GAP}px`,
      overflowWrap: 'anywhere',
    },
    detailCard: {
      ...createSearchCardStyle({ cardBg, isDark }),
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'flex-start',
      gap: SPACING.CARD_CONTENT_GAP,
    },
    detailFields: {
      flex: '1 1 320px',
      minWidth: 0,
    },
    linkStatus: {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: SPACING.CARD_CONTENT_GAP / 2,
    },
    findingsTitle: {
      marginTop: SPACING.SECTION_GAP,
    },
    recordSections: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))',
      gap: SPACING.SECTION_GAP,
    },
    copyButtons: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: SPACING.CARD_CONTENT_GAP,
      margin: `${SPACING.SECTION_GAP}px 0 ${SPACING.CARD_BUTTON_GAP}px`,
    },
    assertion: {
      margin: 0,
      maxHeight: 400,
      overflow: 'auto',
      padding: SPACING.CARD_CONTENT_GAP,
      borderRadius: BORDER_RADIUS.SMALL,
      border: `1px solid ${themeColors.borderColor}`,
      backgroundColor: themeColors.inputBackground,
      color: themeColors.fontColor,
      fontFamily: 'monospace',
      fontSize: fontSizes.sm,
      whiteSpace: 'pre-wrap',
      overflowWrap: 'anywhere',
    },
    contextList: {
      margin: 0,
      padding: 0,
      listStyle: 'none',
      overflowWrap: 'anywhere',
    },
    actionIcon: {
      fontSize: ICON_SIZE.SM,
    },
    addIcon: {
      fontSize: ICON_SIZE.MD,
    },
  }
})
