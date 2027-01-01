import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import { CEDAR_ACTIONS } from '@/cedarling/constants'
import { ROUTES } from '@/helpers/navigation'
import { createLazyRoute } from '@/utils/RouteLoader'

const READ_LOCK = { action: CEDAR_ACTIONS.READ, resourceKey: ADMIN_UI_RESOURCES.Lock }

const WRITE_LOCK = { action: CEDAR_ACTIONS.WRITE, resourceKey: ADMIN_UI_RESOURCES.Lock }

const PolicySourcePage = createLazyRoute(() => import('./components/LockPolicySourcePage'))

const PAGES = [
  {
    title: 'menus.configuration',
    path: ROUTES.JANS_LOCK_BASE,
    component: createLazyRoute(() => import('./components/JansLock')),
  },
  {
    title: 'menus.lock_policy_stores',
    path: ROUTES.JANS_LOCK_POLICY_STORES,
    component: createLazyRoute(() => import('./components/LockPolicyStoresPage')),
  },
  {
    title: 'menus.audit_logs',
    path: ROUTES.JANS_LOCK_AUDIT_LOGS,
    component: createLazyRoute(() => import('./components/LockAuditLogsPage')),
  },
  {
    title: 'menus.health',
    path: ROUTES.JANS_LOCK_HEALTH,
    component: createLazyRoute(() => import('./components/LockHealthPage')),
  },
  {
    title: 'menus.lock_telemetry',
    path: ROUTES.JANS_LOCK_TELEMETRY,
    component: createLazyRoute(() => import('./components/LockTelemetryPage')),
  },
  {
    title: 'menus.lock_trace',
    path: ROUTES.JANS_LOCK_TRACE,
    component: createLazyRoute(() => import('./components/LockTracePage')),
  },
]

const pluginMetadata = {
  menus: [
    {
      title: 'titles.jans_lock',
      icon: 'jans_lock',
      path: ROUTES.JANS_LOCK_BASE,
      children: PAGES.map(({ title, path }) => ({ title, path, ...READ_LOCK })),
    },
  ],
  routes: [
    ...PAGES.map(({ component, path }) => ({ component, path, ...READ_LOCK })),
    { component: PolicySourcePage, path: ROUTES.JANS_LOCK_POLICY_STORES_ADD, ...WRITE_LOCK },
    { component: PolicySourcePage, path: ROUTES.JANS_LOCK_POLICY_STORES_EDIT, ...WRITE_LOCK },
  ],
  reducers: [],
}

export default pluginMetadata
