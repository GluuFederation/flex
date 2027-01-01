import { memo } from 'react'
import GluuTooltip from 'Routes/Apps/Gluu/GluuTooltip'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { STATUS_LABEL_KEYS, UNKNOWN_STATUS } from '@/constants'
import type { ServiceStatusValue } from '@/constants'

type ClassesType = Record<string, string>

const DOT_CLASSES: Record<ServiceStatusValue, string> = {
  up: 'statusDotActive',
  down: 'statusDotInactive',
  degraded: 'statusDotDegraded',
  [UNKNOWN_STATUS]: 'statusDotUnknown',
}

interface StatusIndicatorProps {
  label: string
  status: ServiceStatusValue
  classes: ClassesType
  t: (key: string) => string
}

export const StatusIndicator = memo<StatusIndicatorProps>(({ label, status, classes, t }) => {
  const serverName = t(label)
  const translationKey = STATUS_LABEL_KEYS[status]
  const tooltipTitle = `${serverName} - ${t(translationKey)}`

  return (
    <GluuTooltip doc_entry={`server_status_${label}`} content={tooltipTitle}>
      <div className={classes.statusIndicator}>
        <div className={`${classes.statusDot} ${classes[DOT_CLASSES[status]]}`} />
        <GluuText variant="span" className={classes.statusTitle}>
          {serverName}
        </GluuText>
      </div>
    </GluuTooltip>
  )
})

StatusIndicator.displayName = 'StatusIndicator'
