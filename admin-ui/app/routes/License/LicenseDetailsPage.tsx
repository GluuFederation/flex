import { useEffect, useMemo, useState, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { DEFAULT_THEME, THEME_DARK } from '@/context/theme/constants'
import { GluuPageContent } from 'Components'
import { useLicenseDetails } from './hooks/useLicenseDetails'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import GluuInputRow from 'Routes/Apps/Gluu/GluuInputRow'
import GluuThemeFormFooter from 'Routes/Apps/Gluu/GluuThemeFormFooter'
import SetTitle from 'Utils/SetTitle'
import { formatDate } from 'Utils/Util'
import { formatLicenseFieldValue } from '@/utils/licenseUtils'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import GluuCommitDialog from '../Apps/Gluu/GluuCommitDialog'
import type { LicenseField } from './types'
import { useAppNavigation, ROUTES } from '@/helpers/navigation'
import { useStyles } from './LicenseDetailsPage.style'

const PLACEHOLDER = '_'
const LICENSE_RESOURCE_ID = ADMIN_UI_RESOURCES.License

const LICENSE_FIELD_CONFIG: ReadonlyArray<{ key: string; label: string }> = [
  { key: 'productName', label: 'fields.productName' },
  { key: 'licenseType', label: 'fields.licenseType' },
  { key: 'licenseKey', label: 'fields.licenseKey' },
  { key: 'validityPeriod', label: 'fields.validityPeriod' },
  { key: 'isLicenseActive', label: 'fields.isLicenseActive' },
  { key: 'isLicenseExpired', label: 'fields.isLicenseExpired' },
]

const LicenseDetailsPage = () => {
  const { navigateToRoute } = useAppNavigation()
  const { item, loading, resetLicense, isResetting } = useLicenseDetails({
    onResetSuccess: () => navigateToRoute(ROUTES.LOGOUT),
  })
  const { t } = useTranslation()
  const { canRead: canReadLicense, canWrite: canWriteLicense } = usePermission(LICENSE_RESOURCE_ID)
  const [modal, setModal] = useState(false)

  useEffect(() => {
    if (item?.licenseExpired) {
      navigateToRoute(ROUTES.LOGOUT)
    }
  }, [item?.licenseExpired, navigateToRoute])

  SetTitle(t('menus.licenseDetails'))
  const { state: themeState } = useTheme()
  const selectedTheme = themeState?.theme ?? DEFAULT_THEME
  const themeColors = useMemo(() => getThemeColor(selectedTheme), [selectedTheme])
  const isDark = selectedTheme === THEME_DARK
  const { classes } = useStyles({ themeColors, isDark })

  const licenseFields = useMemo<LicenseField[]>(
    () =>
      LICENSE_FIELD_CONFIG.map(({ key, label }) => {
        let value: string | null
        if (loading) {
          value = PLACEHOLDER
        } else if (key === 'validityPeriod') {
          value = item.validityPeriod ? formatDate(item.validityPeriod) : null
        } else if (key === 'isLicenseActive') {
          value = item.licenseActive ? t('actions.yes') : t('actions.no')
        } else if (key === 'isLicenseExpired') {
          value = item.licenseExpired ? t('actions.yes') : t('actions.no')
        } else {
          value = (item as Record<string, string | undefined>)[key] ?? null
        }
        return { key, label, value }
      }),
    [loading, item, t],
  )

  const handleReset = useCallback(
    (message: string) => {
      setModal((prev) => !prev)
      resetLicense(message)
    },
    [resetLicense],
  )

  const toggle = useCallback(() => {
    setModal((prev) => !prev)
  }, [])

  const hasLicenseData = !loading && (item?.licenseKey || item?.productName || item?.licenseEnabled)
  const showLicenseCard = loading || hasLicenseData

  return (
    <GluuLoader blocking={loading || isResetting}>
      <GluuViewWrapper canShow={canReadLicense}>
        <GluuPageContent>
          {showLicenseCard ? (
            <>
              <GluuText variant="h1" className={classes.mobilePageTitle}>
                {t('menus.licenseDetails')}
              </GluuText>
              <div className={classes.licenseCard}>
                <div
                  className={`${classes.content} ${classes.formLabels} ${classes.formWithInputs}`}
                >
                  <div className={classes.fieldsGrid}>
                    {licenseFields.map((field) => (
                      <div key={field.key} className={classes.fieldItem}>
                        <GluuInputRow
                          label={field.label}
                          name={field.key}
                          value={formatLicenseFieldValue(field.value)}
                          lsize={12}
                          rsize={12}
                          disabled
                          isDark={isDark}
                          doc_category="license"
                        />
                      </div>
                    ))}
                  </div>
                  <GluuThemeFormFooter
                    showBack
                    showApply={canWriteLicense}
                    applyButtonType="button"
                    applyButtonLabel={t('fields.resetLicense')}
                    onApply={toggle}
                    disableApply={loading || isResetting}
                  />
                </div>
              </div>
            </>
          ) : (
            <div className={classes.card}>
              <div className={classes.cardBody}>
                <GluuText variant="div">{t('messages.license_api_not_enabled')}</GluuText>
              </div>
            </div>
          )}
          <GluuCommitDialog
            handler={toggle}
            modal={modal}
            onAccept={handleReset}
            isLicenseLabel={true}
          />
        </GluuPageContent>
      </GluuViewWrapper>
    </GluuLoader>
  )
}

export default LicenseDetailsPage
