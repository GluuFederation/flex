# Recipes

Short walkthroughs for common Admin UI tasks, each with the files involved and a skeleton to copy.

## Add a page inside an existing plugin

**Files:**

```text
plugins/<plugin>/components/YourPage.tsx
plugins/<plugin>/types/YourPageTypes.ts
plugins/<plugin>/components/hooks/useYourPageApi.ts   # if needed
```

**Steps:**

1. Add the route constant to `app/helpers/navigation.ts`:

   ```ts
   YOUR_PAGE: `${PLUGIN_BASE_PATHS.YOUR_PLUGIN}/your-page`,
   ```

   Edit and view pages take a function plus a `_TEMPLATE` path, as `USER_EDIT` / `USER_EDIT_TEMPLATE` do. Links call the function with the id, and the route registers the `_TEMPLATE` path.

2. Register in the plugin's `plugin-metadata.ts`. Add the page to the `children` of the plugin's existing parent menu, and add its route:

   ```ts
   import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'
   import { CEDAR_ACTIONS } from '@/cedarling/constants'
   import { ROUTES } from '@/helpers/navigation'
   import { createLazyRoute } from '@/utils/RouteLoader'

   const YourPage = createLazyRoute(() => import('./components/YourPage'))

   const pluginMetadata = {
     menus: [
       {
         title: 'menus.your_plugin',
         icon: 'your_plugin_icon',
         children: [
           {
             title: 'menus.your_page',
             path: ROUTES.YOUR_PAGE,
             action: CEDAR_ACTIONS.READ,
             resourceKey: ADMIN_UI_RESOURCES.YourResource,
           },
         ],
       },
     ],
     routes: [
       {
         component: YourPage,
         path: ROUTES.YOUR_PAGE,
         action: CEDAR_ACTIONS.READ,
         resourceKey: ADMIN_UI_RESOURCES.YourResource,
       },
     ],
   }

   export default pluginMetadata
   ```

   The parent menu and its other children already exist; only the new child and route are added. `plugins/admin/plugin-metadata.ts` has the nested shape, and `plugins/smtp/plugin-metadata.ts` has a single top-level menu with no children. Only top-level menus set an `icon`, and it must be a key in `MENU_ICON_MAP` (`app/routes/Apps/Gluu/GluuAppSidebar.tsx`). The same key must be in `SHEET_ICON_BY_KEY` (`app/components/MobileBottomNav/sheetIcons.tsx`) for phones, which `plugins/__tests__/mobileNavNames.test.ts` checks. The route's `action` must be listed for its `resourceKey` in `RESOURCE_ACTIONS` (`app/cedarling/constants/resourceCatalog.ts`), or `plugins/__tests__/pluginRouteAccess.test.ts` fails.

3. The router only renders the page when the route's `resourceKey` and `action` allow it (`RouteGuard`). Use `CEDAR_ACTIONS.WRITE` for add and edit routes, and add a separate view route with `READ` if read-only users should see the record. Inside the page, gate buttons and sections with `usePermission()`: see [Add an authorization check](#add-an-authorization-check).
4. The mobile bottom nav is built from the sidebar menus, filtered the same way (`useFilteredMenus`), so a new page needs no separate mobile entry. The Home and Auth Server tabs list their menu's children, the Users tab opens its page, and every other top-level menu appears under More (`app/components/MobileBottomNav/constants.ts`).
5. Add the `menus.your_page` key to **all four** `app/locales/{en,es,fr,pt}/translation.json`.
6. Add a sibling test under `plugins/<plugin>/__tests__/components/YourPage.test.tsx`: see [testing.md](./testing.md).

Wrap the page in `GluuPageContent` (`@/components`), set the header with `SetTitle(t('menus.your_page'))` from `Utils/SetTitle`, and gate the body with `GluuViewWrapper`: `canShow={canRead}` renders the children, `false` shows the missing permission message and `null` shows the loader. For a failed load, show `GluuLoadError` with `onRetry`.

## Add a new plugin

Copy a small plugin (`plugins/smtp/`) as a template, then register it in `plugins.config.json`. Avoid `plugins/scim/` as a template: it imports admin's `WebhookSlice`, which a new plugin shouldn't copy.

```json
{ "key": "my-feature", "metadataFile": "./my-feature/plugin-metadata" }
```

The entry's position in the array sets where its menu appears in the sidebar. Then:

