import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import getThemeColor from '@/context/theme/config'
import { DEFAULT_THEME } from '@/context/theme/constants'
import { useTheme } from '@/context/theme/themeContext'
import { useStyles } from './styles/GluuNoDataText.style'

const GluuNoDataText = () => {
  const { t } = useTranslation()
  const { state } = useTheme()
  const selectedTheme = state?.theme ?? DEFAULT_THEME
  const themeColors = useMemo(() => getThemeColor(selectedTheme), [selectedTheme])
  const { classes } = useStyles({ themeColors })

  return (
    <GluuText variant="span" className={classes.text} disableThemeColor>
      {t('messages.no_data_available')}
    </GluuText>
  )
}

export default GluuNoDataText
