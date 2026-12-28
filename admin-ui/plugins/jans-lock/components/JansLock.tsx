import React, { useCallback, useMemo, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppDispatch } from '@/redux/hooks'
import { useQueryClient } from '@tanstack/react-query'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { Card, CardBody } from 'Components'
import { GluuPageContent } from '@/components'
import type { JsonValue } from 'Routes/Apps/Gluu/types/common'
import JansLockConfiguration from './JansLockConfiguration'
import {
  useGetLockProperties,
  usePatchLockProperties,
  getGetLockPropertiesQueryKey,
} from 'JansConfigApi'
import type { LockConfig, PatchOperation } from '../types'
import SetTitle from 'Utils/SetTitle'
import { updateToast } from 'Redux/features/toastSlice'
import { getQueryErrorMessage } from '@/utils/errorHandler'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import { triggerWebhookForFeature } from '@/utils/triggerWebhookForFeature'
import { adminUiFeatures } from '@/constants'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK } from '@/context/theme/constants'
import { useStyles } from './styles/JansLockFormPage.style'

const lockResourceId = ADMIN_UI_RESOURCES.Lock
const EMPTY_CONFIG: LockConfig = {}

const JansLock: React.FC = () => {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const queryClient = useQueryClient()
  const { canRead: canReadLock, canWrite: canWriteLock } = usePermission(lockResourceId)

  const { state: themeState } = useTheme()
  const { themeColors, isDark } = useMemo(
    () => ({
      themeColors: getThemeColor(themeState.theme),
      isDark: themeState.theme === THEME_DARK,
    }),
    [themeState.theme],
  )
  const { classes } = useStyles({ isDark, themeColors })

  SetTitle(t('titles.jans_lock'))

  const {
    data: lockConfiguration,
    isLoading,
    isError: isLockError,
    error: lockError,
  } = useGetLockProperties()
  const isLockUnavailable = isLockError && !lockConfiguration
  useEffect(() => {
    if (!isLockError) return
    const errorMsg = getQueryErrorMessage(lockError, t('messages.error_in_loading'))
    dispatch(updateToast(true, 'error', errorMsg))
  }, [isLockError, lockError, dispatch, t])

  const { mutate: patchLockConfig, isPending: isSaving } = usePatchLockProperties({
    mutation: {
      onSuccess: () => {
        dispatch(updateToast(true, 'success', t('messages.success_in_saving')))
        queryClient.invalidateQueries({ queryKey: getGetLockPropertiesQueryKey() })
      },
      onError: (error: Error) => {
        const err = error as { response?: { data?: { message?: string } } }
        const errorMessage = err?.response?.data?.message || t('messages.error_in_saving')
        dispatch(updateToast(true, 'error', errorMessage))
      },
    },
  })

  const handleUpdate = useCallback(
    (patchOperations: PatchOperation[]) => {
      patchLockConfig(
        { data: patchOperations },
        {
          onSuccess: (savedConfig) => {
            triggerWebhookForFeature(
              (savedConfig ?? {}) as Record<string, JsonValue>,
              adminUiFeatures.jans_link_write,
            )
          },
        },
      )
    },
    [patchLockConfig],
  )

  return (
    <GluuPageContent>
      <GluuViewWrapper canShow={canReadLock}>
        <GluuLoader blocking={isLoading || isSaving}>
          <GluuText variant="h1" className={classes.mobilePageTitle}>
            {t('titles.jans_lock')}
          </GluuText>
          <Card className={classes.formCard}>
            <CardBody className={classes.content}>
              {!isLoading && (
                <JansLockConfiguration
                  lockConfig={lockConfiguration ?? EMPTY_CONFIG}
                  onUpdate={handleUpdate}
                  isSubmitting={isSaving}
                  canWriteLock={canWriteLock && !isLockUnavailable}
                  classes={classes}
                />
              )}
            </CardBody>
          </Card>
        </GluuLoader>
      </GluuViewWrapper>
    </GluuPageContent>
  )
}

export default JansLock
