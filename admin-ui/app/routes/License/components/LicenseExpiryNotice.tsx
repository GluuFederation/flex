import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import { useGetAdminuiLicense } from 'JansConfigApi'
import { useAppSelector } from '@/redux/hooks'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import { useAppNavigation, ROUTES } from '@/helpers/navigation'
import { sessionStore } from '@/utils/storage'
import { STORAGE_KEYS } from '@/constants'
import { formatDate } from 'Utils/Util'
import { getDaysUntilLicenseExpiry, shouldWarnLicenseExpiry } from '../helper/licenseExpiry'
import { useStyles } from './LicenseExpiryNotice.style'

const LicenseExpiryNotice = () => {
  const { t } = useTranslation()
  const { classes } = useStyles()
  const { navigateToRoute } = useAppNavigation()
  const hasSession = useAppSelector((state) => state.authReducer?.hasSession)
  const { canRead } = usePermission(ADMIN_UI_RESOURCES.License)
  const [dismissedFor, setDismissedFor] = useState(() =>
    sessionStore.get(STORAGE_KEYS.LICENSE_EXPIRY_NOTICE_DISMISSED),
  )

  const { data: license } = useGetAdminuiLicense({
    query: { enabled: hasSession === true && canRead },
  })

  const notice = useMemo(() => {
    if (!license?.validityPeriod || dismissedFor === license.validityPeriod) return null
    const now = new Date()
    if (!shouldWarnLicenseExpiry(license, now)) return null
    return {
      validityPeriod: license.validityPeriod,
      date: formatDate(license.validityPeriod),
      days: getDaysUntilLicenseExpiry(license.validityPeriod, now) ?? 0,
    }
  }, [license, dismissedFor])

  const handleDismiss = useCallback(() => {
    if (!notice) return
    sessionStore.set(STORAGE_KEYS.LICENSE_EXPIRY_NOTICE_DISMISSED, notice.validityPeriod)
    setDismissedFor(notice.validityPeriod)
  }, [notice])

  const handleViewLicense = useCallback(() => {
    navigateToRoute(ROUTES.ADMIN_LICENSE_DETAILS)
  }, [navigateToRoute])

  if (!notice) return null

  return (
    <Alert
      severity="warning"
      className={classes.notice}
      action={
        <>
          <Button color="inherit" size="small" onClick={handleViewLicense}>
            {t('actions.view_license')}
          </Button>
          <Button color="inherit" size="small" onClick={handleDismiss}>
            {t('actions.dismiss')}
          </Button>
        </>
      }
    >
      {t('messages.license_expiry_warning', { count: notice.days, date: notice.date })}
    </Alert>
  )
}

export default LicenseExpiryNotice
