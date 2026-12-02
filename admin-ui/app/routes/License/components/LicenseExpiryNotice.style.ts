import { makeStyles } from 'tss-react/mui'
import { SPACING } from '@/constants'

export const useStyles = makeStyles()(() => ({
  notice: {
    marginBottom: SPACING.PAGE,
    alignItems: 'center',
  },
}))
