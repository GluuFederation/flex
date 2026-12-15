import { makeStyles } from 'tss-react/mui'
import type { ThemeConfig } from '@/context/theme/config'
import { createReadOnlyEmptyTextStyles } from '@/styles/formStyles'

export const useStyles = makeStyles<{ themeColors: ThemeConfig }>()((_theme, { themeColors }) => ({
  text: createReadOnlyEmptyTextStyles(themeColors.fontColor),
}))
