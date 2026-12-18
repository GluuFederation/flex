# Talking to the Jans Config API

## Introduction

The Admin UI is a pure client. It stores nothing of its own. Everything it reads or writes (OIDC clients, scopes, users, custom scripts, FIDO / SAML / SCIM / SMTP configuration, attributes, sessions, audit logs, license metadata) lives in the **Jans Config API**, a Janssen project that exposes the configuration of the Auth Server over REST. Every page in the Admin UI is a view onto that API.

To talk to it, the Admin UI does not hand-write any HTTP code. Three things work together:

- **OpenAPI specs** published by the Config API and its plugins describe every endpoint.
- **[Orval](https://orval.dev/)** (a code generator) consumes those specs and emits typed TypeScript hooks (one set per operation) that internally call a shared **axios** instance.
- **[TanStack React Query](https://tanstack.com/query/latest)** wraps those hooks, providing request dedup, caching, and invalidation. Automatic retries are off: the shared `QueryClient` in [`app/index.tsx`](../app/index.tsx) sets `retry: false` for every query.

Generated hooks are the default for new code: a read looks like `const { data } = useIsLicenseActive()` and a write like `const mutation = useEditAdminuiConf()`, with no hand-rolled query key. If you find yourself writing a `fetch` or a manual `axios.post`, the answer is almost always to regenerate the client. A few existing paths call the API directly and are exceptions, not a pattern to copy:

- [`app/redux/api/backend-api.ts`](../app/redux/api/backend-api.ts): config, audit, policy store, session, API token and userinfo calls, through the second axios client in [`app/redux/api/axios.ts`](../app/redux/api/axios.ts).
- Direct `AXIOS_INSTANCE` calls in [`AgamaFlows.tsx`](../plugins/auth-server/components/Authentication/AgamaFlows/AgamaFlows.tsx), [`UserEditPage.tsx`](../plugins/user-management/components/UserEditPage.tsx), [`PasswordChangeModal.tsx`](../plugins/user-management/components/PasswordChangeModal.tsx), [`useSamlApi.ts`](../plugins/saml/components/hooks/useSamlApi.ts), [`useMetricsApi.ts`](../plugins/fido/shared/api/useMetricsApi.ts) and [`useFido2HealthStatus.ts`](../plugins/admin/components/Health/hooks/useFido2HealthStatus.ts).
- Hand-written `customInstance` requests in [`useAssetMutations.ts`](../plugins/admin/components/Assets/hooks/useAssetMutations.ts) and [`webhookListener.ts`](../plugins/admin/redux/listeners/webhookListener.ts).
- `fetch` to the Auth Server (not the Config API) in [`useSsaApi.ts`](../plugins/auth-server/components/Ssa/hooks/useSsaApi.ts).

## The data path

A single Config API request flows through the layers below. When something goes wrong, check them in order to find the one at fault.

### Flow diagram

```mermaid
sequenceDiagram
    autonumber
    participant Comp as React component
    participant Hook as Orval-generated hook
    participant RQ as React Query cache
    participant Mutator as customInstance (Orval mutator)
    participant Axios as AXIOS_INSTANCE
    participant API as Jans Config API

    Comp->>Hook: useGetOauthOpenidClients(params)
    Hook->>RQ: check cache by queryKey
    alt cache hit and fresh
        RQ-->>Hook: cached data
        Hook-->>Comp: data
    else miss or stale
        Hook->>Mutator: customInstance(config)
        Mutator->>Axios: AXIOS_INSTANCE.request(...)
        Axios->>API: HTTP request<br/>(session cookie or Bearer API token)
        API-->>Axios: response
        Axios-->>Mutator: { data }
        Mutator-->>Hook: data
        Hook->>RQ: write to cache
        Hook-->>Comp: data
    end
```

### Explanation of the flow

1. A component calls a generated hook. For example `useGetOauthOpenidClients({ limit: 10 })`.
2. The hook asks **React Query** for the cached entry for this `queryKey`. If the entry exists and is still considered fresh (within the configured `staleTime`), React Query returns it immediately and no network request happens. This is what makes the same hook safe to call from three different components on the same page. They all see one shared response.
3. On a cache miss, the hook calls **Orval's mutator function `customInstance`**, defined in [`admin-ui/orval/axiosInstance.ts`](../orval/axiosInstance.ts). React Query passes an abort signal in the request config, but `customInstance` then sets `signal: options?.signal`, which is normally undefined, so the signal is dropped. The cancel token it creates is only exposed as `promise.cancel`, which React Query v5 does not call. Requests are currently not aborted when the component unmounts.
4. **`customInstance` calls the shared axios instance `AXIOS_INSTANCE`.** The instance was created with the resolved base URL (see [Base URL resolution](#base-url-resolution)).
5. **The HTTP request reaches the Config API.** The request interceptor in [`orval/interceptors.ts`](../orval/interceptors.ts) sets `withCredentials` only when a session exists or can be attempted (issuer, user inum and user JWT are known). Then the browser sends the `admin_ui_session_id` cookie (set by `POST /session` during the auth bootstrap, see [auth.md](./auth.md#admin-ui-session)) and the Config API authenticates the caller off it. Before that point the interceptor sends `Authorization: Bearer <api token>` instead. Every request also carries `jans-client: admin-ui`, plus `issuer` and `User-inum` when they are known.
6. **The Config API responds.** A `401` is caught by the axios response interceptor in [`orval/interceptors.ts`](../orval/interceptors.ts), which calls `recoverAdminUiSession()` (re-mint the API token, re-create the session) and retries the request once, unless the user signed out in another tab since this tab signed in or the 401 is one a new session cannot fix. A scope denial is a 401 `Insufficient scopes!` that is returned to the caller (see [auth.md](./auth.md#401-vs-403)). The auth listener only handles follow-up side-effects. Every Config API `403` opens the session-expired modal through the same interceptor, and signing out from it runs the logout flow (see [auth.md](./auth.md#401-vs-403)).
7. **The data is written to the React Query cache** under its `queryKey` and returned to the component. The next call to the same hook anywhere in the app reuses this cache entry.

Mutations (`usePutOauthOpenidClient`, `useAddAdminuiRole`, etc.) follow the same path but skip the cache read and explicitly invalidate query keys on success. See [React Query conventions](#react-query-conventions).

## Where things live

- **axios instance + base URL**: [`admin-ui/orval/axiosInstance.ts`](../orval/axiosInstance.ts)
- **Orval generator config**: [`admin-ui/orval.config.ts`](../orval.config.ts)
- **OpenAPI merge config**: [`admin-ui/openapi-merge.json`](../openapi-merge.json)
- **Merged OpenAPI spec (generated)**: `admin-ui/configApiSpecs.yaml`
- **Generated client (do not edit)**: `admin-ui/jans_config_api_orval/src/`
- **Path alias**: `JansConfigApi` → `jans_config_api_orval/src/index`
- **Audit logging helpers**: [`admin-ui/app/audit/`](../app/audit/)
- **React Query defaults**: [`admin-ui/app/utils/queryUtils.ts`](../app/utils/queryUtils.ts)

The generated client lives under `jans_config_api_orval/` and is gitignored. Regenerate it locally with `npm run api:orval` (see below). Never hand-edit it. The next regeneration will silently overwrite your changes.

## Regenerating the client

Whenever the upstream Jans Config API OpenAPI specs change, the local client needs to be regenerated:

`orval` is pinned to `8.9.1` because 8.10.0 generates writes as queries, so keep the version exact. No lockfile is committed, which means a `^` range picks up new releases on the next install.

```bash
npm run api:orval
```

The script does six things, in order:

1. **Clean.** Deletes `admin-ui/jans_config_api_orval/` so stale generated files are not mixed with new ones.
2. **Merge.** Runs `openapi-merge-cli` using [`admin-ui/openapi-merge.json`](../openapi-merge.json). That config lists ten upstream OpenAPI YAMLs (the core Config API plus FIDO2, user-management, jans-admin-ui, jans-link, SCIM, kc-saml, kc-link, lock and metric plugins). They are merged into a single `admin-ui/configApiSpecs.yaml`. The inputs are raw GitHub URLs on the `main` branch of `JanssenProject/jans`, not a pinned release, so regeneration needs network access and can pull in endpoints that are not released yet.
3. **Generate.** Runs `orval --config ./orval.config.ts`. Orval reads the merged spec and emits typed hooks, query-key helpers, and schema types into `jans_config_api_orval/src/`.
4. **Fix enums.** Runs [`admin-ui/script/fix-orval-enums.ts`](../script/fix-orval-enums.ts) to patch the generated output. It escapes the closing quote inside the `KeyOps{value=...}` enum strings (`REGEX_ORVAL_KEYOPS_ENUM` in [`app/utils/regex.ts`](../app/utils/regex.ts)), sends the SAML `trustRelationship` and `identityProvider` multipart parts as JSON `Blob`s, and adds a `?? ''` fallback to the `loadServiceAssetBody` form-data append.
5. **Generate barrel.** Runs [`admin-ui/script/gen-orval-barrel.ts`](../script/gen-orval-barrel.ts) to build a single re-export entry point at `jans_config_api_orval/src/index.ts`. This is what the `JansConfigApi` alias resolves to.
6. **Verify mutations.** Runs [`admin-ui/script/verify-orval-mutations.ts`](../script/verify-orval-mutations.ts) to check that every POST, PUT, PATCH and DELETE endpoint got a `useMutation` hook and was not generated as `useQuery`. A write generated as a query fires on mount, which is how `DELETE /admin-ui/license/deleteConfig` once ran after login.

If any step fails, the script exits non-zero. Step 1 has already deleted `jans_config_api_orval/`, so a failed merge (for example with no network) leaves no client at all, and a later failure leaves a partial one. Fix the cause and re-run `npm run api:orval` before building.

## Generated hooks

Orval emits one set of exports per OpenAPI operation, named after its `operationId` in PascalCase. `is-license-active` becomes `useIsLicenseActive`, `edit-adminui-conf` becomes `useEditAdminuiConf`. There is no `Get`/`Put` prefix unless the operation id has one, so look the id up in the spec rather than guessing from the HTTP verb.

| Pattern                                                            | Purpose                                                                                                                |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `use<OperationId>`                                                 | Query hook for a GET (`useIsLicenseActive`), mutation hook for a write (`useAddAdminuiRole`, `useLicenseConfigDelete`) |
| `use<OperationId>Infinite`                                         | Infinite-query variant of each read hook (`useInfinite: true` in [`orval.config.ts`](../orval.config.ts))              |
| `get<OperationId>QueryKey`                                         | Query-key helper (use for `invalidateQueries`), e.g. `getIsLicenseActiveQueryKey`                                      |
| `get<OperationId>QueryOptions` / `get<OperationId>MutationOptions` | Option builders behind the hooks, for use with `queryClient` directly                                                  |
| `type <Schema>`                                                    | TypeScript types for each schema in the OpenAPI spec                                                                   |

Import them from the `JansConfigApi` alias. Never from the underlying generated paths, which can change between regenerations:

```ts
import {
  useGetOauthOpenidClients,
  usePutOauthOpenidClient,
  getGetOauthOpenidClientsQueryKey,
  getGetOauthOpenidClientsByInumQueryKey,
  type Client,
} from 'JansConfigApi'
```

Once imported, the hooks behave like any React Query hook. A read in a component looks like:

```ts
const { data, isLoading, error } = useGetOauthOpenidClients({ limit: 10 })
```

A mutation with cache invalidation looks like:

```ts
const queryClient = useQueryClient()
const mutation = usePutOauthOpenidClient({
  mutation: {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: getGetOauthOpenidClientsQueryKey() })
    },
  },
})
```

If a hook you need does not exist, the upstream OpenAPI spec is missing the operation. Fix it upstream and regenerate. **Do not hand-write a `fetch` or axios call** against the Config API in new code. The direct calls listed in the [Introduction](#introduction) predate this rule.

## Base URL resolution

The Admin UI ships a single production bundle that has to run unchanged on a developer's laptop, on a CI-deployed environment, and on a customer's installer VM. To make that work, the base URL is decided at boot through a three-step fallback chain in [`resolveConfigApiBaseUrl`](../app/utils/configApiBaseUrl.ts), which every caller shares:

1. **`window.configApiBaseUrl`**: set at runtime by `env-config.js` (see [Runtime env injection](#runtime-env-injection)). If this is set and does **not** look like an un-substituted `%(...)s` placeholder (matched by `REGEX_PYTHON_PLACEHOLDER`), it wins.
2. **`process.env.CONFIG_API_BASE_URL`**: baked in from `.env.<mode>` at build time by Vite. Used in dev and as a build-time default.
3. **The caller's fallback**: used when neither of the above is set. [`orval/axiosInstance.ts`](../orval/axiosInstance.ts) passes an empty string, so axios still constructs but requests go to the page's own origin, where there is no Config API, and fail.

Whichever value wins becomes the `baseURL` of the shared `AXIOS_INSTANCE`. Every generated hook calls through this same instance. The other two callers pass their own step-3 fallbacks: the second client in [`app/redux/api/axios.ts`](../app/redux/api/axios.ts) uses `http://localhost:8080`, and the Settings page uses `N/A`. When step 1 or step 2 supplies a URL, all three resolve to it and Settings shows exactly what the clients call; when neither does, each caller falls back to its own value and the `N/A` on screen no longer describes where requests go.

## Runtime env injection

The mechanism that puts the right `window.configApiBaseUrl` in the browser is a small script tag in `admin-ui/index.html`:

```html
<script src="/admin/env-config.js"></script>
```

`env-config.js` sets `window.configApiBaseUrl` (and a few sibling globals) before the main app bundle runs. The same `dist/` bundle is used in every environment. Only this one script differs. See [build-deploy.md](./build-deploy.md#runtime-env-injection) for who provides the file in each environment (installer, Docker, CI) and why its absence in dev is harmless.

## Audit logging

Every write through the Config API should produce an audit record. Components call `logAuditUserAction` from `Utils/AuditLogger` ([`app/utils/AuditLogger.ts`](../app/utils/AuditLogger.ts)) with the context from `useAuditContext` in `@/audit`. Listeners post with `postUserAction` from [`app/redux/api/backend-api.ts`](../app/redux/api/backend-api.ts). The helpers under [`admin-ui/app/audit/`](../app/audit/) keep audit payloads consistent across plugins:

- **`useAuditContext()`** and **`getCurrentAuditContext()`**: read `client_id`, `ip_address`, and `userinfo` from the auth slice. Use the hook in components and the plain function inside listeners and services where you can't call hooks.
- **`createSuccessAuditInit(context, options?)`**: builds a payload tagged `status: 'success'` and records nothing. Add the action, resource, and message, then post it with `postUserAction`.
- **Action constants** from `@/audit/UserActionType` (also re-exported from `@/audit`): `CREATE`, `UPDATE`, `DELETION`, `PATCH`, `FETCH`. Always use these constants. Never inline the string.
- **Resource constants** are split by ownership:
  - Host-wide ones (used by code outside any single plugin) live in `@/audit`, e.g. `API_USERS`, `API_LICENSE`.
  - Plugin-specific ones live under `plugins/<name>/redux/audit/Resources`. For example, `auth-server` exports `OIDC`, `SCOPE`, `SESSION`. A plugin owns its own resource names.

`payload` must be a plain object. An array is silently dropped, so wrap patches, for example `{ requestBody: patches }`. When `payload` is an object, `extra`, `modifiedFields` and `performedOn` are ignored. `ip_address` as a parameter is not read. The call does not wait for the post, so pass `onError` to see failures.

`logAuditUserAction` does not redact anything, so strip secrets (passwords, client secrets, keys) first. See the redaction in [`plugins/user-management/helper/utils.ts`](../plugins/user-management/helper/utils.ts). For a listener that posts with `postUserAction`, see [`app/redux/listeners/sessionListener.ts`](../app/redux/listeners/sessionListener.ts).

## React Query conventions

**Use the generated query-key helpers.** Every Orval query hook ships a corresponding `get<OperationId>QueryKey()` function. Use it instead of hand-writing the key:

```ts
queryClient.invalidateQueries({ queryKey: getGetOauthOpenidClientsQueryKey() })
```

Hand-written keys drift. The generated helpers stay in sync with the generated hooks.

**Use the default cache times.** `DEFAULT_STALE_TIME` and `DEFAULT_GC_TIME` are exported from [`app/utils/queryUtils.ts`](../app/utils/queryUtils.ts) and applied globally in [`app/index.tsx`](../app/index.tsx). Override them only when you have a specific reason. Most of the Admin UI runs fine on the defaults.

**Invalidate after mutations.** A mutation that updates server state should invalidate the queries that read that state. The standard pattern is an `onSuccess` callback calling `queryClient.invalidateQueries(...)`. When the response already carries the updated record, write it into that record's own query with `setQueryData` instead of refetching it, as [`useUpdateClient`](../plugins/auth-server/components/OidcClients/hooks/useUpdateClient.ts) does:

```ts
const mutation = usePutOauthOpenidClient({
  mutation: {
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: getGetOauthOpenidClientsQueryKey() })
      if (updated.inum) {
        queryClient.setQueryData(getGetOauthOpenidClientsByInumQueryKey(updated.inum), updated)
      }
    },
  },
})
```

This includes another feature's queries when the mutation changes its data. The Scopes pages show the clients linked to each scope, so creating, updating or deleting an OIDC client also calls `invalidateScopeQueries(queryClient)` from the Scopes feature. Scope data stays fresh for five minutes (`SCOPE_CACHE_CONFIG`), so without that call the Scopes pages could show old client links for up to five minutes after a client change.

**Keep query params and `select` stable.** React Query hashes a query key structurally, not by identity: `hashKey` serialises it with plain-object keys sorted, so params rebuilt inline on every render still hash to the same key. Equal params do not open a second cache entry and do not refetch. What identity costs you is repeated work per render. `select` is memoized against its own function identity, so a callback declared inline re-runs the transform every time a result is computed, even when the data has not changed. Memoize the params, memoize any `select` callback, and reuse a shared constant for the empty fallback so downstream `useMemo` dependencies stay stable:

```ts
const params = useMemo(() => buildStatParams(rangeStart, rangeEnd), [rangeStart, rangeEnd])
const select = useCallback(
  (data: JsonNode[]): MauStatEntry[] =>
    augmentMauData(transformApiResponse(data), rangeStart, rangeEnd),
  [rangeStart, rangeEnd],
)
const query = useGetStat(params, { query: { select } })
const data = query.data ?? EMPTY_DATA
```

[`useMauStats`](../plugins/admin/components/MAU/hooks/useMauStats.ts) and [`useClients`](../plugins/auth-server/components/OidcClients/hooks/useClients.ts) both follow this.

**Do not add new `fetch` or `axios` calls.** Code that bypasses the generated hooks loses caching, dedup and the typed client. A raw `fetch` also skips the interceptors in [`orval/interceptors.ts`](../orval/interceptors.ts), so it gets no auth headers, session cookie or 401 recovery. The existing exceptions are listed in the [Introduction](#introduction). If the upstream OpenAPI is missing an endpoint, fix it upstream and regenerate.

## Known API constraints

Quirks of the Config API that the generated client does not protect you from. Each one here cost a bug.

- **`/stat` rejects a same-month range.** Passing `start_month` and `end_month` with the same value returns 400. Send a single `month` instead. `buildStatParams` in [`plugins/admin/components/MAU/utils/statParams.ts`](../plugins/admin/components/MAU/utils/statParams.ts) encapsulates the rule, and `orderMonthRange` next to it swaps an inverted range, since the endpoint will not reorder it for you.
