import { useEffect, useMemo, useState } from 'react'
import { processMenus } from 'Plugins/PluginMenuResolver'
import { useHealthStatus } from 'Plugins/admin/components/Health/hooks'
import { useCedarling } from '@/cedarling/hooks/useCedarling'
import { useAppSelector } from '@/redux/hooks'
import { filterMenusByHealth, filterMenusByAuth, findFirstLeafPath } from '@/utils/menuFilters'
import { logger } from '@/utils/logger'
import { resolveApiErrorMessage } from '@/utils/apiErrorMessage'
import type { PluginMenu } from '@/components/Sidebar'
import type { FilteredMenus } from './types'

const useFilteredMenus = (): FilteredMenus => {
  const { allServices, isLoading: isHealthLoading } = useHealthStatus()
  const { authorizeHelper } = useCedarling()
  const initialized = useAppSelector((state) => state.cedarPermissions?.initialized)

  const [menus, setMenus] = useState<PluginMenu[] | null>(null)

  useEffect(() => {
    if (isHealthLoading || !initialized) return

    let cancelled = false

    const resolveMenus = async (): Promise<void> => {
      try {
        const all: PluginMenu[] = await processMenus()
        const healthy = filterMenusByHealth(all, allServices)
        const authorized = await filterMenusByAuth(healthy, authorizeHelper)
        if (cancelled) return
        setMenus(authorized)
      } catch (error) {
        if (cancelled) return
        logger.error('Failed to load plugin menus: ' + resolveApiErrorMessage(error as Error))
        setMenus([])
      }
    }

    resolveMenus()

    return () => {
      cancelled = true
    }
  }, [isHealthLoading, initialized, allServices, authorizeHelper])

  const firstPath = useMemo(() => (menus ? findFirstLeafPath(menus) : null), [menus])

  return { menus: menus ?? [], firstPath, isReady: menus !== null }
}

export default useFilteredMenus
