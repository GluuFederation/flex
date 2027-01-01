import { Fragment, memo } from 'react'
import { useTranslation } from 'react-i18next'
import { GluuBadge } from '@/components/GluuBadge'
import { EMPTY_CELL_PLACEHOLDER } from '@/components/GluuTable'
import { AccessTimeIcon } from '@/components/icons'
import { BORDER_RADIUS } from '@/constants'
import getThemeColor, { type ThemeConfig } from '@/context/theme/config'
import { useTheme } from '@/context/theme/themeContext'
import { REGEX_PATH_PARTS } from '@/utils/regex'
import { getCodeLabel, getLinkText, getSeverityTone, getStatusTone } from '../helper'
import { useLockListStyles } from '../hooks/useLockListStyles'
import type { LockBadgeProps, LockTone, TraceLink } from '../types'
import { useDateBadgeStyles } from './styles/LockListPage.style'

const getToneColors = (
  tone: LockTone,
  { badges, warningColor, formFooter, settings, fontColor }: ThemeConfig,
) => {
  switch (tone) {
    case 'ok':
      return { backgroundColor: badges.filledBadgeBg, textColor: badges.filledBadgeText }
    case 'warning':
      return { backgroundColor: warningColor, textColor: badges.filledWarningText }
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

export const LockBadge = ({ tone = 'neutral', wrap = true, children }: LockBadgeProps) => {
  const { state } = useTheme()
  return (
    <GluuBadge
      wrap={wrap}
      borderRadius={BORDER_RADIUS.SMALL}
      borderColor="transparent"
      {...getToneColors(tone, getThemeColor(state.theme))}
    >
      {children}
    </GluuBadge>
  )
}

export const StatusBadge = memo(({ value }: { value: string }) =>
  value ? <LockBadge tone={getStatusTone(value)}>{value}</LockBadge> : null,
)

StatusBadge.displayName = 'StatusBadge'

export const CodeBadge = memo(({ code }: { code: string }) => {
  const { t } = useTranslation()
  return code ? (
    <LockBadge tone={getStatusTone(code)}>{getCodeLabel(code, t)}</LockBadge>
  ) : (
    EMPTY_CELL_PLACEHOLDER
  )
})

CodeBadge.displayName = 'CodeBadge'

export const SeverityBadge = ({ value }: { value: string }) => (
  <LockBadge tone={getSeverityTone(value)}>{value}</LockBadge>
)

export const TextCell = memo(({ value }: { value: string }) => {
  const { classes } = useLockListStyles()
  return (
    <span className={classes.breakableCell}>
      {value.match(REGEX_PATH_PARTS)?.map((part, index) => (
        <Fragment key={index}>
          {part}
          <wbr />
        </Fragment>
      )) ?? EMPTY_CELL_PLACEHOLDER}
    </span>
  )
})

TextCell.displayName = 'TextCell'

export const LinkStatus = ({ link }: { link: TraceLink }) => {
  const { t } = useTranslation()
  const { classes } = useLockListStyles()
  const text = getLinkText(link, t)
  return (
    <div className={classes.linkStatus}>
      <CodeBadge code={link.status} />
      {text && <TextCell value={text} />}
    </div>
  )
}

export const DateTimeCell = memo(({ date, time }: { date: string; time: string }) => {
  const { classes } = useLockListStyles()
  return date ? (
    <div className={classes.dateTime}>
      <DateBadge date={date} />
      <span>{time}</span>
    </div>
  ) : (
    EMPTY_CELL_PLACEHOLDER
  )
})

DateTimeCell.displayName = 'DateTimeCell'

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
