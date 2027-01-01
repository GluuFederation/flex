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
import { ROUTES } from '@/helpers/navigation'
import en from '@/locales/en/translation.json'
import es from '@/locales/es/translation.json'
import fr from '@/locales/fr/translation.json'
import pt from '@/locales/pt/translation.json'

type SidebarMenu = {
  title: string
  icon?: string
  path?: string
  children?: readonly SidebarMenu[]
}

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

const flatten = (menus: readonly SidebarMenu[]): SidebarMenu[] =>
  menus.flatMap((menu) => [menu, ...flatten(menu.children ?? [])])

const allMenus = flatten(sidebarMenus)

type Translations = { [key: string]: string | Translations }

const textOf = (translation: Translations, key: string): string | Translations | undefined =>
  key
    .split('.')
    .reduce<string | Translations | undefined>(
      (node, part) => (node && typeof node === 'object' ? node[part] : undefined),
      translation,
    )

describe('sidebar menu names', () => {
  it.each(Object.entries({ en, es, fr, pt }))(
    'every menu has a %s name',
    (_locale, translation) => {
      const missing = allMenus.filter(({ title }) => typeof textOf(translation, title) !== 'string')
      expect(missing.map(({ title }) => title)).toEqual([])
    },
  )

  it('lists the Lock pages under the Jans Lock menu', () => {
    const lock = jansLock.menus.find(({ icon }) => icon === 'jans_lock')
    expect(lock?.children.map(({ path, title }) => [path, textOf(en, title)])).toEqual([
      ['/jans-lock/configuration', 'Configuration'],
      ['/jans-lock/policy-stores', 'Policy Stores'],
      ['/jans-lock/audit-logs', 'Audit Logs'],
      ['/jans-lock/health', 'Health'],
      ['/jans-lock/telemetry', 'Telemetry'],
      ['/jans-lock/trace', 'Trace'],
    ])
  })

  it('calls the Auth Server metrics page Auth Metrics', () => {
    const item = allMenus.find(({ path }) => path === ROUTES.AUTH_SERVER_METRICS)
    expect(textOf(en, item?.title ?? '')).toBe('Auth Metrics')
  })
})
