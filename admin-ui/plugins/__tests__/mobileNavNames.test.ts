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
import { PRIMARY_TAB_DEFS } from '@/components/MobileBottomNav/constants'
import { MORE_TILE_DEFS, SECTION_MENUS } from '@/components/MobileBottomNav/sheetConstants'

type SidebarNode = { title: string; path?: string; children?: readonly SidebarNode[] }

const METADATA: readonly { menus?: readonly SidebarNode[] }[] = [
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
]

const flattenSidebar = (nodes: readonly SidebarNode[]): readonly SidebarNode[] =>
  nodes.flatMap((node) => [node, ...flattenSidebar(node.children ?? [])])

const sidebarNodes = flattenSidebar(METADATA.flatMap((metadata) => metadata.menus ?? []))

const sidebarPageNames = new Map(sidebarNodes.map((node) => [node.path, node.title]))

const sidebarNames = sidebarNodes.map((node) => node.title)

const phoneItems = [
  ...Object.values(SECTION_MENUS).flatMap((section) => section.items),
  ...MORE_TILE_DEFS,
].flatMap((item) => [item, ...(item.children ?? [])])

const phonePages = phoneItems.flatMap((item) =>
  item.path ? [[item.path, item.titleKey] as const] : [],
)

const phoneGroups = [
  ...new Set(
    [
      ...PRIMARY_TAB_DEFS,
      ...Object.values(SECTION_MENUS),
      ...phoneItems.filter((item) => item.children),
    ].map((group) => group.titleKey),
  ),
]

describe('mobile navigation names', () => {
  it.each(phonePages)('%s has the same name as in the sidebar', (path, titleKey) => {
    expect(titleKey).toBe(sidebarPageNames.get(path))
  })

  it.each(phoneGroups)('group %s is named as in the sidebar', (titleKey) => {
    expect(sidebarNames).toContain(titleKey)
  })
})
