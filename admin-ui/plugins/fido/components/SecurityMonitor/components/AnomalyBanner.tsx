import React, { useId } from 'react'
import { useTranslation } from 'react-i18next'
import GluuTooltip from 'Routes/Apps/Gluu/GluuTooltip'
import { GluuBadge } from '@/components/GluuBadge'
import { getBadgeBackground } from '../utils'
import { RECENT_ANOMALY_WINDOW_HOURS } from '../constants'
import { useSecurityTheme } from '../hooks'
import { useSecurityStyles } from '../SecurityMonitorPage.style'
import type { AnomalyBannerProps } from '../types'

const AnomalyBanner: React.FC<AnomalyBannerProps> = ({ anomalies }) => {
  const { t } = useTranslation()
  const { themeColors, isDark } = useSecurityTheme()
  const { classes, cx } = useSecurityStyles({ isDark, themeColors })
  const hintId = useId()

  const hasAnomalies = anomalies.count > 0
  const chipBackground = getBadgeBackground(
    themeColors.badges.statusInactive,
    isDark,
    themeColors.badges.statusInactiveBg,
  )

  return (
    <div className={classes.anomalySummary} role="status">
      <GluuTooltip
        doc_entry={`${hintId}-total`}
        place="top"
        content={
          <div className={classes.hintText}>
            {t('fields.active_anomalies_hint', { hours: RECENT_ANOMALY_WINDOW_HOURS })}
          </div>
        }
      >
        <span className={cx(classes.anomalyCount, !hasAnomalies && classes.anomalyCountClear)}>
          {t('fields.active_anomalies', {
            total: anomalies.count,
            hours: RECENT_ANOMALY_WINDOW_HOURS,
          })}
        </span>
      </GluuTooltip>
      {anomalies.chips.map((chip) => {
        const badge = (
          <GluuBadge
            pill
            backgroundColor={chipBackground}
            textColor={themeColors.badges.statusInactive}
          >
            {chip.label}
          </GluuBadge>
        )

        return chip.detail?.length ? (
          <GluuTooltip
            key={chip.kind}
            doc_entry={`${hintId}-${chip.kind}`}
            place="top"
            content={
              <div className={classes.hintText}>
                {chip.detail.map((entry) => (
                  <div key={entry}>{entry}</div>
                ))}
              </div>
            }
          >
            {badge}
          </GluuTooltip>
        ) : (
          <React.Fragment key={chip.kind}>{badge}</React.Fragment>
        )
      })}
    </div>
  )
}

export default React.memo(AnomalyBanner)
