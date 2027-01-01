import { makeStyles } from 'tss-react/mui'
import type { ThemeConfig } from '@/context/theme/config'
import {
  BORDER_RADIUS,
  ICON_SIZE,
  INPUT,
  MOBILE_MEDIA_QUERY,
  NON_MOBILE_MIN_MEDIA_QUERY,
  SPACING,
  TOOLBAR,
  createMobilePageTitleStyle,
} from '@/constants'
import { getCardBorderStyle } from '@/styles/cardBorderStyles'
import { fontFamily, fontSizes, fontWeights, lineHeights } from '@/styles/fonts'
import { SEARCH_CARD_PADDING_HORIZONTAL, createSearchCardStyle } from '@/styles/searchCardStyle'

const EMPTY_CELL_PADDING = 16
const SHARE_BAR_WIDTH = 260
const SHARE_BAR_HEIGHT = 10
const TOOLBAR_GAP = 10
const DATE_ROW_WIDTH = 680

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
  const cardBg = themeColors.settings.cardBackground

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
      '& td[colspan] > span': {
        display: 'block',
        position: 'sticky',
        left: EMPTY_CELL_PADDING,
        width: `calc(100cqi - ${EMPTY_CELL_PADDING * 2}px)`,
      },
      '& td td[colspan] > span': {
        width: 'auto',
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
      color: themeColors.requiredColor,
    },
    auditTable: {
      '& > tbody > tr > td:not([colspan])': {
        verticalAlign: 'top',
        lineHeight: '28px',
      },
      '& > thead > tr > th:nth-of-type(1), & > tbody > tr > td:not([colspan]):nth-of-type(1)': {
        padding: `12px ${SPACING.CARD_CONTENT_GAP}px`,
      },
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        '& > thead > tr > th:is(:nth-of-type(2), :nth-of-type(3)), & > tbody > tr > td:not([colspan]):is(:nth-of-type(2), :nth-of-type(3))':
          {
            paddingInline: SPACING.CARD_CONTENT_GAP / 2,
          },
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
    oneLine: {
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
    },
    searchField: {
      'flex': `1 1 ${TOOLBAR.SEARCH_MIN_WIDTH}px`,
      'minWidth': 0,
      '& input': {
        textOverflow: 'ellipsis',
      },
    },
    searchFieldNarrow: {
      flexBasis: TOOLBAR.CONTROL_WIDTH,
    },
    datesAndActions: {
      display: 'contents',
    },
    dateRow: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: TOOLBAR_GAP,
      flex: '1 1 100%',
      minWidth: 0,
      [`@media ${NON_MOBILE_MIN_MEDIA_QUERY}`]: {
        'display': 'grid',
        'gridTemplateColumns': `minmax(0, calc((200% - ${TOOLBAR_GAP}px) / 3)) minmax(min-content, 1fr)`,
        'alignItems': 'flex-end',
        'flex': `3 1 ${DATE_ROW_WIDTH}px`,
        '& > :first-of-type': {
          maxWidth: 'none',
        },
        '& > :first-of-type > *': {
          gap: TOOLBAR_GAP,
        },
      },
    },
    threeButtons: {
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        'gridAutoFlow': 'row',
        'gridTemplateColumns': 'repeat(2, minmax(0, 1fr))',
        '& > :last-child': {
          gridColumn: '1 / -1',
        },
      },
    },
    filterFields: {
      display: 'grid',
      gap: SPACING.CARD_CONTENT_GAP * 2,
      marginBottom: SPACING.CARD_CONTENT_GAP * 2,
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        marginBottom: 0,
      },
    },
    filterRow: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))',
      gap: SPACING.CARD_CONTENT_GAP * 2,
    },
    filterField: {
      minWidth: 0,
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
      color: themeColors.fontColor,
      fontSize: fontSizes.base,
      margin: `0 0 ${SPACING.CARD_CONTENT_GAP}px`,
    },
    badgeGroup: {
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: SPACING.CARD_CONTENT_GAP / 2,
    },
    fixedActions: {
      [`@media ${NON_MOBILE_MIN_MEDIA_QUERY}`]: {
        flex: '0 0 auto',
      },
    },
    componentCounts: {
      display: 'flex',
      justifyContent: 'center',
      gap: SPACING.CARD_CONTENT_GAP,
    },
    componentName: {
      textTransform: 'capitalize',
    },
    expandedArea: {
      margin: -SPACING.CARD_PADDING,
      padding: SPACING.CARD_PADDING,
      backgroundColor: themeColors.background,
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        padding: SPACING.CARD_CONTENT_GAP,
      },
    },
    expandedContent: {
      ...getCardBorderStyle({ isDark, borderRadius: BORDER_RADIUS.DEFAULT }),
      position: 'sticky',
      left: SPACING.CARD_PADDING,
      width: `calc(100cqi - ${SPACING.CARD_PADDING * 2}px)`,
      padding: SPACING.CARD_PADDING,
      boxSizing: 'border-box',
      borderRadius: BORDER_RADIUS.DEFAULT,
      backgroundColor: cardBg,
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        left: SPACING.CARD_CONTENT_GAP,
        width: '100cqi',
        padding: SPACING.CARD_CONTENT_GAP * 2,
      },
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
    detailCard: {
      ...createSearchCardStyle({ cardBg, isDark }),
      padding: SPACING.CARD_PADDING,
    },
    detailHeader: {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.CARD_CONTENT_GAP * 2,
      marginBottom: SPACING.SECTION_GAP,
      overflowWrap: 'anywhere',
    },
    dateTime: {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'center',
      columnGap: SPACING.CARD_CONTENT_GAP,
    },
    compactTable: {
      '& > thead > tr > th, & > tbody > tr > td:not([colspan])': {
        paddingInline: SPACING.CARD_CONTENT_GAP,
      },
    },
    linkStatus: {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: `${SPACING.CARD_CONTENT_GAP / 2}px ${SPACING.CARD_CONTENT_GAP}px`,
    },
    links: {
      marginTop: SPACING.SECTION_GAP,
    },
    recordFields: {
      marginBottom: SPACING.SECTION_GAP,
    },
    sectionFields: {
      'marginBottom': SPACING.SECTION_GAP,
      '& > div': {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
      },
    },
    hash: {
      fontSize: fontSizes.sm,
      overflowWrap: 'anywhere',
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
      padding: SPACING.CARD_CONTENT_GAP * 2,
      borderRadius: BORDER_RADIUS.SMALL,
      border: `1px solid ${themeColors.borderColor}`,
      backgroundColor: themeColors.inputBackground,
      color: themeColors.fontColor,
      fontFamily: 'monospace',
      fontSize: fontSizes.sm,
      lineHeight: lineHeights.tight,
      whiteSpace: 'pre-wrap',
      overflowWrap: 'anywhere',
    },
    filterIcon: {
      left: 'auto',
      right: INPUT.ICON_INSET,
    },
    filterInput: {
      paddingLeft: INPUT.PADDING_HORIZONTAL,
      paddingRight: INPUT.PADDING_WITH_ICON,
    },
    halfCell: {
      display: 'inline-block',
      width: '33cqi',
    },
    thirdCell: {
      display: 'inline-block',
      [`@media ${NON_MOBILE_MIN_MEDIA_QUERY}`]: {
        width: '22cqi',
      },
    },
    totalCell: {
      fontWeight: fontWeights.bold,
    },
    share: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      whiteSpace: 'nowrap',
      gap: SPACING.CARD_CONTENT_GAP,
    },
    shareTrack: {
      flexShrink: 1,
      width: SHARE_BAR_WIDTH,
      height: SHARE_BAR_HEIGHT,
      borderRadius: SHARE_BAR_HEIGHT,
      overflow: 'hidden',
      backgroundColor: themeColors.chart.donutEmptyColor,
    },
    shareFill: {
      height: '100%',
      borderRadius: 'inherit',
      backgroundColor: themeColors.badges.statusInactive,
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
