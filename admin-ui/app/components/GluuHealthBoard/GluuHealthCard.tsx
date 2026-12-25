import React, { memo, useMemo } from 'react'
import customColors from '@/customColors'
import { GluuBadge } from '@/components/GluuBadge'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { DEFAULT_THEME, THEME_DARK } from '@/context/theme/constants'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { useStyles } from './GluuHealthCard.style'
import type { GluuHealthCardProps } from './types'

const GluuHealthCard = memo(
  ({ id, name, message, status, healthy, children }: GluuHealthCardProps) => {
    const { state } = useTheme()
    const currentTheme = state?.theme ?? DEFAULT_THEME
    const isDark = currentTheme === THEME_DARK
    const { badges } = useMemo(() => getThemeColor(currentTheme), [currentTheme])
    const { classes } = useStyles({ isDark })

    const badgeColors = useMemo(() => {
      if (healthy) {
        return {
          bg: isDark ? badges.filledBadgeBg : badges.statusActiveBg,
          text: isDark ? badges.filledBadgeText : badges.statusActive,
        }
      }
      return {
        bg: isDark ? customColors.statusInactive : customColors.statusInactiveBg,
        text: isDark ? customColors.white : customColors.statusInactive,
      }
    }, [healthy, isDark, badges])

    return (
      <div className={classes.card} data-testid={`service-card-${id}`}>
        <div className={classes.content}>
          <div className={classes.textContainer}>
            <GluuText variant="div" className={classes.name}>
              {name}
            </GluuText>
            <GluuText variant="div" className={classes.message}>
              {message}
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
              {status}
            </GluuBadge>
          </div>
        </div>
      </div>
    )
  },
)

GluuHealthCard.displayName = 'GluuHealthCard'

export default GluuHealthCard
