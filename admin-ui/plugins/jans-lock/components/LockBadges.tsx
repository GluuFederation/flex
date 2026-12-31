import React, { memo } from 'react'
import customColors from '@/customColors'
import { GluuBadge } from '@/components/GluuBadge'
import { AccessTimeIcon } from '@/components/icons'
import { BORDER_RADIUS } from '@/constants'
import getThemeColor, { type ThemeConfig } from '@/context/theme/config'
import { useTheme } from '@/context/theme/themeContext'
import { getSeverityTone, getStatusTone } from '../helper'
import type { LockBadgeProps, LockTone } from '../types'
import { useDateBadgeStyles } from './styles/LockListPage.style'

const getToneColors = (
  tone: LockTone,
  { badges, warningColor, formFooter, settings, fontColor }: ThemeConfig,
) => {
  switch (tone) {
    case 'ok':
      return { backgroundColor: badges.filledBadgeBg, textColor: badges.filledBadgeText }
    case 'warning':
      return { backgroundColor: warningColor, textColor: customColors.primaryDark }
    case 'error':
      return { backgroundColor: badges.statusInactive, textColor: badges.filledBadgeText }
    case 'plain':
      return {
        backgroundColor: settings.formInputBackground,
        textColor: fontColor,
        borderColor: settings.inputBorder,
      }
    default:
      return formFooter.apply
  }
}

export const LockBadge = ({ tone = 'neutral', children }: LockBadgeProps) => {
  const { state } = useTheme()
  return (
    <GluuBadge
      wrap
      borderRadius={BORDER_RADIUS.SMALL}
      borderColor="transparent"
      {...getToneColors(tone, getThemeColor(state.theme))}
    >
      {children}
    </GluuBadge>
  )
}

export const StatusBadge = memo(({ value, label = value }: { value: string; label?: string }) =>
  value ? <LockBadge tone={getStatusTone(value)}>{label}</LockBadge> : null,
)

StatusBadge.displayName = 'StatusBadge'

export const SeverityBadge = ({ value }: { value: string }) => (
  <LockBadge tone={getSeverityTone(value)}>{value}</LockBadge>
)

export const DateBadge = memo(({ date }: { date: string }) => {
  const { state } = useTheme()
  const { classes } = useDateBadgeStyles()
  if (!date) return null
  return (
    <GluuBadge pill className={classes.dateBadge} {...getThemeColor(state.theme).formFooter.apply}>
      <AccessTimeIcon className={classes.dateIcon} />
      {date}
    </GluuBadge>
  )
})

DateBadge.displayName = 'DateBadge'
