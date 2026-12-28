import { memo, useCallback, useEffect, useMemo, useRef, useState, type SyntheticEvent } from 'react'
import Tabs from '@mui/material/Tabs'
import Tab from '@mui/material/Tab'
import Box from '@mui/material/Box'
import { useLocation } from 'react-router-dom'
import { useAppNavigation } from '@/helpers/navigation'
import { useTheme } from '@/context/theme/themeContext'
import type { GluuTabsProps, NavigationTab, TabItem, TabPanelProps } from './types'
import { useStyles } from './styles/GluuTabs.style'
import getThemeColor from '@/context/theme/config'
import { DEFAULT_THEME, THEME_DARK } from '@/context/theme/constants'
import { getViewState, setViewState } from '@/utils/viewStateCache'
import GluuText from './GluuText'
const a11yProps = (idPrefix: string, index: number) => {
  return {
    'id': `${idPrefix}-tab-${index}`,
    'aria-controls': `${idPrefix}-tabpanel-${index}`,
  }
}

const TabPanel = memo((props: TabPanelProps) => {
  const { children, value, px, pt, index, idPrefix, ...other } = props
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`${idPrefix}-tabpanel-${index}`}
      aria-labelledby={`${idPrefix}-tab-${index}`}
      {...other}
    >
      {value === index && (
        <Box
          sx={{
            px: px,
            pt: pt,
          }}
        >
          {children}
        </Box>
      )}
    </div>
  )
})

TabPanel.displayName = 'TabPanel'

const isNavigationTab = (tab: TabItem | null): tab is NavigationTab => {
  return Boolean(
    tab &&
    typeof tab === 'object' &&
    'name' in tab &&
    'path' in tab &&
    typeof tab.path === 'string' &&
    tab.path.trim().length > 0,
  )
}

const getTabLabel = (tab: TabItem) => (typeof tab === 'string' ? tab : tab.name)

const getTabId = (tab: TabItem) => (typeof tab === 'string' ? tab : (tab.id ?? tab.name))

const getTabDescription = (tab?: TabItem) => (typeof tab === 'object' ? tab.description : undefined)

const getSavedTab = (key: string, tabCount: number): number | null => {
  const saved = Number(getViewState(key))
  return Number.isInteger(saved) && saved >= 0 && saved < tabCount ? saved : null
}

const initTabValue = (tabNames: TabItem[], pathname: string) => {
  const tabIndex = tabNames.findIndex((tab) => isNavigationTab(tab) && tab.path === pathname)
  return tabIndex >= 0 ? tabIndex : 0
}

