import { makeStyles } from 'tss-react/mui'
import { MODAL, SPACING } from '@/constants'

const DIALOG_WIDTH = 640

export const useStyles = makeStyles()({
  modalContainer: {
    '&&': {
      width: `min(${DIALOG_WIDTH}px, ${MODAL.MAX_VW})`,
      maxWidth: DIALOG_WIDTH,
    },
  },
  form: {
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    gap: SPACING.CARD_CONTENT_GAP,
  },
})
