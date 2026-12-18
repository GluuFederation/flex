import { memo, useId } from 'react'
import GluuTooltip from 'Routes/Apps/Gluu/GluuTooltip'
import { HelpOutline } from '@/components/icons'
import { useStyles } from './GluuSummaryCard.style'
import type { GluuSummaryTitleProps } from './types'

const splitLastWord = (text: string): [string, string] => {
  const index = text.lastIndexOf(' ')
  return index < 0 ? ['', text] : [text.slice(0, index + 1), text.slice(index + 1)]
}

export const GluuSummaryTitle = memo<GluuSummaryTitleProps>(({ text, tooltip }) => {
  const tooltipId = useId()
  const { classes } = useStyles()

  if (!tooltip) return <>{text}</>

  const [head, lastWord] = splitLastWord(text)

  return (
    <>
      {head}
      <span className={classes.keepTogether}>
        {lastWord}
        <span
          className={classes.helpAnchor}
          role="img"
          aria-label={tooltip}
          tabIndex={0}
          data-tooltip-id={tooltipId}
        >
          <HelpOutline className={classes.helpIcon} aria-hidden />
        </span>
      </span>
      <GluuTooltip
        tooltipOnly
        doc_entry={tooltipId}
        place="top"
        content={<span className={classes.helpText}>{tooltip}</span>}
      />
    </>
  )
})

GluuSummaryTitle.displayName = 'GluuSummaryTitle'