- Add the plugin's base path to `PLUGIN_BASE_PATHS` and its page paths to `ROUTES` in `app/helpers/navigation.ts`.
- Add its resource with the allowed actions to `RESOURCE_ACTIONS` and add a Cedar policy for it. Without them `filterMenusByAuth` in `app/utils/menuFilters.ts` hides the menu and `RouteGuard` denies the route. See [Adding a new permission check](./cedarling.md#adding-a-new-permission-check).
- Add the `menus.*` keys for its menu titles to all four locale files.
- Add its pages to the mobile nav, as in step 4 of [Add a page inside an existing plugin](#add-a-page-inside-an-existing-plugin).
- Import its metadata into the `METADATA` map in `plugins/__tests__/pluginRouteAccess.test.ts` (the test fails until every configured plugin is listed). Add it to the `METADATA` list in `plugins/__tests__/mobileNavNames.test.ts` too, or its icon is not checked.

Add each page with the steps in [Add a page inside an existing plugin](#add-a-page-inside-an-existing-plugin). Run `npm start` and confirm the sidebar entry resolves.

> [!IMPORTANT]
> Don't refactor `plugins/PluginMenuResolver.ts`, `PluginReducersResolver.ts`, `PluginListenersResolver.ts`, or `plugins/internal/loadPluginMetadata.ts`. The metadata loader uses Vite's `import.meta.glob` to enumerate every plugin's `plugin-metadata.ts` eagerly; the three resolvers feed off it. Restructuring any of them breaks HMR and / or the plugin registration order.

## Call the Config API

New Config API calls use an Orval-generated hook. Hooks are named `use<OperationId>` after the spec's `operationId`. See [config-api.md](./config-api.md#generated-hooks).

```ts
import { useQueryClient } from '@tanstack/react-query'
import {
  useGetOauthOpenidClients,
  usePutOauthOpenidClient,
  getGetOauthOpenidClientsQueryKey,
} from 'JansConfigApi'

const queryClient = useQueryClient()
const { data, isLoading } = useGetOauthOpenidClients()

const { mutateAsync } = usePutOauthOpenidClient({
  mutation: {
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: getGetOauthOpenidClientsQueryKey() }),
  },
})
```

Rules:

- Always invalidate the matching query key on success. Otherwise the cache shows stale data.
- Use the generated `get<OperationId>QueryKey()`. Hand-written keys drift.
- After an upstream OpenAPI change, run `npm run api:orval`.

Nothing reports API errors for you. Show them with `dispatch(updateToast(true, 'error', getQueryErrorMessage(error, t('messages.error_in_loading'))))`, using `getQueryErrorMessage` from `@/utils/errorHandler`. Success messages use the same action with `'success'`. Don't add another toast or snackbar component.

## Add a list page

Use `GluuSearchToolbar` (`@/components/GluuSearchToolbar`) and `GluuTable` (`@/components/GluuTable`) with `usePaginationState()` from `@/utils/pagingUtils`. Pass `onPagingSizeSync` so the page size from Settings applies, and `loadFailed` and `onRetry` for a failed load. Give each row action a `kind` from `ROW_ACTION_KIND`, which fixes its order. The toolbar and `GluuTabs` remember their state per path, so don't add your own. A toolbar with `selectOptions` or `dateRange` is not remembered.

## Add a Redux slice and listener

> [!NOTE]
> Reach for Redux **only** for client / auth / session state. Server data goes through React Query.

**Files:**

```text
app/redux/features/yourSlice.ts
app/redux/features/types/yourSliceTypes.ts
app/redux/listeners/yourListener.ts    # if side effects needed
```

**Slice:**

```ts
import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import reducerRegistry from 'Redux/reducers/ReducerRegistry'
import type { YourSliceState, YourPreferencePayload } from './types/yourSliceTypes'

const initialState: YourSliceState = { preference: '' }

const yourSlice = createSlice({
  name: 'your',
  initialState,
  reducers: {
    setYourPreference: (state, action: PayloadAction<YourPreferencePayload>) => {
      state.preference = action.payload.preference
    },
  },
})

export const { setYourPreference } = yourSlice.actions
export default yourSlice.reducer
reducerRegistry.register('yourReducer', yourSlice.reducer)
```

**Listener:**

A listener runs client-only side effects such as a toast, a storage write or a session flag. It does not fetch server data.

```ts
import { STORAGE_KEYS } from '@/constants'
import { storage } from '@/utils/storage'
import { setYourPreference } from '../features/yourSlice'
import { updateToast } from '../features/toastSlice'
import type { AppDispatch } from '../hooks'
import { startAppListening } from './index'

export const setYourPreferenceEffect = (preference: string, dispatch: AppDispatch): void => {
  storage.set(STORAGE_KEYS.YOUR_KEY, preference)
  dispatch(updateToast(true, 'success'))
}

startAppListening({
  actionCreator: setYourPreference,
  effect: (action, { dispatch }) => {
    setYourPreferenceEffect(action.payload.preference, dispatch)
  },
})
```

The slice self-registers via `reducerRegistry.register(...)`, as `app/redux/features/toastSlice.ts` does. A host slice must also be imported into `appReducers` in `app/redux/reducers/index.ts`, with its state added to `CoreAppState` in `app/redux/types/index.ts`. Add a side-effect import of the listener file in `app/redux/store/index.ts`. `putConfigEffect` in `app/redux/listeners/authListener.ts` shows the exported-effect and `startAppListening` shape; copy the shape only, since it calls the backend. Test the effect as a plain function with a `jest.fn()` dispatch (see `app/redux/listeners/__tests__/authListener.test.ts`).

**Plugin slice:**

A plugin slice lives under `plugins/<plugin>/redux/` and registers through the plugin's `plugin-metadata.ts` instead of `appReducers` and the store imports. Add `reducers: [{ name: 'yourReducer', reducer }]` and `listeners: [setupYourListener]` to `pluginMetadata`, as `plugins/admin/plugin-metadata.ts` does for `webhookReducer` and `setupWebhookListener`. The slice exports its reducer with `export const { reducer } = yourSlice` (see `plugins/admin/redux/features/WebhookSlice.ts`). The listener file exports a setup function that receives `startListening`:

```ts
import type { AppStartListening } from '@/redux/listeners'
import { updateToast } from 'Redux/features/toastSlice'
import { setYourPreference } from '../features/YourSlice'

export const setupYourListener = (startListening: AppStartListening): void => {
  startListening({
    actionCreator: setYourPreference,
    effect: (_action, { dispatch }) => {
      dispatch(updateToast(true, 'success'))
    },
  })
}
```

`plugins/admin/redux/listeners/webhookListener.ts` follows this shape. Type the slice's state in the plugin section of `RootState` in `app/redux/types/index.ts`: `webhookReducer: WebhookSliceState` sits in `AdminPluginState`, which `RootState` includes as `Partial<...>`. A new plugin adds its own state type to that `Partial<...>`.

> [!WARNING]
> **Always import and dispatch the action creator.** Dispatching `{ type: 'your/setYourPreference' }` as a magic string leaves the exported action creator unused. knip flags it and the pre-commit hook blocks the commit.

## Add a form (Formik + Yup)

```ts
import * as Yup from 'yup'
import type { TFunction } from 'i18next'
import { REGEX_IDENTIFIER } from '@/utils/regex'

export const getYourValidationSchema = (t: TFunction) =>
  Yup.object({
    name: Yup.string()
      .matches(REGEX_IDENTIFIER, t('messages.script_name_pattern'))
      .required(t('messages.script_name_required')),
  })
```

Rules:

- Every regex literal in `app/utils/regex.ts` with `REGEX_` prefix. Never inline.
- Validation messages come from `t('...')` with a key that exists in the locale files, never English strings. Pass `t` into the schema factory, as `plugins/scripts/components/helper/validations.ts` does.
- Disable submit on `!dirty || isSubmitting` to avoid noop and double-submit writes.

Build fields with `GluuInputRow`, `GluuSelectRow` and `GluuToggleRow`, and the Back, Cancel and Apply bar with `GluuThemeFormFooter` (all in `app/routes/Apps/Gluu/`). Field help comes from `doc_category` and `doc_entry`, which read `documentation.<category>.<entry>` in the locale files. Without that key no help icon shows. Use `getFieldPlaceholder(t, labelKey)` from `@/utils/placeholderUtils` for placeholders.

There is no shared unsaved-changes guard, so in-app navigation discards edits without asking.

## Add an authorization check

Full version in [cedarling.md](./cedarling.md). Short form:

```ts
import { usePermission } from '@/cedarling/hooks/usePermission'
import { ADMIN_UI_RESOURCES } from '@/cedarling/utility'

const resourceId = ADMIN_UI_RESOURCES.YourFeature

const { canRead, canWrite, canDelete } = usePermission(resourceId)
```

Match the action to the operation: read for viewing, write for add and edit, delete for delete.

New resource → add it (with its allowed actions) to `RESOURCE_ACTIONS` in `app/cedarling/constants/resourceCatalog.ts` **and** the policy to the policy store served by the Config API. A missing policy returns "deny" with no error.

## Save or delete with confirmation

Confirm a write in `GluuCommitDialog`. It collects a message of 10 to 512 characters, which you use as the audit `message`. Pass an `onAccept(message)` that awaits the mutation. After success, invalidate the query, show a toast, trigger the feature webhook and write the audit record. The dialog only logs a failed `onAccept`, so show the error from the mutation's `onError`.

A write that can fire webhooks needs two things: pass its `adminUiFeatures` key (from `@/constants`) to the dialog, as `feature` on `GluuCommitDialog` or `webhookFeature` on `GluuWebhookCommitDialog`, and call `triggerWebhookForFeature(data, key)` from `@/utils/triggerWebhookForFeature` after the mutation succeeds. The dialog prop alone fires nothing. Add a new key to `FEATURE_MENUS` in `plugins/admin/components/Webhook/constants.ts` as well.

## Add an audit record

Full mechanism in [config-api.md](./config-api.md#audit-logging).

```ts
import { UPDATE, useAuditContext } from '@/audit'
import { logAuditUserAction } from 'Utils/AuditLogger'
import { AUDIT_RESOURCE } from '../helper'

const { userinfo, client_id } = useAuditContext()

const saveWithAudit = async (payload: YourPayload, userMessage: string): Promise<void> => {
  await mutateAsync({ data: payload })
  await logAuditUserAction({
    userinfo,
    client_id,
    action: UPDATE,
    resource: AUDIT_RESOURCE,
    message: userMessage,
    payload,
  })
}
```

`mutateAsync` is the `usePutOauthOpenidClient` mutation from [Call the Config API](#call-the-config-api). That is an update, so the action is `UPDATE`, as in `plugins/auth-server/components/OidcClients/hooks/useUpdateClient.ts`. `logAuditUserAction` builds the audit payload and posts it; `createSuccessAuditInit` only builds a payload and records nothing. `logAuditUserAction` does not redact anything, so strip secrets (passwords, client secrets, keys) first. See the redaction in `plugins/user-management/helper/utils.ts`.

`payload` must be a plain object. An array is silently dropped, so wrap patches, for example `{ requestBody: patches }`. When `payload` is an object, `extra`, `modifiedFields` and `performedOn` are ignored. `ip_address` as a parameter is not read. The call does not wait for the post, so pass `onError` to see failures.

Some features already have an audit hook: `useWebhookAudit` and `useAssetAudit` in `admin`, `useAcrAudit` in `auth-server`, `useCacheAudit` in `services`, and `useSchemaAuditLogger` in `user-claims`. Reuse one when it fits instead of hand-wiring.

## Add a constant

| Used in                    | Lives in                                                                                         |
| -------------------------- | ------------------------------------------------------------------------------------------------ |
| Multiple plugins or `app/` | `app/constants/<file>.ts` (re-exported via `index.ts`)                                           |
| One plugin only            | Plugin's `helper/constants.ts` (most common), `common/Constants.ts` or `components/constants.ts` |
| One component only         | Local `const`                                                                                    |

No inline magic strings. Storage keys, language codes, audit actions, status values, attribute names, date formats, route paths all go through constants.

## Update translations

Translation keys live in four locale files: `app/locales/en/translation.json` plus matching `es/`, `fr/`, and `pt/`. When you add or rename a key, add it to **all four files in the same commit**.

If you only update English, i18n silently falls back to the English value when the key is missing in another locale. The page still renders, so nothing visibly breaks in your testing. The first sign of the problem is a Spanish, French, or Portuguese user seeing English text where their language should be, which is easy to miss in review.

How to add a key:

1. Write the English value in `app/locales/en/translation.json`.
2. Add the same key to `app/locales/{es,fr,pt}/translation.json` at the **same key path**. If you don't speak the language, copy the English value and flag the key in the PR. A translator replaces it later.
3. When a key is translated, keep domain-specific terms (`SSA`, `OIDC client`, `Cedarling`, scope URLs, brand names) in English inside the translated sentence. Translating them produces awkward output that doesn't match the UI.
4. Open all four files side by side before committing and verify the same key exists in each.
