import admin from '../admin/plugin-metadata'
import authServer from '../auth-server/plugin-metadata'
import userManagement from '../user-management/plugin-metadata'
import scripts from '../scripts/plugin-metadata'
import userClaims from '../user-claims/plugin-metadata'
import services from '../services/plugin-metadata'
import smtp from '../smtp/plugin-metadata'
import scim from '../scim/plugin-metadata'
import fido from '../fido/plugin-metadata'
import jansLock from '../jans-lock/plugin-metadata'
import saml from '../saml/plugin-metadata'
import { PRIMARY_TAB_DEFS } from '@/components/MobileBottomNav/constants'
import { SHEET_ICON_BY_KEY } from '@/components/MobileBottomNav/sheetIcons'

type SidebarMenu = { title: string; icon?: string }

const METADATA: readonly { menus?: readonly SidebarMenu[] }[] = [
  admin,
  authServer,
  userManagement,
  scripts,
  userClaims,
  services,
  smtp,
  scim,
  fido,
  jansLock,
  saml,
]

const sidebarMenus = METADATA.flatMap((metadata) => metadata.menus ?? [])

describe('mobile navigation', () => {
  it.each(PRIMARY_TAB_DEFS)('tab $key has the same name as its sidebar menu', (tab) => {
    expect(sidebarMenus.find((menu) => menu.icon === tab.iconKey)?.title).toBe(tab.titleKey)
  })

  it.each(sidebarMenus)('sidebar menu $title has an icon on phones', ({ icon }) => {
    expect(SHEET_ICON_BY_KEY[icon ?? '']).toBeDefined()
  })
})
