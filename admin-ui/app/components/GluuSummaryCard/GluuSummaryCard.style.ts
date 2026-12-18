import { makeStyles } from 'tss-react/mui'
import { TOOLTIP } from '@/constants'

export const useStyles = makeStyles()(() => ({
  keepTogether: {
    whiteSpace: 'nowrap',
  },
  helpAnchor: {
    display: 'inline-flex',
    verticalAlign: 'middle',
    marginLeft: '0.3em',
    cursor: 'help',
  },
  helpIcon: {
    width: '0.85em',
    height: '0.85em',
  },
  helpText: {
    display: 'block',
    maxWidth: TOOLTIP.HINT_MAX_WIDTH,
  },
}))
