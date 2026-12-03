import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import GluuText from './GluuText'
import { GluuButton } from '@/components/GluuButton'
import { ErrorOutlineOutlined, RefreshIcon } from '@/components/icons'
import { useTheme } from 'Context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK } from '@/context/theme/constants'
import { useStyles } from './styles/GluuLoadError.style'

type GluuLoadErrorProps = {
  message: string
  onRetry: () => void
}

const GluuLoadError = ({ message, onRetry }: GluuLoadErrorProps) => {
  const { t } = useTranslation()
  const { state: themeState } = useTheme()
  const themeColors = useMemo(() => getThemeColor(themeState.theme), [themeState.theme])
  const { classes } = useStyles({
    isDark: themeState.theme === THEME_DARK,
    cardBg: themeColors.card.background,
    textColor: themeColors.fontColor,
  })

  return (
    <div role="alert" className={classes.container}>
      <div className={classes.card}>
        <span className={classes.icon} aria-hidden="true">
          <ErrorOutlineOutlined />
        </span>
        <div className={classes.text}>
          <GluuText variant="p" disableThemeColor className={classes.title}>
            {t('messages.load_failed_title')}
          </GluuText>
          <GluuText variant="p" disableThemeColor className={classes.message}>
            {message}
          </GluuText>
        </div>
        <GluuButton
          onClick={onRetry}
          useOpacityOnHover
          className={classes.retryButton}
          backgroundColor={themeColors.formFooter.back.backgroundColor}
          textColor={themeColors.formFooter.back.textColor}
          borderColor={themeColors.formFooter.back.borderColor}
          padding="8px 22px"
          minHeight={44}
        >
          <RefreshIcon className={classes.retryIcon} />
          {t('actions.try_again')}
        </GluuButton>
      </div>
    </div>
  )
}

export default GluuLoadError
