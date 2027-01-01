import { useCallback, useEffect, useMemo, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import { ErrorOutlineOutlined } from '@/components/icons'
import { useGetAdminuiLicense } from 'JansConfigApi'
import { useAppSelector } from '@/redux/hooks'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import { useAppNavigation, ROUTES } from '@/helpers/navigation'
import { GLUU_CONTACT } from '@/constants'
import { formatDate } from 'Utils/Util'
import { getDaysUntilLicenseExpiry, shouldWarnLicenseExpiry } from '../helper/licenseExpiry'
import { useStyles } from './LicenseExpiryNotice.style'

const CLOCK_REFRESH_MS = 60 * 60 * 1000

const LicenseExpiryNotice = () => {
  const { t } = useTranslation()
  const { classes } = useStyles()
  const { navigateToRoute } = useAppNavigation()
  const hasSession = useAppSelector((state) => state.authReducer?.hasSession)
  const { canRead } = usePermission(ADMIN_UI_RESOURCES.License)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), CLOCK_REFRESH_MS)
    return () => clearInterval(timer)
  }, [])

  const { data: license } = useGetAdminuiLicense({
    query: { enabled: hasSession === true && canRead },
  })

  const notice = useMemo(() => {
    if (!license?.validityPeriod) return null
    if (!shouldWarnLicenseExpiry(license, now)) return null
    return {
      date: formatDate(license.validityPeriod),
      days: getDaysUntilLicenseExpiry(license.validityPeriod, now) ?? 0,
    }
  }, [license, now])

  const handleViewLicense = useCallback(() => {
    navigateToRoute(ROUTES.ADMIN_LICENSE_DETAILS)
  }, [navigateToRoute])

  if (!notice || hasSession !== true || !canRead) return null

  return (
    <Alert
      severity="warning"
      icon={<ErrorOutlineOutlined fontSize="inherit" />}
      className={classes.notice}
      action={
        <Button
          color="inherit"
          size="small"
          className={classes.viewLicense}
          onClick={handleViewLicense}
        >
          {t('actions.view_license')}
        </Button>
      }
    >
      <Trans
        i18nKey="messages.license_expiry_warning"
        count={notice.days}
        values={{ date: notice.date, email: GLUU_CONTACT.SALES_EMAIL }}
        components={[<strong key="sales" />]}
      />
    </Alert>
  )
}

export default LicenseExpiryNotice
