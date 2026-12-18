import { memo } from 'react'
import Paper from '@mui/material/Paper'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { GluuSummaryTitle } from './GluuSummaryTitle'
import type { GluuSummaryCardProps } from './types'

export const GluuSummaryCard = memo<GluuSummaryCardProps>(
  ({ text, value, valueColor, tooltip, classes }) => (
    <Paper className={classes.summary} elevation={0}>
      <GluuText variant="div" className={classes.summaryText}>
        <GluuSummaryTitle text={text} tooltip={tooltip} />
      </GluuText>
      <GluuText
        variant="div"
        className={classes.summaryValue}
        style={valueColor ? { color: valueColor } : undefined}
      >
        {value !== null ? value : '—'}
      </GluuText>
    </Paper>
  ),
)

GluuSummaryCard.displayName = 'GluuSummaryCard'
