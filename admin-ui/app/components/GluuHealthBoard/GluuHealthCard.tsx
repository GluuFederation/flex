import React, { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import customColors from '@/customColors'
import { GluuBadge } from '@/components/GluuBadge'
import { STATUS_LABEL_KEYS, STATUS_MESSAGE_KEYS } from '@/constants'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { DEFAULT_THEME, THEME_DARK } from '@/context/theme/constants'
import { REGEX_TRAILING_PERIOD } from '@/utils/regex'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { useStyles } from './GluuHealthCard.style'
import type { GluuHealthCardProps } from './types'

const GluuHealthCard = memo(({ id, name, status, message, children }: GluuHealthCardProps) => {
  const { t } = useTranslation()
  const { state } = useTheme()
  const currentTheme = state?.theme ?? DEFAULT_THEME
  const isDark = currentTheme === THEME_DARK
  const { badges } = useMemo(() => getThemeColor(currentTheme), [currentTheme])
  const { classes } = useStyles({ isDark })

  const badgeColors = useMemo(() => {
    const colorsByStatus = {
      up: isDark
        ? { bg: badges.filledBadgeBg, text: badges.filledBadgeText }
        : { bg: badges.statusActiveBg, text: badges.statusActive },
      degraded: isDark
        ? { bg: customColors.orange, text: customColors.primaryDark }
        : { bg: customColors.statusDegradedBg, text: customColors.statusDegraded },
      down: isDark
        ? { bg: customColors.statusInactive, text: customColors.white }
        : { bg: customColors.statusInactiveBg, text: customColors.statusInactive },
      unknown: isDark
        ? { bg: customColors.textMutedDark, text: customColors.white }
        : { bg: customColors.disabledBadgeLightBg, text: customColors.disabledBadgeLightText },
    }
    return colorsByStatus[status]
  }, [status, isDark, badges])

  return (
    <div className={classes.card} data-testid={`service-card-${id}`}>
      <div className={classes.content}>
        <div className={classes.textContainer}>
          <GluuText variant="div" className={classes.name}>
            {name}
          </GluuText>
          <GluuText variant="div" className={classes.message}>
            {(message || t(STATUS_MESSAGE_KEYS[status])).replace(REGEX_TRAILING_PERIOD, '')}
          </GluuText>
          {children}
        </div>
        <div className={classes.statusBadge}>
          <GluuBadge
            size="md"
            className={classes.badge}
            backgroundColor={badgeColors.bg}
            textColor={badgeColors.text}
            borderColor={badgeColors.bg}
          >
            {t(STATUS_LABEL_KEYS[status])}
          </GluuBadge>
        </div>
      </div>
    </div>
  )
})

GluuHealthCard.displayName = 'GluuHealthCard'

export default GluuHealthCard
