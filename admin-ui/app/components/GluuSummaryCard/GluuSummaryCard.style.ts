import { makeStyles } from 'tss-react/mui'

const HELP_TEXT_MAX_WIDTH = 320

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
    maxWidth: HELP_TEXT_MAX_WIDTH,
  },
}))
