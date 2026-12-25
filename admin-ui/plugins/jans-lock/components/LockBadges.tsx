import React from 'react'
import customColors from '@/customColors'
import { GluuBadge } from '@/components/GluuBadge'
import { AccessTimeIcon } from '@/components/icons'
import { BORDER_RADIUS } from '@/constants'
import { getSeverityTone, getStatusTone } from '../helper'
import { useLockListStyles } from '../hooks/useLockListStyles'
import type { LockBadgeProps } from '../types'

export const LockBadge = ({ tone = 'neutral', children }: LockBadgeProps) => {
  const { themeColors } = useLockListStyles()
  const { filledBadgeBg, filledBadgeText, statusInactive } = themeColors.badges
  const colors = {
    ok: { backgroundColor: filledBadgeBg, textColor: filledBadgeText },
    warning: { backgroundColor: themeColors.warningColor, textColor: customColors.primaryDark },
    error: { backgroundColor: statusInactive, textColor: filledBadgeText },
    neutral: { backgroundColor: themeColors.background, textColor: themeColors.fontColor },
  }[tone]

  return (
    <GluuBadge
      wrap
      borderRadius={BORDER_RADIUS.SMALL}
      borderColor={tone === 'neutral' ? themeColors.borderColor : 'transparent'}
      {...colors}
    >
      {children}
    </GluuBadge>
  )
}

export const StatusBadge = ({ value, label = value }: { value: string; label?: string }) =>
  value ? <LockBadge tone={getStatusTone(value)}>{label}</LockBadge> : null

export const SeverityBadge = ({ value }: { value: string }) => (
  <LockBadge tone={getSeverityTone(value)}>{value}</LockBadge>
)

export const DateTimeCell = ({ date, time }: { date: string; time: string }) => (
  <>
    <DateBadge date={date} />
    <div>{time}</div>
  </>
)

export const DateBadge = ({ date }: { date: string }) => {
  const { classes, themeColors } = useLockListStyles()
  if (!date) return null
  return (
    <GluuBadge pill className={classes.dateBadge} {...themeColors.formFooter.apply}>
      <AccessTimeIcon className={classes.dateIcon} />
      {date}
    </GluuBadge>
  )
}
