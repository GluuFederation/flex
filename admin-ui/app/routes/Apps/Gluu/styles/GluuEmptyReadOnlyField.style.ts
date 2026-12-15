import { makeStyles } from 'tss-react/mui'
import type { ThemeConfig } from '@/context/theme/config'
import { createReadOnlyPillBoxStyles } from '@/styles/formStyles'

export const useStyles = makeStyles<{ themeColors: ThemeConfig }>()((_theme, { themeColors }) => ({
  field: { marginBottom: '0 !important' },
  emptyReadOnlyBox: createReadOnlyPillBoxStyles({
    inputBg: themeColors.settings?.formInputBackground ?? themeColors.inputBackground,
    inputBorderColor: themeColors.settings?.inputBorder ?? themeColors.borderColor,
  }),
}))
