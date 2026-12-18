# Architecture

## Introduction

The Admin UI is a single-page React application that lets administrators configure a Janssen Auth Server. Internally it is organized as **two layers with a one-way dependency**:

- An **app host** under [`app/`](../app/): the platform every feature builds on. The host owns routing, state management, theming, internationalization, authentication, authorization, and a library of reusable UI primitives.
- **Plugins** under [`plugins/`](../plugins/): self-contained product features (OIDC clients, scopes, users, SCIM, FIDO, scripts, etc.). Each plugin lives in its own folder and registers itself with the host at startup.

A plugin can reach into the host (because the host provides shared services), but the host should not import from any plugin (because that would defeat the modular split), and plugins should not import from each other (because that would re-create the tight coupling the split is meant to prevent). This is the rule for all new code, and the rest of the architecture exists to support it. No lint rule enforces it, and existing code has exceptions. See [Import rules](#import-rules).

## System context

### Flow diagram

```mermaid
flowchart LR
  Browser["Browser<br/>Admin UI + Cedarling (WASM)"]
  Auth["Jans Auth Server<br/>(OIDC + PKCE)"]
  API["Jans Config API"]
  DB[("Persistence")]

  Browser -- "OIDC login" --> Auth
  Browser -- "POST /session (ujwt), then session cookie" --> API
  Auth -. "issues tokens" .-> Browser
  API <--> DB
  Auth <--> DB
```

### Explanation of the flow

The Admin UI is a pure client. The bundle that ships to the browser carries no secrets and no business data of its own. Everything the user sees comes from one of two server-side Janssen components, and everything the user changes is written back through them.

- The **Jans Auth Server** is the OIDC + PKCE identity provider. The browser redirects there to sign in (no client secret is shared with the browser. See [auth.md](./auth.md)), and the Auth Server returns OIDC tokens (`id_token`, `access_token`).
- The **Jans Config API** is the REST surface that owns every piece of configuration the Admin UI manages: OIDC clients, scopes, users, custom scripts, FIDO/SAML/SCIM/SMTP configuration, attributes, sessions, audit logs, and license metadata. It enforces authorization on every call. The Admin UI talks to it through generated hooks. The full pipeline is in [config-api.md](./config-api.md).
- **Persistence** is whatever store the Janssen install is wired to (an LDAP/RDBMS backend depending on deployment). Both the Auth Server and the Config API talk to it directly.

The browser holds this state after sign-in:

1. **OIDC tokens**: issued by the Auth Server after sign-in.
2. **The Admin UI session cookie**: created by calling `createAdminUiSession` (`POST /session`) on the Config API with the user's JWT (`ujwt`) and a short-lived `apiProtectionToken`. It is HttpOnly, so the app never reads it. This cookie is the only thing the Config API trusts: it checks it on every later request.
3. **The Cedarling WASM engine and its policy store**: the policy store is fetched once `POST /session` succeeds (`hasSession`), then Cedarling is initialized in the browser. Cedarling evaluates the tokens without verifying their signatures, so its decisions only shape what the UI shows. See [cedarling.md](./cedarling.md).

Cedarling decides what the UI shows, and the Config API enforces every call.

## Boot sequence

When the Admin UI loads, several things have to happen in order before the first route renders.

### Flow diagram

```mermaid
sequenceDiagram
    autonumber
    participant Browser as Browser
    participant Entry as app/index.tsx
    participant Store as Redux store
    participant QC as QueryClient
    participant App as App component
    participant Reducers as PluginReducersResolver
    participant Routes as PluginMenuResolver / processRoutes
    participant Listeners as PluginListenersResolver

    Browser->>Entry: load /admin/
    Entry->>Store: import store module: combine the registered reducers
    Store->>Reducers: process(): register every plugin's reducers
    Store->>Store: configureStore() with the listener middleware
    Store->>Listeners: process(startListening): register every plugin's listeners
    Entry->>Store: configStore(): reducer replacement + HMR
    Entry->>QC: new QueryClient(queryDefaults, retry: false)
    Entry->>Entry: clearLegacyAuthStorage(), startAtRoot()
    Entry->>App: render <Provider><QueryClientProvider><I18nextProvider><ThemeProvider><App/>
    App->>App: AppAuthProvider: license check (first load), sign-in, userinfo, role check
    App->>Routes: RoutedContent: processRoutes() loads plugin route definitions
    Routes-->>App: PluginRoute[]
    App->>App: render <Routes> with host + plugin routes
```

### Explanation of the flow

1. **Entry point** ([`app/index.tsx`](../app/index.tsx)) runs as the browser parses the JS bundle. Before rendering anything, it wires up the Redux store and the React Query client.
2. **Reducers** come from the reducer registry. Every slice registers itself with `reducerRegistry.register(...)` when its module is imported. `loadPluginMetadata` imports every plugin's `plugin-metadata.ts` eagerly through `import.meta.glob`, so plugin slices such as [`plugins/admin/redux/features/WebhookSlice.ts`](../plugins/admin/redux/features/WebhookSlice.ts) are already registered when the store module combines the root reducer. **`PluginReducersResolver.process()`** runs inside [`app/redux/store/index.ts`](../app/redux/store/index.ts) right after that: it iterates over [`admin-ui/plugins.config.json`](../plugins.config.json) and registers each plugin's `reducers` entries, deduplicated by name.
3. The Redux store is built at module load of [`app/redux/store/index.ts`](../app/redux/store/index.ts): the listener middleware is prepended onto the default middleware, the host's core listeners self-register via side-effect imports, and `PluginListenersResolver.process(startAppListening)` registers every plugin's listeners. `configStore()` (called from the entry point) then wires reducer replacement and HMR. All of this runs before `<App />` renders.
4. **`QueryClient`** is constructed with the project's default query options (defined in [`app/utils/queryUtils.ts`](../app/utils/queryUtils.ts)) and `retry: false`. It is provided via `QueryClientProvider` so every generated query and mutation hook in the app uses the same cache.
5. **Startup cleanup**: [`clearLegacyAuthStorage()`](../app/utils/legacyAuthStorage.ts) removes the `persist:root` state and AppAuth sign-in requests that older builds left in `localStorage`, and [`startAtRoot()`](../app/utils/startAtRoot.ts) starts every page load at `/admin/`, except `/admin/logout` so a sign-out can finish. Redux state is not persisted: auth state lives in memory, so a reload signs in again through the Auth Server session (see [auth.md](./auth.md)). Theme and language are restored from `localStorage` by `themeContext` and `i18n`.
6. **`<App />`** renders inside the Redux, React Query, i18next and theme providers. It mounts the router, and [`AuthenticatedRouteSelector`](../app/components/App/AuthenticatedRouteSelector.tsx) mounts [`AppAuthProvider`](../app/utils/AppAuthProvider.tsx). On the first load of a sign-in, `AppAuthProvider` fetches the API protection token and runs the license checks before it redirects to the Auth Server. On the callback load it runs OIDC sign-in, fetches `userinfo` and checks for a valid Admin UI role. `AppAuthProvider` renders its children only once that check passes (`showAdminUI`), so the license gate, sign-in and the role check happen before any plugin route exists. See [auth.md](./auth.md#tokens) for the load order.
7. **`processRoutes()`** runs when `RoutedContent` mounts. It collects the route definitions from each plugin's `plugin-metadata.ts` and stitches them into the React Router tree alongside the host's own routes. Each plugin route is wrapped in `RouteGuard`, which renders it only when the route's `resourceKey` and `action` are allowed (see [cedarling.md](./cedarling.md)). `/` redirects to the first menu path the user is allowed to open (`LandingRedirect` in [`app/routes/index.tsx`](../app/routes/index.tsx)), or to logout when there is none.

[`RouteGuard`](../app/routes/Pages/RouteGuard.tsx) denies a route that lacks `resourceKey` or `action`, and skips the check when `resourceKey` is `CEDARLING_BYPASS`. [`plugins/__tests__/pluginRouteAccess.test.ts`](../plugins/__tests__/pluginRouteAccess.test.ts) requires every plugin route to declare both, with the action listed for that resource in `RESOURCE_ACTIONS` ([`app/cedarling/constants/resourceCatalog.ts`](../app/cedarling/constants/resourceCatalog.ts)).

If a path in `plugins.config.json` has no matching metadata file, `loadPluginMetadata` logs via `logger.warn` and returns empty metadata. A metadata module that throws while it is imported is different: [`plugins/internal/loadPluginMetadata.ts`](../plugins/internal/loadPluginMetadata.ts) imports every `plugin-metadata` file eagerly through `import.meta.glob`, including unregistered ones such as `saml`, so the error breaks the whole bundle. The async menu/route resolution wraps each plugin in its own `try`/`catch`.

## Import rules

The host / plugin split is held together by three import rules for new code:

| From → To               | Allowed?                            |
| ----------------------- | ----------------------------------- |
| `plugin` → `app/`       | ✅ plugins build on the host        |
| `app/` → `plugin`       | ❌ host must not depend on a plugin |
| `plugin A` → `plugin B` | ❌ siblings stay independent        |

If a piece of code is used in exactly one plugin, it stays in that plugin. If two or more plugins need it, it moves up to `app/`. There is no shared-plugin location and no plugin-to-plugin import path. Adding either would let one feature's churn break another, which is exactly what the split is preventing. See [conventions.md](./conventions.md#imports) for the path aliases.

No lint rule enforces these rules, and existing code breaks them in places: about 13 host → plugin imports (for example [`app/hooks/useFilteredMenus.ts`](../app/hooks/useFilteredMenus.ts) and [`app/routes/Dashboards/DashboardPage.tsx`](../app/routes/Dashboards/DashboardPage.tsx)) and about 16 plugin → plugin imports (for example [`plugins/scim/components/ScimPage.tsx`](../plugins/scim/components/ScimPage.tsx) and [`plugins/user-management/components/UserEditPage.tsx`](../plugins/user-management/components/UserEditPage.tsx) importing admin's `WebhookSlice`). Don't add new ones. The plugin loader is the allowed host → plugin path: the host imports the `plugins/Plugin*Resolver.ts` files and `plugins/internal` from places such as [`app/redux/store/index.ts`](../app/redux/store/index.ts) and [`app/routes/index.tsx`](../app/routes/index.tsx).

## Inside `app/`: what each folder owns

| Folder                  | Purpose                                                                       |
| ----------------------- | ----------------------------------------------------------------------------- |
| `app/routes/`           | Top-level routes, layout shells, auth gates                                   |
| `app/redux/`            | Store, slices, listeners, hand-written axios calls (`api/`)                   |
| `app/cedarling/`        | Authorization client (see [cedarling.md](./cedarling.md))                     |
| `app/audit/`            | Audit action types and helpers                                                |
| `app/components/`       | Reusable UI primitives (`GluuTable`, `GluuButton`, `GluuBadge`, …)            |
| `app/routes/Apps/Gluu/` | Broader Gluu building blocks (`GluuLoader`, `GluuDialog`, …)                  |
| `app/constants/`        | Shared cross-cutting constants ([conventions.md](./conventions.md#constants)) |
| `app/helpers/`          | Navigation helpers                                                            |
| `app/utils/`            | Regex, logger, URL safety, query utils, dayjs utils, env detection            |
| `app/layout/`           | Layout shells                                                                 |
| `app/context/`          | React contexts (theme)                                                        |
| `app/hooks/`            | Host-level hooks (`useFilteredMenus`, `useIdleTimer`, `useChartTheme`, …)     |
| `app/images/`           | Logos, avatars, favicons, static art                                          |
| `app/types/`            | Ambient module declarations (`*.d.ts` for css, scss, images, yaml, vite env)  |
| `app/styles/`           | Global SCSS + font tokens ([styling.md](./styling.md))                        |
| `app/locales/`          | i18n JSON for `en`, `es`, `fr`, `pt`                                          |
| `app/i18n.ts`           | i18next bootstrap                                                             |

Two folders in `app/components/` hold shared chart code. [`GluuChart`](../app/components/GluuChart/index.ts) is the chart shell: card, legend, tooltip, axis ticks, zoom and full screen. The Dashboard, MAU, FIDO Metrics, Security Monitor and Auth Metrics charts all use it. [`GluuAuthMetrics`](../app/components/GluuAuthMetrics/index.ts) holds the authentication metrics hook, chart and helpers. The Dashboard uses it for its Authentication Activity and Authentications by ACR cards, and the Auth Metrics page under Auth Server uses it for its own charts.

## Inside `plugins/`: the features

Each plugin is a self-contained feature with a top-level `plugin-metadata.ts` (`.tsx` in `auth-server`) that registers the plugin's menus, routes, reducers, and listeners with the host. Folder layouts vary. Most plugins have `components/`, `helper/`, `types/` and `__tests__/`, and some add `hooks/` or `redux/`. `auth-server` also has `api/`, `common/`, `services/` and `utils/`, while `scripts` has only `components/` and tests.

| Plugin            | What it covers                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| `admin`           | Dashboard, health, license details, MAU, settings, security mapping and policy store, webhooks, assets, audit logs |
| `auth-server`     | OIDC clients, scopes, sessions, ACRs / auth methods, SSA, properties, logging, JSON viewer, Auth Metrics           |
| `fido`            | FIDO2 configuration, metrics, Security Monitor                                                                     |
| `jans-lock`       | Jans Lock configuration                                                                                            |
| `scim`            | SCIM configuration                                                                                                 |
| `scripts`         | Custom scripts (person auth, post-authn, introspection, …)                                                         |
| `services`        | Cache and Persistence pages                                                                                        |
| `smtp`            | SMTP configuration                                                                                                 |
| `user-claims`     | Attribute / claim definitions                                                                                      |
| `user-management` | Users, 2FA devices, user form/edit/list                                                                            |
| `saml`            | Dormant. Present in `plugins/` but not registered in `plugins.config.json`, so its menu never appears              |
| `internal`        | Type contracts shared with the plugin loader                                                                       |

Sidebar order comes from each menu entry's optional `PluginMenu.order`: `processMenus()` sorts the parent groups by it ascending, treating a missing value as `0`. No plugin sets `order` today, so every entry ties and the stable sort leaves the menus in the order their plugins appear in [`admin-ui/plugins.config.json`](../plugins.config.json).

Before the sidebar renders, [`app/utils/menuFilters.ts`](../app/utils/menuFilters.ts) filters the menus. The Lock, FIDO and SCIM menus are hidden unless that service reports `up` in the health check. The filter also maps the SAML menu path to `JANS_SERVICES.KEYCLOAK`, but that menu never reaches it while `saml` is unregistered. A menu item with an `action` is shown only when Cedarling allows it, an item with an `action` but no `resourceKey` is dropped with a warning, and an item with no `action` is always shown.

## The plugin loader

Three resolvers at the top of `plugins/` make the plugin system work. They are deliberately small and a little awkward. **Don't refactor them, or [`plugins/internal/loadPluginMetadata.ts`](../plugins/internal/loadPluginMetadata.ts)**. The resolvers read plugin metadata through `loadPluginMetadata.ts`, which calls Vite's `import.meta.glob`. That mechanism is sensitive to how the references are structured, and refactoring any of these files tends to break Hot Module Replacement (HMR).

- [`plugins/PluginMenuResolver.ts`](../plugins/PluginMenuResolver.ts): `processMenus()` collects every menu entry and sorts the parent groups by `order`. `processRoutes()` collects every plugin's route definitions without sorting them, returning a `PluginRoute[]` that the host's routing layer renders.
- [`plugins/PluginReducersResolver.ts`](../plugins/PluginReducersResolver.ts): `process()` iterates over every plugin's metadata synchronously, collects all reducers, deduplicates by `name`, and registers them into the host's reducer registry. It runs inside the store module after the root reducer is combined. Plugin slices are already in the registry by then because they self-register when their module is imported.
- [`plugins/PluginListenersResolver.ts`](../plugins/PluginListenersResolver.ts): `process(startListening)` walks every plugin's metadata and registers each plugin's `listeners` on the host listener middleware. It runs at store-module load (before `<App />` renders), not after App mounts. It has no return value.

Each plugin's `plugin-metadata.ts` exports a `default` object. The loader types the module as `PluginMetadataModule` from [`plugins/internal/types/PluginMetadataTypes.ts`](../plugins/internal/types/PluginMetadataTypes.ts):

```ts
export type PluginReducer = {
  name: string
  reducer: Reducer
}

export type PluginMetadataModule = {
  default?: {
    menus?: PluginMenu[]
    routes?: PluginRoute[]
    reducers?: PluginReducer[]
    listeners?: PluginListenerSetup[]
  }
}
```

Any subset of those keys is allowed. The resolvers tolerate missing keys via `?? []` or `|| []`.

## State management

The Admin UI uses **two coexisting state libraries**, and the split between them is intentional. They are not redundant. They own different things.

### Server state → React Query

Everything that comes from the Jans Config API (OIDC clients, scopes, sessions, ACRs, custom scripts, attributes, users, FIDO / SCIM / SMTP / SAML / Cache / Persistence configuration, properties, JSON-configuration, SSA, assets, stats / MAU / health, audit logs, agama projects, webhook execution, and so on) goes through TanStack React Query. The hooks are not hand-written. They are generated by Orval from the OpenAPI spec and named `use<OperationId>()` after each operation. A few older paths call the API directly; see [config-api.md](./config-api.md#introduction) for the list and [Regenerating the client](./config-api.md#regenerating-the-client) for how the generation works.

**Why React Query:** server data is shared across components and changes outside the browser's control. React Query gives us request dedup (the same hook called from three components fires one request), caching with stale-while-revalidate, and invalidation on mutation. None of that needs to be coded. It comes from the library.

**Rule:** if it's in the Config API, it goes through a generated hook. Never hand-roll a `fetch` or a direct axios call for server data.

### Client / auth state → Redux

Tokens, session flags, license status, toast notifications, Cedarling decisions and plugin-local UI workflow state exist only in the browser and live in Redux Toolkit slices. Theme and language are not in Redux: they live in React context and `localStorage`. The post-sign-in async flows (OAuth config, API protection token, session creation, license checks) are driven by listener middleware. OIDC sign-in itself runs in [`AppAuthProvider`](../app/utils/AppAuthProvider.tsx).

| Key in `state.*`                                  | What it holds                                               |
| ------------------------------------------------- | ----------------------------------------------------------- |
| `authReducer`                                     | OIDC config, tokens, `userinfo`, backend reachability flag  |
| `sessionReducer` &nbsp;¹                          | Landing path and the logout-requested flag                  |
| `licenseReducer`                                  | License validity, trial state, SSA upload, threshold checks |
| `cedarPermissions`                                | Cached Cedarling authorize decisions + policy-store bytes   |
| `logoutReducer`                                   | No state; its `logoutUser` action clears app storage        |
| `initReducer`                                     | Session-expired flag (`isSessionExpired`)                   |
| `toastReducer`                                    | Toast notifications shown across the app                    |
| _plugin-local_ (`webhookReducer`, `scopeReducer`) | UI / workflow state for that plugin                         |

¹ Defined in [`app/redux/features/sessionSlice.ts`](../app/redux/features/sessionSlice.ts). The slice's `name` is `session` but it is registered under the key `sessionReducer`. Grep the registry key, not the slice name.

**Why Redux for these:** most of them must be readable _outside_ React Query's lifecycle. Tokens need to be available to the axios mutator before any hook can fire. License status gates whether the app renders at all. None of these are server data, and trying to model them as queries adds friction without benefit.

**Redux is retained on purpose.** A common ask is whether the Redux side could be collapsed into React Query. The answer is no. The two libraries solve different problems, and the cost of maintaining both is lower than the cost of forcing one to do the other's job.

## Adding a new plugin

The full walkthrough is in [recipes.md](./recipes.md#add-a-new-plugin). Short version: copy `plugins/smtp/` as a template, add a `{ key, metadataFile }` entry to `plugins.config.json`, add the plugin's base path to `PLUGIN_BASE_PATHS` in [`app/helpers/navigation.ts`](../app/helpers/navigation.ts), and add its metadata to the `METADATA` map in [`plugins/__tests__/pluginRouteAccess.test.ts`](../plugins/__tests__/pluginRouteAccess.test.ts). Avoid `plugins/scim/` as a template: it imports admin's `WebhookSlice`, which new plugins shouldn't copy.

## Adding a constant

- Used in **exactly one plugin** → keep it in that plugin.
- Used in **two or more plugins**, or used by `app/` → move it to `app/constants/`.

Full rules in [conventions.md](./conventions.md#constants).
