import { memo, useId } from 'react'
import Paper from '@mui/material/Paper'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import GluuTooltip from 'Routes/Apps/Gluu/GluuTooltip'
import { HelpOutline } from '@/components/icons'
import { useStyles } from './GluuSummaryCard.style'
import type { GluuSummaryCardProps } from './types'

const splitLastWord = (text: string): [string, string] => {
  const index = Math.max(text.lastIndexOf(' '), text.lastIndexOf('/'))
  return index < 0 ? ['', text] : [text.slice(0, index + 1), text.slice(index + 1)]
}

export const GluuSummaryCard = memo<GluuSummaryCardProps>(
  ({ text, value, valueColor, tooltip, classes, children }) => {
    const tooltipId = useId()
    const { classes: helpClasses } = useStyles()
    const [head, lastWord] = splitLastWord(text)

    return (
      <Paper className={classes.summary} elevation={0}>
        <GluuText variant="div" className={classes.summaryText}>
          {tooltip ? (
            <>
              {head}
              {head.endsWith('/') && <wbr />}
              <span className={helpClasses.keepTogether}>
                {lastWord}
                <span
                  className={helpClasses.helpAnchor}
                  role="img"
                  aria-label={tooltip}
                  tabIndex={0}
                  data-tooltip-id={tooltipId}
                >
                  <HelpOutline className={helpClasses.helpIcon} aria-hidden />
                </span>
              </span>
              <GluuTooltip
                tooltipOnly
                doc_entry={tooltipId}
                place="top"
                content={<span className={helpClasses.helpText}>{tooltip}</span>}
              />
            </>
          ) : (
            text
          )}
        </GluuText>
        <GluuText
          variant="div"
          className={classes.summaryValue}
          style={valueColor ? { color: valueColor } : undefined}
        >
          {value !== null ? value : '—'}
        </GluuText>
        {children}
      </Paper>
    )
  },
)

GluuSummaryCard.displayName = 'GluuSummaryCard'
