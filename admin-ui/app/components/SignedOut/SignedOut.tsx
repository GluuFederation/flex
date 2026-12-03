import { useId, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/context/theme/themeContext'
import { THEME_DARK } from '@/context/theme/constants'
import getThemeColor from '@/context/theme/config'
import { GluuButton } from '@/components/GluuButton'
import { LogoThemed } from 'Routes/components/LogoThemed/LogoThemed'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { useStyles } from './SignedOut.style'

type SignedOutProps = {
  onSignIn: () => void
}

const SignedOut = ({ onSignIn }: SignedOutProps) => {
  const { t } = useTranslation()
  const { state } = useTheme()
  const themeColors = useMemo(() => getThemeColor(state.theme), [state.theme])
  const { classes } = useStyles({ isDark: state.theme === THEME_DARK, themeColors })
  const titleId = useId()

  return (
    <main className={classes.page} aria-labelledby={titleId}>
      <LogoThemed width={140} height="auto" />
      <section className={classes.card}>
        <GluuText variant="h1" id={titleId} disableThemeColor className={classes.title}>
          {t('sessionEndedMessage')}
        </GluuText>
        <GluuText variant="p" disableThemeColor className={classes.description}>
          {t('sessionEndedDescription')}
        </GluuText>
        <GluuButton
          size="lg"
          onClick={onSignIn}
          useOpacityOnHover
          backgroundColor={themeColors.formFooter.back.backgroundColor}
          textColor={themeColors.formFooter.back.textColor}
          borderColor={themeColors.formFooter.back.borderColor}
        >
          {t('signInAgain')}
        </GluuButton>
      </section>
    </main>
  )
}

export default SignedOut
