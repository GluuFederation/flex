import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { Card, CardBody } from 'Components'
import { GluuPageContent } from '@/components'
import JansLockConfiguration from './JansLockConfiguration'
import { useLockConfig, useUpdateLockConfig } from '../hooks/useLockConfigApi'
import SetTitle from 'Utils/SetTitle'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK } from '@/context/theme/constants'
import { useStyles } from './styles/JansLockFormPage.style'

const lockResourceId = ADMIN_UI_RESOURCES.Lock

const JansLock: React.FC = () => {
  const { t } = useTranslation()
  const { canRead: canReadLock, canWrite: canWriteLock } = usePermission(lockResourceId)

  const { state: themeState } = useTheme()
  const styleParams = useMemo(
    () => ({
      themeColors: getThemeColor(themeState.theme),
      isDark: themeState.theme === THEME_DARK,
    }),
    [themeState.theme],
  )
  const { classes } = useStyles(styleParams)

  SetTitle(t('titles.jans_lock'))

  const { data: lockConfiguration, isLoading, isError } = useLockConfig(canReadLock)
  const { updateLockConfig, isSaving } = useUpdateLockConfig()
  const isLockUnavailable = isError && !lockConfiguration

  return (
    <GluuPageContent>
      <GluuViewWrapper canShow={canReadLock}>
        <GluuLoader blocking={isLoading || isSaving}>
          <GluuText variant="h1" className={classes.mobilePageTitle}>
            {t('titles.jans_lock')}
          </GluuText>
          <Card className={classes.formCard}>
            <CardBody className={classes.content}>
              <JansLockConfiguration
                lockConfig={lockConfiguration}
                onUpdate={updateLockConfig}
                isLoading={isLoading}
                isSubmitting={isSaving}
                canWriteLock={canWriteLock && !isLockUnavailable}
                classes={classes}
              />
            </CardBody>
          </Card>
        </GluuLoader>
      </GluuViewWrapper>
    </GluuPageContent>
  )
}

export default JansLock
