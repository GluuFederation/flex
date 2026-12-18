# Access Control using Cedarling

## Introduction

The Admin UI never hard-codes who-can-do-what. Instead, every permission check goes through **Cedarling**: a [Cedar](https://www.cedarpolicy.com/) policy engine, provided by the Janssen Project, compiled to WebAssembly (WASM) and bundled into the app.

Three things make this design unusual:

- **Cedarling runs inside the browser.** The engine, the policies, and the user's tokens are all in memory in the same tab. There is no network round-trip to evaluate a permission.
- **Policies are data, not code.** The rules ("a user with role X can read resource Y") live in a JSON file called a **policy store**, loaded into Cedarling at startup. Changing who can do what is a policy-store edit, not a component change.
- **Cedarling is a UI-only gate.** It decides what the UI shows. The Jans Config API decides what the user can do and checks every call. Even when Cedarling says "yes", the Config API can refuse: a scope or permission denial comes back as 401 `Insufficient scopes!`, which goes to the caller with no modal.

The check itself is simple: every page that gates a button, an action, or a whole section calls `usePermission(resource)` and gets back `{ canRead, canWrite, canDelete }`. Every `(resource, action)` pair is evaluated once, right after Cedarling starts, while the sign-in tokens are still valid. Every later answer is a Redux cache read.

## Flow diagram

There are two distinct phases. Phase 1 happens once per session, right after sign-in. Phase 2 happens every time a guarded page mounts.

### Phase 1: Bootstrap

```mermaid
sequenceDiagram
    autonumber
    participant Auth as AppAuthProvider
    participant API as Jans Config API
    participant Redux as cedarPermissions slice
    participant Init as PermissionsPolicyInitializer
    participant Client as cedarlingClient
    participant Wasm as Cedarling WASM

    Auth->>API: fetchActivePolicyStoreBytes() once hasSession is true
    API-->>Auth: base64-encoded policy store
    Auth->>Redux: setPolicyStoreBytes(base64)
    Init->>Redux: watch (hasSession, policyStoreBytes, cedarlingLogType or off)
    Init->>Init: decode base64 → Uint8Array
    Init->>Init: merge cedarling-bootstrap-TBAC.json + log type → bootstrap config
    Init->>Client: initialize(bootstrap config, policy store bytes)
    Client->>Wasm: initWasm()
    Client->>Wasm: initFromArchiveBytes(config, bytes)
    Wasm-->>Client: Cedarling instance ready
    Init->>Redux: setCedarlingInitialized(true)
    Init->>Client: token_authorize for every (resource, action) via authorizeHelper(ALL_CEDAR_RESOURCE_SCOPES)
    Init->>Redux: setCedarlingPermission(key, decision) for each pair
```

### Phase 2: Per-page permission check

```mermaid
sequenceDiagram
    autonumber
    participant Page as Page (e.g. Clients list)
    participant Perm as usePermission(resource)
    participant Hook as useCedarling()
    participant Cache as cedarPermissions slice
    participant Client as cedarlingClient
    participant Wasm as Cedarling WASM

    Page->>Perm: usePermission(ADMIN_UI_RESOURCES.Clients)
    Perm->>Hook: authorizeHelper(CEDAR_RESOURCE_SCOPES[Clients]) in useEffect
    Hook->>Hook: dedupe entries by (resourceId, action)
    loop each unique (resource, action)
        Hook->>Cache: cached?
        alt cached
            Cache-->>Hook: boolean
        else not cached
            Hook->>Client: token_authorize({ tokens, action, resource })
            Client->>Wasm: authorizeMultiIssuer(JSON.stringify(request))
            Wasm-->>Client: { decision, request_id }
            Hook->>Cache: setCedarlingPermission(key, decision)
        end
    end
    Perm-->>Page: { canRead, canWrite, canDelete }
    Page->>Page: render the table or hide it
```

## Explanation of the flow

### Phase 1: Bootstrap

When the user finishes signing in, [`app/utils/AppAuthProvider.tsx`](../app/utils/AppAuthProvider.tsx) stores the tokens and starts the Admin UI session. Once `POST /session` succeeds and `hasSession` is `true`, it calls `fetchActivePolicyStoreBytes()` against the Jans Config API. The response is a base64-encoded blob containing the Cedar policies that describe who can do what. `AppAuthProvider` writes that blob into the [`cedarPermissions` slice](../app/redux/features/cedarPermissionsSlice.ts) (`setPolicyStoreBytes`).

`fetchActivePolicyStoreBytes()` in [`app/redux/api/backend-api.ts`](../app/redux/api/backend-api.ts) calls `GET /admin-ui/security/policyStore` with the `jansStatus=active` filter and takes the `policyStore` of the active entry. If that call fails or returns no usable archive, it calls the same endpoint again without the filter, the legacy shape, and reads its `responseBytes`. If the fetch fails or returns nothing, `AppAuthProvider` dispatches `setCedarFailedStatusAfterMaxTries` straight away, and the initializer's retry loop never starts.

[`app/components/App/PermissionsPolicyInitializer.tsx`](../app/components/App/PermissionsPolicyInitializer.tsx) is a render-less component mounted inside the signed-in layout by [`AuthenticatedRouteSelector`](../app/components/App/AuthenticatedRouteSelector.tsx), so it lives for the whole signed-in session and unmounts on `/logout`. It watches the Redux store and waits until two things are present at the same time:

- a session exists (`hasSession`)
- the policy store bytes have arrived (`policyStoreBytes` is non-empty)

It does not wait for a log type: when `cedarlingLogType` is not configured, or the Admin UI config has not loaded yet, it uses `off`. On the callback load the config and the policy store load in parallel once the session exists. If the bytes arrive first, Cedarling starts with `off` and is not re-initialized when the config lands. Once both are ready, it:

1. **Decodes** the base64 string into a `Uint8Array`.
2. **Merges the bootstrap config**: a static JSON file at [`app/cedarling/config/cedarling-bootstrap-TBAC.json`](../app/cedarling/config/cedarling-bootstrap-TBAC.json) gets combined with the runtime-configured log type to produce the full bootstrap configuration that Cedarling will initialize with. The log type comes from the Config API (`authReducer.config.cedarlingLogType`) and is one of the values in [`CEDARLING_LOG_TYPE`](../app/cedarling/constants/cedarlingConstants.ts): `off` (default, key `OFF`) or `std_out` (key `STD_OUT`). This step tells Cedarling _how_ to behave: application name, principal and authorization flags, JWT signature and status validation (both disabled), `CEDARLING_ID_TOKEN_TRUST_MODE` set to `"never"`, and log level and type. Turning off token validation is acceptable only because Cedarling decisions are a UI convenience and the Config API checks every call. The policy store tells it _what to enforce_. The same value also gates the Admin UI's own Cedarling console output through `cedarLogger`, see [Logging](#logging).
3. **Initializes Cedarling** by calling `cedarlingClient.initialize(bootstrap config, policy store bytes)`. [`cedarlingClient`](../app/cedarling/client/) is a thin singleton wrapper around the WASM module. Its `initialize` function loads the WASM binary (`initWasm()`) and asks the WASM module to construct a `Cedarling` instance from the bootstrap config and the policy store bytes (`initFromArchiveBytes`). The client guards against double-init using a promise singleton. If Phase 1 re-runs while initialization is mid-flight, the second call returns the in-progress promise instead of starting over.
4. **Marks Cedarling ready** with `setCedarlingInitialized(true)`. From this point on, any component can ask Cedarling for a decision.
5. **Evaluates every decision up front** by passing `ALL_CEDAR_RESOURCE_SCOPES` to `authorizeHelper`, which fills the cache for every `(resource, action)` pair. This has to happen while the tokens are fresh. The tokens are never refreshed after sign-in, and the access token and userinfo JWT can be short-lived. Cedarling rejects a token 60 seconds after its `exp`, drops it from the request and evaluates without it, so a pair first asked for later comes back `false`, with no error, and that `false` would stay cached until a reload. This is what made write and delete buttons disappear in [#3123](https://github.com/GluuFederation/flex/issues/3123). A pair whose call throws is not cached, so the initializer retries only those pairs, up to twice, after 1 and then 2 seconds, and stops if it unmounts.

If initialization fails, the initializer tries **10 times in total** (the first attempt plus 9 retries) **with a 1-second delay** between tries (both values are inline in [`PermissionsPolicyInitializer.tsx`](../app/components/App/PermissionsPolicyInitializer.tsx)). If it still fails after 10 attempts, it dispatches `setCedarFailedStatusAfterMaxTries`. A base64 decode failure is not retried and does not set that flag. With that flag set and Cedarling not initialized, the content area ([`app/routes/index.tsx`](../app/routes/index.tsx)) renders the generic missing-permission view and the sidebar ([`DefaultSidebar.tsx`](../app/layout/components/DefaultSidebar.tsx)) shows the `messages.missing_required_permission` text instead of the menu.

### Phase 2: Per-page permission check

The router checks the route before the page renders. [`RouteGuard`](../app/routes/Pages/RouteGuard.tsx) wraps every plugin route in [`app/routes/index.tsx`](../app/routes/index.tsx) and reads the `resourceKey` and `action` the route declares in its `plugin-metadata.ts`. A cached `true` renders the page. A cached `false` renders the "missing required permission" view, so typing the URL of a page the role cannot use no longer opens it. While no decision is cached it shows the loader and asks Cedarling for that pair; if that call fails without caching a decision, it shows the missing-permission view. `CEDARLING_BYPASS` routes always render, and a route that declares no permission never does. The dashboard and profile routes are not plugin routes and are not wrapped.

Take the OIDC Clients list page as a concrete example. The page calls [`usePermission(ADMIN_UI_RESOURCES.Clients)`](../app/cedarling/hooks/usePermission.ts) and gets back `{ canRead, canWrite, canDelete }`. Those three booleans decide whether the table renders and which action buttons appear.

`usePermission` does two things. On mount it looks up the resource's scope list in `CEDAR_RESOURCE_SCOPES` and passes it to `authorizeHelper` inside a `useEffect`. Normally the initializer has already cached every pair, so this is a cache read. It only reaches Cedarling for a pair that is not cached yet. On every render it reads the cached decisions back through `hasCedarReadPermission`, `hasCedarWritePermission`, and `hasCedarDeletePermission`, defaulting each to `false` when no decision exists yet.

Under the hood `usePermission` is built on [`useCedarling()`](../app/cedarling/hooks/useCedarling.ts), the lower-level hook that pulls the three tokens (`id_token`, `access_token`, `userinfo_token`) out of `authReducer`, reads the decision cache out of `cedarPermissions`, and returns `{ authorizeHelper, hasCedarReadPermission, hasCedarWritePermission, hasCedarDeletePermission }`. Each function is memoized with `useCallback`, but `authorizeHelper` gets a new identity when the tokens or the init state change, so effects that depend on it re-run then. Most components use `usePermission`. `useCedarling` is used directly by the sidebar menu filter, `PermissionsPolicyInitializer`, `RouteGuard` and [`useWebhookDialogAction`](../app/utils/hooks/useWebhookDialogAction.tsx).

**`authorizeHelper`** is the one entry point for asking Cedarling about decisions. It takes an array of `ResourceScopeEntry` objects (each shaped `{ action, resourceId }`), dedupes by `(resourceId, action)` so it fires exactly one WASM call per unique pair, and returns an `AuthorizationResult[]` aligned to the original input.

**Where do the scopes come from?** A single catalog, [`RESOURCE_ACTIONS`](../app/cedarling/constants/resourceCatalog.ts), declares the allowed actions per resource, for example `Clients: ['read', 'write', 'delete']`. Three things derive from it in [`app/cedarling/utility/resources.ts`](../app/cedarling/utility/resources.ts):

- `ADMIN_UI_RESOURCES`: the resource-id map, one key per resource.
- `CEDAR_RESOURCE_SCOPES`: for each resource, its action list turned into `{ action, resourceId }` entries, which is exactly what `authorizeHelper` consumes.
- `ALL_CEDAR_RESOURCE_SCOPES`: every entry of `CEDAR_RESOURCE_SCOPES` in one flat list, which the initializer evaluates right after Cedarling starts.

So adding a resource or changing its allowed actions is a single edit to `RESOURCE_ACTIONS`.

**What `authorizeHelper` does internally:**

1. **Dedupes by `(resourceId, action)`.** Repeated pairs in the input collapse to one underlying authorization, and the decision is reused for every matching entry. This is the "dedupe" loop in the diagram.
2. **For each unique pair**, the helper first checks the Redux cache. If a decision was already computed in this session, it is returned immediately and no WASM call happens. On a cache miss, the helper builds a `TokenAuthorizationRequest`:
   - All three tokens, mapped to Cedar entity types (`GluuFlexAdminUI::Access_token`, `::id_token`, `::Userinfo_token`).
   - The action, formatted as `GluuFlexAdminUI::Action::"read"` (or `"write"` / `"delete"`).
   - The resource, as a Cedar entity carrying the `resourceId`.

   The entity-type prefixes live in [`CEDARLING_CONSTANTS`](../app/cedarling/constants/cedarlingConstants.ts) and must stay in sync with the policy-store schema.

3. **Calls `cedarlingClient.token_authorize(request)`**, which serializes the request to JSON and hands it to `authorizeMultiIssuer`. The WASM boundary takes a string, not an object. The WASM evaluates the Cedar policies against the tokens, action, and resource, and returns `{ decision, request_id }`; the client frees the WASM result and passes both fields on. The decision is cached under the key `${resourceId}::${action}` ([`buildCedarPermissionKey`](../app/cedarling/utility/resources.ts)). A module-level `inFlightAuthorizations` map holds the pending call per key, so concurrent callers (the initializer, `RouteGuard`, menus, `usePermission`) asking for the same pair share one WASM call.

A failed authorization is not cached: the catch path shows a toast `Authorization error: <message>` (the message cut to its first 25 characters) and returns `false` for that call but skips the cache write, so a transient WASM or init error retries on the next check instead of sticking as a permanent denial.

After the first `usePermission` call on a page, every subsequent render costs nothing: no WASM, no network, just a cache hit.

Cedarling decides what the user can see and click, not what the user can do. The Config API checks every call. When it denies a call for a missing scope, it returns 401 `Insufficient scopes!`, which is not retried and goes to the caller with no modal. A 403 opens the session-expired modal ([`GluuTimeoutModal`](../app/routes/Apps/Gluu/GluuTimeoutModal.tsx)) through [`installInterceptors`](../orval/interceptors.ts). See [401 vs 403](./auth.md#401-vs-403). Cached decisions stay.

## Logging

Cedarling produces two streams of console output, and one switch controls both.

**The switch** is `cedarlingLogType` on the Admin UI configuration (`off` or `std_out`, from [`CEDARLING_LOG_TYPE`](../app/cedarling/constants/cedarlingConstants.ts)). Two UI surfaces write it: the "Cedarling Log enabled?" field on the Settings page, and the "Cedarling logs?" toggle in the profile dropdown ([`useCedarlingLogToggle`](../app/utils/hooks/useCedarlingLogToggle.ts)). Both read and write the same Config API resource through the generated `useGetAdminuiConf` / `useEditAdminuiConf` hooks, and both invalidate `getGetAdminuiConfQueryKey()` after a write, so the two stay in step. `cedarlingLogType` is shared Admin UI configuration, so flipping it changes it for every admin.

**The two streams:**

1. **The WASM engine's own logs.** The switch value is passed into the bootstrap config as `CEDARLING_LOG_TYPE`. This is read once, when Cedarling initializes, so changing it mid-session has no effect until the next sign-in. That is what the "Please re-login to view the cedarling changes" toast refers to. The engine's log level is fixed at `CEDARLING_LOG_LEVEL` `"DEBUG"` in the bootstrap and ignores `gluu.logLevel`.
2. **The Admin UI's own Cedarling lines**: initialization, authorization decisions, skipped checks. These go through [`cedarLogger`](../app/cedarling/utility/cedarLogger.ts), never `logger` directly. For `trace` through `warn` it applies two gates in series: if the switch is not `std_out` nothing is emitted at all; otherwise the call is handed to `logger`, where the usual `gluu.logLevel` threshold decides. Unlike the engine stream, this one reacts immediately, with no re-login needed.

`cedarLogger.error` always logs, whatever the switch says, so genuine failures still reach the console and appear in support reports when the switch is off.

Once the switch is on, the level decides what is visible. At the default `INFO` that is the initialization line plus anything that actually failed; individual authorization decisions need `DEBUG` or `TRACE`:

| Event                                                     | Level   |
| --------------------------------------------------------- | ------- |
| Cedarling initialized successfully                        | `info`  |
| Authorization denied (live decision)                      | `debug` |
| Authorization allowed (live decision)                     | `trace` |
| Decision served from the cache                            | `trace` |
| Check skipped: not initialized, no tokens, no resource id | `debug` |
| Initialization retry failed                               | `warn`  |
| WASM init failed, authorization threw                     | `error` |

## Where the code lives

```text
app/cedarling/
├── client/          # cedarlingClient: WASM wrapper, init promise singleton
├── config/          # cedarling-bootstrap-TBAC.json
├── constants/       # RESOURCE_ACTIONS, CEDAR_ACTIONS, CEDARLING_BYPASS (resourceCatalog)
│                    # CEDARLING_CONSTANTS, CEDARLING_LOG_TYPE (cedarlingConstants)
├── hooks/           # useCedarling (low-level), usePermission (per-resource)
├── types/           # cedarTypes: CedarAction, AdminUiFeatureResource, ResourceScopeEntry, …
└── utility/         # ADMIN_UI_RESOURCES, CEDAR_RESOURCE_SCOPES, buildCedarPermissionKey (resources)
                     # cedarLogger: toggle-aware logging wrapper

app/redux/features/cedarPermissionsSlice.ts
                     # decision cache, policy-store bytes, init state, failed-after-max-tries flag
                     # (the retry counter is a useRef in the initializer)

app/components/App/PermissionsPolicyInitializer.tsx
                     # render-less component, owns Phase 1 bootstrap

app/utils/AppAuthProvider.tsx
                     # fetches the policy store after sign-in
```

The policy store is not bundled with the UI. Once the Admin UI session exists, `AppAuthProvider` fetches it from the Config API and initializes Cedarling with it, so policies can change without rebuilding the UI.

The `app/cedarling` module follows a one-way layering: `constants` ← `types` ← `utility` / `hooks`. Import from leaf paths (`@/cedarling/hooks/usePermission`, `@/cedarling/constants`, `@/cedarling/utility`, `@/cedarling/types`). The top-level `@/cedarling` barrel is blocked by `no-restricted-imports` in app and plugin code to keep Fast Refresh boundaries intact. Tests, `app/cedarling` itself, `plugins/**/plugin-metadata.ts(x)` and [`app/utils/RouteLoader.tsx`](../app/utils/RouteLoader.tsx) are exempt ([`eslint.config.cjs`](../eslint.config.cjs)).

## How to use it

To gate a button, a table, or a whole page on a Cedar permission, two things must be in place:

1. The resource must exist in [`RESOURCE_ACTIONS`](../app/cedarling/constants/resourceCatalog.ts) with the actions it supports. `ADMIN_UI_RESOURCES` and `CEDAR_RESOURCE_SCOPES` derive from it.
2. The matching Cedar policy must exist in the policy store served by the Config API (otherwise the answer is always "deny").

Then in the component:

```tsx
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
import GluuViewWrapper from 'Routes/Apps/Gluu/GluuViewWrapper'

const resourceId = ADMIN_UI_RESOURCES.Clients

const ClientListPage = () => {
  const { canRead, canWrite, canDelete } = usePermission(resourceId)

  return (
    <GluuViewWrapper canShow={canRead}>
      <ClientsTable />
      {canWrite && <AddClientButton />}
      {canDelete && <DeleteAction />}
    </GluuViewWrapper>
  )
}
```

`usePermission` runs the authorization in its own `useEffect`, so the component never calls `authorizeHelper` directly.

Rules:

- Match the action to the operation: read for viewing, write for add and edit, delete for delete. Gate the destination page and its confirm dialog on the same action as the button that opens them.
- Import the resource id from `ADMIN_UI_RESOURCES`. Never inline `'Clients'`: typos compile but always evaluate to `false`.
- Use `CEDAR_ACTIONS.READ` / `WRITE` / `DELETE`, never the bare strings.
- Use leaf import paths, not the top `@/cedarling` barrel.

## Adding a new permission check

1. Add the resource and its allowed actions to [`RESOURCE_ACTIONS`](../app/cedarling/constants/resourceCatalog.ts):

   ```ts
   export const RESOURCE_ACTIONS = {
     Lock: ['read', 'write'],
     MyNewFeature: ['read', 'write'],
   } as const satisfies Record<
     string,
     readonly (typeof CEDAR_ACTIONS)[keyof typeof CEDAR_ACTIONS][]
   >
   ```

   `ADMIN_UI_RESOURCES.MyNewFeature` and `CEDAR_RESOURCE_SCOPES[MyNewFeature]` are derived automatically. Every action a component reads through `usePermission` (and every action used on a sidebar entry) must be listed here, otherwise that decision is always `false`.

2. Add the Cedar policy to the policy store served by the Config API. In the UI, open Home → Security → Policy Management (`menus.securityDropdown.policyStoreHistory`) and upload the archive through Cedarling Configuration from there. The policy must target the action `GluuFlexAdminUI::Action::"<action>"` and a resource of type `GluuFlexAdminUIResources::Features` whose id is the resource key, for example `MyNewFeature` (see [`cedarlingConstants.ts`](../app/cedarling/constants/cedarlingConstants.ts)). A missing policy returns "deny" with no obvious error. This policy, from the [Admin UI access-control guide](../../docs/admin/admin-ui/access-control.md), gives the `auditor` role read, write and delete on `Clients`:

   ```cedar
   @id("AuditorCanManageClients")
   permit (
     principal,
     action in [GluuFlexAdminUI::Action::"read",
     GluuFlexAdminUI::Action::"write",
     GluuFlexAdminUI::Action::"delete"],
     resource in GluuFlexAdminUIResources::Features::"Clients"
   )
   when {
       context has tokens.gluuflexadminui_userinfo_token &&
       context.tokens.gluuflexadminui_userinfo_token.hasTag("jansAdminUIRole") &&
       context.tokens.gluuflexadminui_userinfo_token.getTag("jansAdminUIRole").contains("auditor")
   };
   ```

   The Config API maps policies to OAuth scopes with regular expressions, not a Cedar parser, so keep this shape: one role in the `contains("…")` condition and one `resource in …` target per policy. A policy without the role condition is skipped. To grant one role several features, write one policy per feature; policies for the same role add up.

3. Declare `resourceKey` and `action` on the page's route in `plugin-metadata.ts`; `RouteGuard` enforces them. Use `write` for add and edit routes. A page that also shows a record read-only needs its own view route with `read`, as clients, scopes, scripts, claims, users, webhooks and assets have, because read-only users cannot open the edit route. `ROUTES.ADMIN_POLICIES_CREATE` (Cedarling Configuration) declares `read` because the page also shows read-only content, and it gates the upload on `write`.

4. Gate the component with `usePermission(ADMIN_UI_RESOURCES.MyNewFeature)` as shown above.

5. Verify in the browser. Sign in as a user with the role that should have access and confirm the page renders. Sign in as a user without it and confirm the page is gated.

## The `CEDARLING_BYPASS` sentinel

`CEDARLING_BYPASS` (`'CEDARLING_BYPASS'`, exported from [`app/cedarling/constants/resourceCatalog.ts`](../app/cedarling/constants/resourceCatalog.ts)) is a **production sentinel**, not a debug switch. Use it as the `resourceKey` on a menu item or route whose visibility should not depend on a Cedar decision. The sidebar's menu filter in [`app/utils/menuFilters.ts`](../app/utils/menuFilters.ts) and the router's `RouteGuard` recognize this exact value and skip the permission check, so the item and its page always render:

```ts
if (item.resourceKey === CEDARLING_BYPASS) {
  return item
}
```

Real production usage in [`plugins/admin/plugin-metadata.ts`](../plugins/admin/plugin-metadata.ts) (the Health menu, for example):

```ts
{
  title: 'menus.health',
  path: ROUTES.ADMIN_HEALTH,
  action: CEDAR_ACTIONS.READ,
  resourceKey: CEDARLING_BYPASS,
}
```

Reach for it deliberately, only for menu entries or routes that should always render regardless of role. The default for every other entry must remain an `ADMIN_UI_RESOURCES.<Name>` resource id.

## Policy-store management

[GluuFederation/flex#2985](https://github.com/GluuFederation/flex/issues/2985) adds screens for
managing policy stores: upload with comments, a Policy Store History table (activate / download /
delete), and an in-browser `.cjar` Archive Explorer. Multiple policy stores are persisted in the
`adminUIPolicyStore` table and exactly one row carries `jansStatus = 'active'` at a time. That
active store is the one Phase 1 above loads into Cedarling at sign-in.

### API surface

The endpoints are generated by orval from the
[admin-ui plugin swagger](https://github.com/JanssenProject/jans/blob/main/jans-config-api/plugins/docs/jans-admin-ui-plugin-swagger.yaml):

| Generated hook                | Method / path                                                                                                           |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `useGetAdminuiPolicyStore`    | `GET /admin-ui/security/policyStore` (paged: `limit`, `startIndex`, `pattern`, `sortBy`, `sortOrder`, `fieldValuePair`) |
| `useCreateAdminuiPolicyStore` | `POST /admin-ui/security/policyStore` (JSON, base64 `policyStore`)                                                      |
| `useEditAdminuiPolicyStore`   | `PUT /admin-ui/security/policyStore/{inum}`                                                                             |
| `useDeleteAdminuiPolicyStore` | `DELETE /admin-ui/security/policyStore/{inum}`                                                                          |
| `useSyncRoleToScopesMappings` | `POST /admin-ui/security/syncRoleScopesMapping`                                                                         |

Two upstream quirks to be aware of:

- **The `GET` response shape is ambiguous in the spec.** It declares `type: array` (so orval types
  it `AdminUIPolicyStore[]`) but its own example returns a paged envelope
  `{ start, totalEntriesCount, entriesCount, entries }`. Our data layer normalizes both shapes;
  the spec should be fixed upstream.
- **`Security` has no `delete` action.** [`resourceCatalog.ts`](../app/cedarling/constants/resourceCatalog.ts)
  declares `Security: ['read', 'write']`, so the history page shows Delete and Set active to users
  with `write` on `Security`. It never reads `canDelete`.

### Screens

| Screen                  | Route                                                                                          | What it does                                                                                                                                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cedarling Configuration | `ROUTES.ADMIN_POLICIES_CREATE`                                                                 | Uploads a `.cjar`. The confirm step is `GluuCommitDialog`, so every upload carries comments and fires the `policy_store_edit` webhook.                                                                 |
| Policy Store History    | `ROUTES.ADMIN_POLICIES_LIST`                                                                   | Lists every store (filename, status, uploaded, size, by, comments) with Open / Download / Set active / Delete. Sorted newest-first, because the list endpoint's own default is `inum` (a random uuid). |
| Archive Explorer        | `ROUTES.ADMIN_POLICIES_VIEW_TEMPLATE` (read) and `ROUTES.ADMIN_POLICIES_EDIT_TEMPLATE` (write) | Split-pane `.cjar` browser: tree left, Ace editor right. View, edit, add and delete files, then download the repacked archive.                                                                         |

Two invariants the history screen enforces, both from the ticket: the active store can be neither
deleted nor re-activated, so exactly one store is always live.

Archives are read and written by [`app/utils/cjarArchive.ts`](../app/utils/cjarArchive.ts), which
parses the zip container directly and delegates DEFLATE to the platform's `DecompressionStream` /
`CompressionStream`. That avoids adding a zip dependency; the cost is that `readArchive` and
`writeArchive` are async, and a browser without those constructors can read stored entries but not
compressed ones.
