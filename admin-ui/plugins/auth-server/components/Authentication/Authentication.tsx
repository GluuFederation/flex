import { type ReactElement, useMemo, useState, useCallback, useRef } from 'react'
import { Add } from '@/components/icons'
import { useTranslation } from 'react-i18next'
import GluuTabs from 'Routes/Apps/Gluu/GluuTabs'
import useMediaQuery from '@mui/material/useMediaQuery'
import { MOBILE_MEDIA_QUERY } from '@/constants'
import { GluuPageContent } from '@/components'
import { GluuButton } from '@/components/GluuButton'
import GluuText from 'Routes/Apps/Gluu/GluuText'
import { useTheme } from '@/context/theme/themeContext'
import getThemeColor from '@/context/theme/config'
import { DEFAULT_THEME, THEME_DARK } from '@/context/theme/constants'
import { useLocation } from 'react-router-dom'
import DefaultAcr from './DefaultAcr/DefaultAcr'
import BuiltIn from './BuiltIn/BuiltIn'
import Acrs from './Acrs/Acrs'
import Aliases from './Aliases/Aliases'
import AgamaFlows from './AgamaFlows/AgamaFlows'
import { useStyles } from './styles/Authentication.style'
import { ALIASES_TAB_INDEX, TAB_IDS, getTabIndex } from './constants'
import type { AuthnLocationState, TabName } from './types'

const Authentication = (): ReactElement => {
  const { t } = useTranslation()
  const location = useLocation()
  const requestedTab = (location.state as AuthnLocationState | null)?.authnTab
  const defaultTab = requestedTab ? getTabIndex(requestedTab) : undefined

  const { state: themeState } = useTheme()
  const { themeColors, isDark } = useMemo(
    () => ({
      themeColors: getThemeColor(themeState.theme || DEFAULT_THEME),
      isDark: themeState.theme === THEME_DARK,
    }),
    [themeState.theme],
  )
  const { classes } = useStyles({ isDark, themeColors })
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)

  const [activeTab, setActiveTab] = useState(defaultTab ?? 0)
  const [canEditAliases, setCanEditAliases] = useState(false)

  const aliasAddHandlerRef = useRef<(() => void) | null>(null)

  const handleRegisterAliasAdd = useCallback((fn: () => void) => {
    aliasAddHandlerRef.current = fn
  }, [])

  const handleAddMapping = useCallback(() => {
    aliasAddHandlerRef.current?.()
  }, [])

  const tabNames = useMemo<TabName[]>(
    () => [
      {
        id: TAB_IDS.DEFAULT_ACR,
        name: t('menus.default_acr'),
        // description: t('messages.default_acr_description'),
        path: '',
      },
      {
        id: TAB_IDS.BUILT_IN,
        name: t('menus.builtIn'),
        // description: t('messages.built_in_acrs_description'),
        path: '',
      },
      {
        id: TAB_IDS.ACRS,
        name: t('menus.acrs'),
        // description: t('messages.acrs_description'),
        path: '',
      },
      {
        id: TAB_IDS.ALIASES,
        name: t('menus.aliases'),
        // description: t('messages.acr_aliases_description'),
        path: '',
      },
      {
        id: TAB_IDS.AGAMA_PROJECTS,
        name: t('menus.agama_projects'),
        // description: t('messages.agama_projects_description'),
        path: '',
      },
    ],
    [t],
  )

  const addMappingButton = useMemo(
    () =>
      !isMobile && activeTab === ALIASES_TAB_INDEX && canEditAliases ? (
        <GluuButton
          type="button"
          size="md"
          padding="10px 20px"
          minHeight={44}
          backgroundColor={themeColors.formFooter?.apply?.backgroundColor}
          textColor={themeColors.formFooter?.apply?.textColor}
          borderColor={themeColors.formFooter?.apply?.backgroundColor}
          useOpacityOnHover
          onClick={handleAddMapping}
        >
          <Add className={classes.addIcon} />
          {t('actions.add_mapping')}
        </GluuButton>
      ) : null,
    [isMobile, activeTab, canEditAliases, themeColors, handleAddMapping, t, classes],
  )

  const tabToShow = useCallback(
    (tabId: string): ReactElement | undefined => {
      switch (tabId) {
        case TAB_IDS.DEFAULT_ACR:
          return <DefaultAcr />
        case TAB_IDS.BUILT_IN:
          return <BuiltIn />
        case TAB_IDS.ACRS:
          return <Acrs />
        case TAB_IDS.ALIASES:
          return (
            <Aliases
              onRegisterAddHandler={handleRegisterAliasAdd}
              onWritePermissionChange={setCanEditAliases}
            />
          )
        case TAB_IDS.AGAMA_PROJECTS:
          return <AgamaFlows />
        default:
          return undefined
      }
    },
    [handleRegisterAliasAdd],
  )

  return (
    <GluuPageContent>
      <GluuText variant="h1" className={classes.mobilePageTitle}>
        {t('menus.authentication')}
      </GluuText>
      <div className={classes.formCard}>
        <div className={classes.content}>
          <GluuTabs
            key={defaultTab ?? 'saved'}
            tabNames={tabNames}
            tabToShow={tabToShow}
            withNavigation={true}
            defaultTab={defaultTab}
            panelPt={3}
            rightAction={addMappingButton}
            onTabChange={setActiveTab}
          />
        </div>
      </div>
    </GluuPageContent>
  )
}

export default Authentication
