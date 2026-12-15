import React, { memo, useCallback, useMemo } from 'react'
import { useAppDispatch } from '@/redux/hooks'
import { useParams, useMatch } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { THEME_DARK } from '@/context/theme/constants'
import { GluuPageContent } from '@/components'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'
import GluuLoader from 'Routes/Apps/Gluu/GluuLoader'
import { Alert } from '@mui/material'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { useCustomScript, useUpdateCustomScript, useMutationEffects } from './hooks'
import CustomScriptForm from './CustomScriptForm'
import { useStyles } from './styles/CustomScriptFormPage.style'
import { updateToast } from 'Redux/features/toastSlice'
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import SetTitle from 'Utils/SetTitle'
import { ROUTES } from '@/helpers/navigation'
import type { CustomScript } from 'JansConfigApi'
import type { SubmitData } from './types'

const scriptsResourceId = ADMIN_UI_RESOURCES.Scripts

const CustomScriptEditPage: React.FC = () => {
  const { id: inum } = useParams<{ id: string }>()
  const dispatch = useAppDispatch()
  const { t } = useTranslation()
  const { state: themeState } = useTheme()
  const { themeColors, isDark } = useMemo(
    () => ({
      themeColors: getThemeColor(themeState.theme),
      isDark: themeState.theme === THEME_DARK,
    }),
    [themeState.theme],
  )
  const { classes } = useStyles({ isDark, themeColors })

  const viewMatch = useMatch(ROUTES.CUSTOM_SCRIPT_VIEW_TEMPLATE)
  const { canRead, canWrite } = usePermission(scriptsResourceId)
  const viewOnly = !!viewMatch || !canWrite

  SetTitle(t(viewOnly ? 'titles.view_script' : 'titles.edit_script'))

  const { data: script, isLoading: loadingScript, error: fetchError } = useCustomScript(inum || '')

  const updateMutation = useUpdateCustomScript()

  useMutationEffects({
    mutation: updateMutation,
    successMessage: 'messages.script_updated_successfully',
    errorMessage: 'messages.error_updating_script',
  })

  const handleSubmit = useCallback(
    async (data: SubmitData) => {
      if (!data?.customScript) {
        dispatch(updateToast(true, 'error', t('messages.invalid_script_data')))
        return
      }

      const { action_message, ...scriptData } = data.customScript
      await updateMutation.mutateAsync({
        data: scriptData as CustomScript,
        actionMessage: action_message,
      })
    },
    [updateMutation, dispatch, t],
  )

  const isBlocking = useMemo(
    () => loadingScript || updateMutation.isPending,
    [loadingScript, updateMutation.isPending],
  )

  if (fetchError && !loadingScript) {
    return (
      <GluuPageContent>
        <GluuViewWrapper canShow={canRead}>
          <div className={classes.formCard}>
            <div className={classes.content}>
              <Alert severity="error" className={classes.errorBox}>
                <GluuText variant="span" disableThemeColor>
                  {fetchError && typeof fetchError === 'object' && 'message' in fetchError
                    ? (fetchError as { message: string }).message
                    : t('messages.script_not_found')}
                </GluuText>
              </Alert>
            </div>
          </div>
        </GluuViewWrapper>
      </GluuPageContent>
    )
  }

  return (
    <GluuPageContent>
      <GluuViewWrapper canShow={canRead}>
        <GluuLoader blocking={isBlocking}>
          <div className={classes.formCard}>
            <div className={classes.content}>
              <CustomScriptForm
                item={script ?? {}}
                viewOnly={viewOnly || loadingScript}
                handleSubmit={handleSubmit}
              />
            </div>
          </div>
        </GluuLoader>
      </GluuViewWrapper>
    </GluuPageContent>
  )
}

export default memo(CustomScriptEditPage)
