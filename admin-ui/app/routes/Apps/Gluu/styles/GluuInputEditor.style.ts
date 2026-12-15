import { makeStyles } from 'tss-react/mui'
import customColors from '@/customColors'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK, THEME_LIGHT } from '@/context/theme/constants'
import { createEmptyReadOnlyTextStyles } from '@/styles/disabledFieldStyles'

type GluuInputEditorStyleParams = {
  isDark?: boolean
}

export const useStyles = makeStyles<GluuInputEditorStyleParams>()((_, { isDark }) => ({
  colWrapper: {
    position: 'relative',
  },
  readOnlyEditor: {
    '& .ace_editor .ace_placeholder': createEmptyReadOnlyTextStyles(
      getThemeColor(isDark ? THEME_DARK : THEME_LIGHT).fontColor,
    ),
    '[aria-busy="true"] & .ace_editor .ace_placeholder': {
      visibility: 'hidden',
    },
  },
  error: {
    color: customColors.accentRed,
    margin: '1px 2px',
  },
  editorPlaceholder: {
    height: '300px',
    width: '100%',
  },
}))
