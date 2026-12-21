import React, { useId, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import GluuTooltip from 'Routes/Apps/Gluu/GluuTooltip'
import { GluuBadge } from '@/components/GluuBadge'
import { GluuSummaryCard } from '@/components/GluuSummaryCard'
import { useSecurityTheme } from '../hooks'
import { useSecurityStyles } from '../SecurityMonitorPage.style'
import { SIEGE_CHIP_LIMIT, THREAT_LEVELS } from '../constants'
import { countByThreatLevel, getBadgeBackground, getSecurityPalette } from '../utils'
import KpiDeltaLabel from './KpiDeltaLabel'
import type { SecurityKpiStripProps } from '../types'

const alertColor = (value: number, activeColor: string, restingColor: string) =>
  value > 0 ? activeColor : restingColor

const SecurityKpiStrip: React.FC<SecurityKpiStripProps> = ({
  summary,
  usersUnderSiege,
  period,
}) => {
  const { t } = useTranslation()
  const { themeColors, isDark } = useSecurityTheme()
  const palette = useMemo(() => getSecurityPalette(themeColors), [themeColors])
  const { classes } = useSecurityStyles({ isDark, themeColors })
  const siegeHintId = useId()

  const cardClasses = useMemo(
    () => ({
      summary: classes.kpiCard,
      summaryText: classes.kpiLabel,
      summaryValue: classes.kpiValue,
    }),
    [classes.kpiCard, classes.kpiLabel, classes.kpiValue],
  )

  const criticalCount = useMemo(
    () => countByThreatLevel(usersUnderSiege, THREAT_LEVELS.CRITICAL),
    [usersUnderSiege],
  )

  const chipUsers = usersUnderSiege.slice(0, SIEGE_CHIP_LIMIT)
  const overflowCount = usersUnderSiege.length - chipUsers.length
  const allUsernames = useMemo(
    () => usersUnderSiege.map((stat) => <div key={stat.username}>{stat.username}</div>),
    [usersUnderSiege],
  )

  const anomalyDelta = summary.anomaliesDelta[period]
  const failureDelta = summary.failureDelta[period]
  const successDelta = summary.successRateDelta[period]

  const anomalyCount = summary.anomalies[period]
  const failureCount = summary.failures[period]
  const successRate = summary.successRate[period]

  return (
    <div className={classes.kpiGrid}>
      <GluuSummaryCard
        text={t('fields.anomalies_captured')}
        tooltip={t('fields.anomalies_captured_hint')}
        value={anomalyCount.toLocaleString()}
        valueColor={alertColor(anomalyCount, palette.chart.failures, themeColors.fontColor)}
        classes={cardClasses}
      >
        <KpiDeltaLabel delta={anomalyDelta} label={t('fields.delta_vs_previous')} />
      </GluuSummaryCard>

      <GluuSummaryCard
        text={t('fields.auth_failures_drop_off')}
        tooltip={t('fields.auth_failures_drop_off_hint')}
        value={failureCount.toLocaleString()}
        valueColor={alertColor(failureCount, palette.chart.failures, themeColors.fontColor)}
        classes={cardClasses}
      >
        <KpiDeltaLabel delta={failureDelta} label={t('fields.delta_vs_baseline')} />
      </GluuSummaryCard>

      <GluuSummaryCard
        text={t('fields.auth_success_rate')}
        tooltip={t('fields.passkey_success_rate_hint')}
        value={`${successRate}%`}
        valueColor={alertColor(successRate, palette.chart.success, themeColors.fontColor)}
        classes={cardClasses}
      >
        <KpiDeltaLabel delta={successDelta} label={t('fields.delta_vs_previous')} increaseIsGood />
      </GluuSummaryCard>

      <GluuSummaryCard
        text={t('fields.users_under_siege')}
        tooltip={t('fields.users_under_siege_hint')}
        value={usersUnderSiege.length.toLocaleString()}
        valueColor={alertColor(
          usersUnderSiege.length,
          palette.chart.suspicious,
          themeColors.fontColor,
        )}
        classes={cardClasses}
      >
        <div className={classes.kpiDeltaRow}>
          {chipUsers.length ? (
            <GluuTooltip
              doc_entry={siegeHintId}
              place="top"
              content={<div className={classes.hintText}>{allUsernames}</div>}
            >
              <span className={classes.siegeChips}>
                {chipUsers.map((stat) => (
                  <GluuBadge
                    key={stat.username}
                    pill
                    wrap
                    backgroundColor={getBadgeBackground(
                      palette.threatLevels[stat.threatLevel],
                      isDark,
                      stat.threatLevel === THREAT_LEVELS.CRITICAL
                        ? palette.statusBg.inactive
                        : palette.statusBg.active,
                    )}
                    textColor={palette.threatLevels[stat.threatLevel]}
                  >
                    {overflowCount > 0
                      ? t('fields.siege_summary', { username: stat.username, total: overflowCount })
                      : stat.username}
                  </GluuBadge>
                ))}
              </span>
            </GluuTooltip>
          ) : null}
          <span className={classes.kpiCaption}>
            {t('fields.users_under_siege_breakdown', {
              critical: criticalCount,
              warning: usersUnderSiege.length - criticalCount,
            })}
          </span>
        </div>
      </GluuSummaryCard>
    </div>
  )
}

export default React.memo(SecurityKpiStrip)
