import { makeStyles } from 'tss-react/mui'
import { createMobilePageTitleStyle } from '@/constants'
import type { ThemeConfig } from '@/context/theme/config'
import {
  BORDER_RADIUS,
  SPACING,
  CEDARLING_CONFIG_SPACING,
  MAPPING_SPACING,
  ICON_SIZE,
  MOBILE_MEDIA_QUERY,
} from '@/constants'
import { getCardBorderStyle } from '@/styles/cardBorderStyles'
import { createSearchCardStyle } from '@/styles/searchCardStyle'
import { fontFamily } from '@/styles/fonts'

const useStyles = makeStyles<{ isDark: boolean; themeColors: ThemeConfig }>()((
  _,
  { isDark, themeColors },
) => {
  const cardBorderStyle = getCardBorderStyle({
    isDark,
    borderRadius: BORDER_RADIUS.DEFAULT,
  })
  const cardBg = themeColors.settings?.cardBackground ?? themeColors.card?.background

  return {
    page: {
      fontFamily,
    },
    mobilePageTitle: createMobilePageTitleStyle(themeColors.fontColor),
    searchCard: createSearchCardStyle({ cardBg, isDark }),
    searchCardContent: {
      position: 'relative',
      zIndex: 2,
      isolation: 'isolate',
      pointerEvents: 'auto',
    },
    tableCard: {
      'width': '100%',
      'maxWidth': '100%',
      'minWidth': 0,
      'backgroundColor': cardBg,
      ...cardBorderStyle,
      'borderRadius': BORDER_RADIUS.DEFAULT,
      'padding': `${SPACING.CARD_PADDING}px`,
      'position': 'relative',
      'overflow': 'visible',
      'boxSizing': 'border-box',
      '& table': {
        minWidth: 0,
      },
      '& table td': {
        verticalAlign: 'top',
        minWidth: 0,
        lineHeight: '28px',
      },
      '& table th': {
        verticalAlign: 'middle',
        lineHeight: '28px',
      },
      // Audit-only: keep compact spacing for first columns, widths come from parent column props.
      '& [data-audit-table] table th:nth-of-type(1), & [data-audit-table] table td:not([data-divider-cell]):nth-of-type(1)':
        {
          padding: `12px ${SPACING.CARD_CONTENT_GAP}px`,
        },
      '& [data-audit-table] table th:nth-of-type(2), & [data-audit-table] table td:not([data-divider-cell]):nth-of-type(2)':
        {
          padding: `${CEDARLING_CONFIG_SPACING.INPUT_PADDING_VERTICAL}px ${MAPPING_SPACING.CARD_MARGIN_BOTTOM}px`,
        },
      '& [data-audit-table] table th:nth-of-type(1), & [data-audit-table] table td:not([data-divider-cell]):nth-of-type(1), & [data-audit-table] table th:nth-of-type(2), & [data-audit-table] table td:not([data-divider-cell]):nth-of-type(2)':
        {
          whiteSpace: 'nowrap',
        },
      '& [data-audit-table] table th:nth-of-type(3), & [data-audit-table] table td:not([data-divider-cell]):nth-of-type(3)':
        {
          padding: `${CEDARLING_CONFIG_SPACING.INPUT_PADDING_VERTICAL}px ${SPACING.SECTION_GAP}px`,
          [`@media ${MOBILE_MEDIA_QUERY}`]: {
            paddingInline: SPACING.CARD_CONTENT_GAP,
          },
        },
    },
    logEntryCell: {
      display: 'flex',
      alignItems: 'flex-start',
      gap: `${SPACING.SECTION_GAP}px`,
      flexWrap: 'nowrap',
      minWidth: 0,
      lineHeight: '28px',
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        flexWrap: 'wrap',
        gap: `0 ${SPACING.CARD_CONTENT_GAP}px`,
      },
    },
    logEntryContent: {
      minWidth: 0,
      flex: 1,
      wordBreak: 'break-word',
      overflowWrap: 'break-word',
      whiteSpace: 'pre-wrap',
      [`@media ${MOBILE_MEDIA_QUERY}`]: {
        flexBasis: '100%',
      },
    },
    logEntryContentCollapsed: {
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
    },
    dateBadge: {
      flexShrink: 0,
      display: 'inline-flex',
      alignItems: 'center',
      gap: '6px',
      lineHeight: 1,
      verticalAlign: 'middle',
    },
    searchActionIcon: {
      fontSize: ICON_SIZE.MD,
    },
    accessTimeIcon: {
      fontSize: 16,
      flexShrink: 0,
    },
  }
})

export { useStyles }