const GluuTabs = ({
  tabNames,
  tabToShow,
  withNavigation = false,
  defaultTab,
  rightAction,
  onTabChange,
  panelPx = 0,
  panelPt = 2,
  idPrefix = 'simple',
}: GluuTabsProps) => {
  const path = useLocation()
  const { navigateToRoute } = useAppNavigation()
  const { state: themeState } = useTheme()
  const { themeColors, isDark } = useMemo(
    () => ({
      themeColors: getThemeColor(themeState?.theme || DEFAULT_THEME),
      isDark: themeState?.theme === THEME_DARK,
    }),
    [themeState?.theme],
  )
  const { classes } = useStyles({ isDark, themeColors })

  const tabIds = useMemo(() => tabNames.map(getTabId), [tabNames])
  const hasNavTabs = useMemo(() => tabNames.some(isNavigationTab), [tabNames])
  const urlOwnsTab = withNavigation && hasNavTabs
  const viewStateKey = `tabs:${path.pathname}:${idPrefix}:${tabIds.join('|')}`
  const fallbackTab = defaultTab ?? 0
  const requestKey = `${viewStateKey}:request`
  const isNewRequest = defaultTab != null && getViewState(requestKey) !== path.key

  const [value, setValue] = useState(() => {
    if (urlOwnsTab) {
      const pathIndex = initTabValue(tabNames, path.pathname)
      return pathIndex > 0 ? pathIndex : fallbackTab
    }
    if (isNewRequest && defaultTab != null) return defaultTab
    return getSavedTab(viewStateKey, tabNames.length) ?? fallbackTab
  })

  const restoredRef = useRef(false)
  useEffect(() => {
    if (restoredRef.current) return
    restoredRef.current = true
    if (urlOwnsTab) return
    if (isNewRequest) setViewState(requestKey, path.key)
    setViewState(viewStateKey, String(value))
    onTabChange?.(value)
  }, [urlOwnsTab, isNewRequest, requestKey, path.key, viewStateKey, value, onTabChange])

  const handleChange = useCallback(
    (_event: SyntheticEvent, newValue: number) => {
      setValue(newValue)
      if (!urlOwnsTab) setViewState(viewStateKey, String(newValue))
      onTabChange?.(newValue)
      if (withNavigation) {
        const tab = tabNames[newValue] ?? null
        if (isNavigationTab(tab) && tab.path !== path.pathname) {
          navigateToRoute(tab.path, { replace: true })
        }
      }
    },
    [
      withNavigation,
      tabNames,
      navigateToRoute,
      path.pathname,
      onTabChange,
      viewStateKey,
      urlOwnsTab,
    ],
  )

  const tabLabels = useMemo(() => tabNames.map(getTabLabel), [tabNames])

  useEffect(() => {
    if (!withNavigation) {
      return
    }

    if (!hasNavTabs) {
      return
    }

    const activeIndex = tabNames.findIndex(
      (tab) => isNavigationTab(tab) && tab.path === path.pathname,
    )

    if (activeIndex === -1) {
      const firstNavIndex = tabNames.findIndex(isNavigationTab)
      if (firstNavIndex !== -1) {
        const firstNavTab = tabNames[firstNavIndex] ?? null
        if (isNavigationTab(firstNavTab) && firstNavTab.path !== path.pathname) {
          navigateToRoute(firstNavTab.path, { replace: true })
        }
        setValue(firstNavIndex)
      } else {
        setValue(fallbackTab)
      }
      return
    }

    const activeTab = tabNames[activeIndex] ?? null
    if (isNavigationTab(activeTab) && activeTab.path !== path.pathname) {
      navigateToRoute(activeTab.path, { replace: true })
    }
    setValue(activeIndex)
  }, [withNavigation, hasNavTabs, tabNames, path.pathname, navigateToRoute, fallbackTab])

  const tabElements = useMemo(
    () =>
      tabLabels.map((label, index) => (
        <Tab
          data-testid={label}
          key={`tab-${index}`}
          label={label}
          {...a11yProps(idPrefix, index)}
        />
      )),
    [tabLabels, idPrefix],
  )

  const tabPanels = useMemo(
    () =>
      tabLabels.map((label, index) => {
        const description = getTabDescription(tabNames[index])
        return (
          <TabPanel
            value={value}
            key={`tabpanel-${index}`}
            index={index}
            idPrefix={idPrefix}
            px={panelPx}
            pt={panelPt}
          >
            {description && (
              <GluuText variant="p" className={classes.description} disableThemeColor>
                {description}
              </GluuText>
            )}
            {tabToShow(tabIds[index] ?? label)}
          </TabPanel>
        )
      }),
    [tabLabels, tabNames, tabIds, value, tabToShow, idPrefix, panelPx, panelPt, classes],
  )

  return (
    <Box className={classes.root}>
      <Box className={classes.tabsContainer}>
        <Box className={classes.tabsScrollable}>
          <Tabs
            value={value}
            variant="scrollable"
            allowScrollButtonsMobile
            onChange={handleChange}
            className={classes.tabs}
          >
            {tabElements}
          </Tabs>
        </Box>
        {rightAction && <Box className={classes.tabsRightAction}>{rightAction}</Box>}
      </Box>
      {tabPanels}
    </Box>
  )
}

export default GluuTabs
