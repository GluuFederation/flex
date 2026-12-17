# Authentication

## Introduction

Authentication answers one question: **who is the user sitting in front of the browser?** The Admin UI gets the answer by signing the user in to the **Jans Auth Server** using **OAuth 2.0 / OpenID Connect with PKCE**. The flow is driven by [`@openid/appauth`](https://www.npmjs.com/package/@openid/appauth) (AppAuth-JS): the UI never sees a client secret.

Out of scope here:

- **What the UI shows**: decided by Cedarling at the page boundary, see [cedarling.md](./cedarling.md). **What the user can do** is decided by the Config API, which checks every call.
- **The Config API call itself**: how the session cookie reaches outgoing requests is covered in [config-api.md](./config-api.md). This doc covers how the session is _established_.

## Where the code lives

- **OIDC sign-in**: [`app/utils/AppAuthProvider.tsx`](../app/utils/AppAuthProvider.tsx), [`app/utils/TokenController.ts`](../app/utils/TokenController.ts), [`app/utils/urlSecurity.ts`](../app/utils/urlSecurity.ts)
- **Auth state**: [`app/redux/features/authSlice.ts`](../app/redux/features/authSlice.ts), [`app/redux/listeners/authListener.ts`](../app/redux/listeners/authListener.ts)
- **License flow**: [`app/redux/features/licenseSlice.ts`](../app/redux/features/licenseSlice.ts), [`app/redux/listeners/licenseListener.ts`](../app/redux/listeners/licenseListener.ts)
- **Idle timeout**: [`app/routes/Apps/Gluu/GluuSessionTimeout.tsx`](../app/routes/Apps/Gluu/GluuSessionTimeout.tsx), [`app/hooks/useIdleTimer/useIdleTimer.ts`](../app/hooks/useIdleTimer/useIdleTimer.ts)
- **Logout**: [`app/routes/Pages/ByeBye.tsx`](../app/routes/Pages/ByeBye.tsx), [`app/redux/listeners/authListener.ts`](../app/redux/listeners/authListener.ts), [`app/redux/listeners/sessionListener.ts`](../app/redux/listeners/sessionListener.ts)
- **Startup and tabs**: [`app/utils/startAtRoot.ts`](../app/utils/startAtRoot.ts), [`app/utils/legacyAuthStorage.ts`](../app/utils/legacyAuthStorage.ts), [`app/utils/authSync.ts`](../app/utils/authSync.ts), [`app/utils/forceLogin.ts`](../app/utils/forceLogin.ts)
- **Storage keys**: [`app/constants/storageKeys.ts`](../app/constants/storageKeys.ts), see [Storage keys](#storage-keys)

## OAuth / PKCE sign-in

### Flow diagram

```mermaid
sequenceDiagram
    autonumber
    participant Browser as Browser (Admin UI)
    participant Provider as AppAuthProvider
    participant Jans as Jans Auth Server
    participant Redux as authReducer

    Browser->>Provider: visit /admin/ (no session)
    Provider->>Redux: dispatch checkLicenseConfigValid() then checkLicensePresent()
    Provider->>Provider: build AuthorizationRequest<br/>(code_challenge from PKCE verifier, only once license is valid)
    Provider->>Jans: redirect → /authorize?code_challenge=…
    Jans-->>Browser: user authenticates on Jans
    Jans->>Provider: redirect back with ?code=…
    Provider->>Jans: POST /token (code + code_verifier)
    Jans-->>Provider: id_token, access_token
    Provider->>Jans: GET /userinfo (access_token)
    Jans-->>Provider: userinfo JWT
    Provider->>Provider: decode userinfo JWT → userinfo
    Provider->>Redux: dispatch getUserInfoResponse (userinfo + tokens)
```

### Explanation of the flow

The browser opens the Admin UI at `/admin/`. [`app/utils/AppAuthProvider.tsx`](../app/utils/AppAuthProvider.tsx) mounts and checks whether a valid session already exists in [`authReducer`](../app/redux/features/authSlice.ts). If not, it begins an **OAuth Authorization Code flow with PKCE**.

**PKCE** replaces the client secret. The browser generates a random secret called a **code verifier**, hashes it into a **code challenge**, and sends only the challenge with the redirect to the auth server. The auth server stores the challenge against this login attempt. When the browser later exchanges its authorization code for tokens, it sends the original verifier. The server hashes it and compares to the stored challenge. This proves the same browser that started the login is finishing it, without the Admin UI ever needing to hold a client secret.

AppAuth uses PKCE only in a secure context (`https` or `localhost`). Without `crypto.subtle` it cannot derive the challenge and silently sends the request without PKCE (`setupCodeVerifier` in `node_modules/@openid/appauth/built/authorization_request.js`).

The browser is redirected to the Jans Auth Server's `/authorize` endpoint. The user signs in there. Jans redirects back to the registered redirect URI with `?code=…&state=…`. A standard install registers `https://<host>/admin`, so the callback lands on the app's base path, which [`startAtRoot`](../app/utils/startAtRoot.ts) leaves as it is.

`AppAuthProvider` sees the `code` in the URL and exchanges it for tokens by POSTing to the auth server's `/token` endpoint with `grant_type=authorization_code`, the code, and the original code verifier. No client secret is involved.

The response carries an `id_token` (proof of identity, signed JWT) and an `access_token` (for the UI's own scopes). `AppAuthProvider` then calls the auth server's `/userinfo` endpoint with the access token, which returns the user profile as a signed JWT. It decodes that JWT with `decodeJwt` from [`app/utils/jwtDecode.ts`](../app/utils/jwtDecode.ts) (`userinfo`: email, name, `jansAdminUIRole`, etc.) and dispatches `getUserInfoResponse` with the tokens and decoded userinfo into [`authSlice`](../app/redux/features/authSlice.ts).

Once the userinfo and tokens are in Redux and the user has a valid `jansAdminUIRole`, the provider dispatches `getAPIAccessToken(userinfo_jwt)` to create the server-side Admin UI session. The license was verified on the load before the redirect: `checkLicenseConfigValid()` then `checkLicensePresent()` run first and gate the `/authorize` redirect. The callback load skips both license checks when the issuer is already saved. The user is signed in to the auth server, but the Admin UI is not usable until that session exists.

## Admin-UI session

### Why it exists

OIDC sign-in alone does **not** let the UI talk to the Config API. The Config API authenticates every regular request through a **session cookie**. The cookie proves the server accepted a valid userinfo JWT (`ujwt`) when the session was created. `createAdminUiSession` is what mints that cookie on the server side.

### Flow diagram

```mermaid
sequenceDiagram
    autonumber
    participant Listener as auth listener
    participant API as Jans Config API
    participant Orval as Orval client

    Listener->>Listener: ensureApiToken(dispatch, { required: true })
    opt no cached token, or it expires within 30 s
        Listener->>API: fetchApiTokenWithDefaultScopes()
        API-->>Listener: { access_token, scopes, issuer }
        Listener->>Orval: setApiToken(access_token)
    end
    Listener->>API: POST /session { ujwt } (Bearer access_token, withCredentials: true)
    API-->>Listener: Set-Cookie: admin_ui_session_id=…
    Listener->>Listener: createAdminUiSessionResponse(success: true)
```

### Explanation of the flow

The flow is driven by [`app/redux/listeners/authListener.ts`](../app/redux/listeners/authListener.ts). After the OAuth/PKCE step writes the user info into Redux, `AppAuthProvider` dispatches `getAPIAccessToken`. The listener calls `ensureApiToken(dispatch, { required: true })` from [`app/redux/api/apiToken.ts`](../app/redux/api/apiToken.ts). It reuses the cached token until 30 seconds before its `exp`. Otherwise it mints a new one with `fetchApiTokenWithDefaultScopes()`, which returns an `access_token` along with side values (`issuer` and the requested scopes), and dispatches `setApiDefaultToken` and `setBackendStatus`. Separately, the `getOAuth2Config` listener calls `fetchServerConfiguration()` and dispatches the result (including `postLogoutRedirectUri`) into `authReducer.config`. On the first load, `checkAdminuiLicenseConfigWorker` in [`licenseListener.ts`](../app/redux/listeners/licenseListener.ts) dispatches `getOAuth2Config` right after it mints the token. That config supplies the `clientId`, `redirectUrl`, `scope` and `acrValues` that `AppAuthProvider` puts on the `/authorize` request.

When it mints a token, `ensureApiToken` also hands it to the Orval client with `setApiToken(access_token)`. Orval calls carry it as a Bearer token only until the userinfo exists (issuer, `userInum` and `userinfo_jwt`). From then on the interceptor in [`orval/interceptors.ts`](../orval/interceptors.ts) drops the `Authorization` header and sends the cookie only, even before `hasSession` is `true`. `POST /session` does not rely on that: it goes through the backend client and sets its own `Authorization` header. Once the session cookie is set, regular Config API traffic authenticates off the cookie (see [config-api.md](./config-api.md)). The OAuth2 server config (including `postLogoutRedirectUri`) is dispatched into Redux `authReducer.config` and kept there, so [`ByeBye.tsx`](../app/routes/Pages/ByeBye.tsx) reads it as the logout fallback.

Then comes the session creation. The listener dispatches `createAdminUiSession({ ujwt, apiProtectionToken })`:

- **`ujwt`** is the user JWT. Proof of identity.
- **`apiProtectionToken`** is a separate short-lived token. `fetchApiTokenWithDefaultScopes` gets it with an unauthenticated empty POST, so it does not identify the user. The gate on session creation is the server-side validation of the `ujwt`.

The helper `createAdminUiSession` in [`app/redux/api/backend-api.ts`](../app/redux/api/backend-api.ts) POSTs `{ ujwt }` to `ENDPOINTS.SESSION`, with `Authorization: Bearer <apiProtectionToken>` and `withCredentials: true`, which lets the cross-origin response set the cookie. Later requests send the cookie only when they also set `withCredentials`, which the Orval interceptor and `getAuthConfig` in `backend-api.ts` do.

The Config API creates a server-side session record, sets a cookie, and returns success. The listener dispatches `createAdminUiSessionResponse({ success: true })`, and the reducer flips `state.authReducer.hasSession` to `true`: unblocking the rest of the app.

A missing `jansAdminUIRole` never reaches `/session`. `AppAuthProvider` checks the role on the decoded userinfo before it dispatches `getAPIAccessToken`. Without a role it shows an error toast, and after 3 seconds calls `markNoRoleSignOut()` and dispatches `auditLogoutLogs` with `NO_VALID_ROLE`, which routes to `/logout`. On the next load the `noRoleSignOut` flag makes it show the role-not-found `GluuErrorModal` instead of signing in again. Its Try again button runs `clearAppStorage()`, sets the force-login flag with `markForceLogin()` and reloads the app. The role check runs on the client-side decode from `decodeJwt`, which does not verify the signature, so it is a UX check. The server must enforce the role.

If `createAdminUiSession` returns 403, the listener in [`app/redux/listeners/authListener.ts`](../app/redux/listeners/authListener.ts) calls `auditSessionExpired()`, which dispatches `auditLogoutLogs` and forces sign-out (see [Trigger paths](#trigger-paths)).

After this, generated Config API calls go through the shared axios instance in [`orval/axiosInstance.ts`](../orval/axiosInstance.ts). The calls in [`backend-api.ts`](../app/redux/api/backend-api.ts) (Admin UI config, audit log, policy store, session and API protection token) use the backend client in [`app/redux/api/axios.ts`](../app/redux/api/axios.ts) instead. The browser sends the `admin_ui_session_id` cookie alongside each request, and the Config API authenticates the caller off that cookie.

## License verification

### Why it exists

The Admin UI is part of **Gluu Flex**. A working installation must have an active license. Without one, the app shows a **license-error screen** instead of the normal sidebar, with options to upload a Software Statement Assertion (SSA) or start a 30-day trial. License verification runs when the app loads, before the redirect to the sign-in page, and decides which screen the user sees: the normal app, or the license-error screen.

The check has two halves, run sequentially:

1. **Config check** ([`checkLicenseConfigValid`](../app/redux/listeners/licenseListener.ts)): is the license-related OIDC configuration in persistence valid? In other words: is the Admin UI even able to _ask_ the License APIs anything?
2. **Presence check** ([`checkLicensePresent`](../app/redux/listeners/licenseListener.ts)): given the config is valid, does this installation have an active license, and is the user under the licensed MAU (Monthly Active User) cap?

If either half fails, sign-in stops: the user sees the license-error screen, or one of the full-screen license modals (MAU limit exceeded, MAU check failed, or License Not Usable). If both pass, the rest of the app renders.

### Flow diagram

```mermaid
sequenceDiagram
    autonumber
    participant Provider as AppAuthProvider
    participant Listener as license listener
    participant API as Jans Config API
    participant Slice as licenseSlice
    participant UI as App shell

    Provider->>Listener: dispatch checkLicenseConfigValid()
    Listener->>API: checkAdminuiLicenseConfig()
    API-->>Listener: { success: true | false }
    Listener->>Slice: checkLicenseConfigValidResponse(success)

    Note over Provider,Slice: useEffect reacts to isConfigValid === true

    Provider->>Listener: dispatch checkLicensePresent()
    Listener->>API: isLicenseActive() (GET /admin-ui/license/check)
    alt active
        API-->>Listener: { success: true, responseObject: { mauThreshold, isLicenseUsable } }
    else not active
        Listener->>API: retrieveLicense() (GET /admin-ui/license/fetch)
        Note over API: fetches the license from Agama Lab<br/>and activates it server-side
        alt activated
            API-->>Listener: { success: true, responseObject: { mauThreshold, isLicenseUsable } }
        else not activated
            Listener->>Slice: isNoValidLicenseKeyFound: true (trial offer)
            Note over Listener,API: user starts the trial
            Listener->>API: getTrialLicense() (GET /admin-ui/license/trial)
            Note over API: generates the trial in Agama Lab<br/>and activates it server-side
            API-->>Listener: { success: true, responseObject: { mauThreshold, isLicenseUsable } }
        end
    end
    alt isLicenseUsable is false
        Listener->>Slice: setLicenseUnusable(true)
    else usable or flag missing
        Listener->>API: getStat(month): MAU usage
        Listener->>Slice: checkLicensePresentResponse + checkThresholdLimit<br/>(valid only while usage is under the limit)
    end

    Slice-->>UI: isLicenseValid? → render normal app : render license screen
```

### Explanation of the flow

The flow is driven by [`app/redux/listeners/licenseListener.ts`](../app/redux/listeners/licenseListener.ts), and the state it manipulates lives in [`app/redux/features/licenseSlice.ts`](../app/redux/features/licenseSlice.ts). It is kicked off by [`app/utils/AppAuthProvider.tsx`](../app/utils/AppAuthProvider.tsx): two `useEffect`s, run sequentially, not in parallel.

**Step 1: Config check.** `AppAuthProvider` dispatches `checkLicenseConfigValid()` once, guarded by a `hasDispatchedConfigCheck` ref. The listener's `checkAdminuiLicenseConfigWorker` calls the `checkAdminuiLicenseConfig` Orval hook, which asks the Config API whether the OIDC client used to talk to the License APIs is valid. The response is a `{ success: boolean }`. The listener dispatches `checkLicenseConfigValidResponse(success)`, which sets `state.licenseReducer.isConfigValid`.

If `isConfigValid` is `false`, the UI shows the SSA-upload screen and the flow stops. The user uploads a fresh SSA, which routes back through `uploadNewSsaToken` in the same listener. It sets `isConfigValid` from the upload response's `success` flag and dispatches `getOAuth2Config`; it does not call `checkAdminuiLicenseConfig` again. If `isConfigValid` is `true`, a second `useEffect` in `AppAuthProvider` reacts and dispatches `checkLicensePresent()`.

**Step 2: Presence check.** `checkLicensePresentWorker` calls the `isLicenseActive` Orval function, which sends `GET /admin-ui/license/check`. The Config API answers from the license stored in persistence, and syncs it with Agama Lab (`/check`) on the first check after the Config API starts, every 30 days, or after the stored license expires. `success` is a root-level field of the response. If it is `true`, `responseObject` holds `{ mauThreshold, isLicenseUsable }`. If `isLicenseUsable` is `false`, the listener dispatches `setLicenseUnusable(true)`, the license is not marked valid, and `AppAuthProvider` shows the full-screen **License Not Usable** modal. A missing `isLicenseUsable` flag does not block sign-in. Otherwise the listener reads the MAU cap from `mauThreshold` (the older `responseObject` shape, `[{ name: 'mau_threshold', value }]`, is still read) and moves on to Step 3. The license is not marked valid yet; that happens only after the MAU check passes. If the MAU cap is missing or is not a number, the listener treats the installation as having no valid license and dispatches `isNoValidLicenseKeyFound: true`.

**Step 3: MAU threshold.** With an active license, the listener calls the `getStat` Orval hook for the current month and compares the usage against a limit of the licensed MAU cap plus 15%. If usage is under that limit, or there is no usage data yet, the listener dispatches `checkLicensePresentResponse({ isLicenseValid: true })` and `checkThresholdLimit({ isUnderThresholdLimit: true })`, and sign-in continues. If usage is at or over the limit, it dispatches `checkThresholdLimit({ isUnderThresholdLimit: false })` and the license is not marked valid. `AppAuthProvider` then shows a full-screen `GluuErrorModal` telling the user to upgrade the plan in Agama Lab, and sign-in does not continue. If the `getStat` call itself fails, the listener sets the error and dispatches `setMauCheckFailed(true)`, and `AppAuthProvider` shows the **Unable to Verify Monthly Active Users** modal, so sign-in does not continue.

**Step 4: Not active → fetch and activate.** If `isLicenseActive` returned `{ success: false }`, or threw, the listener falls into `retrieveAndActivateLicense`. This calls the `retrieveLicense` Orval function, which sends `GET /admin-ui/license/fetch`. In that one call, the Config API fetches the license from Agama Lab (`/fetch`) and activates it (`/activation`) on the server. The license key never reaches the browser, and the browser never sends it back. If the call succeeds (the user has subscribed in Agama Lab), the listener applies the same `isLicenseUsable` check as in Step 2 and reads `mauThreshold` from the response. If the license was already active, the response has no license data, so the listener calls `isLicenseActive` again and reads both values from that. The listener then dispatches `generateTrialLicenseResponse(...)` and runs the MAU threshold check. If the call fails (for example, the user has not subscribed), or no valid MAU cap is found, the listener dispatches `isNoValidLicenseKeyFound: true` and the UI offers a 30-day trial. The trial can only be generated once per Agama Lab user. `generateTrialLicense` runs `startTrialLicense`, which calls the `getTrialLicense` Orval function (`GET /admin-ui/license/trial`). The Config API generates the trial license in Agama Lab (`/trial-license`) and activates it on the server in the same way, so the trial key also stays on the server. The listener applies the same `isLicenseUsable` and MAU checks, and marks the license valid (`checkUserLicenseKeyResponse`) only after the MAU check passes.

The endpoint paths come from the Orval client, which is generated from the Janssen specs listed in [`openapi-merge.json`](../openapi-merge.json). The function names (`isLicenseActive`, `retrieveLicense`, `getTrialLicense`) did not change when the endpoints were renamed from `/isActive` and `/retrieve` to `/check` and `/fetch`.

**Error / network handling.** Errors are handled differently at each step of [`licenseListener.ts`](../app/redux/listeners/licenseListener.ts):

- **Fetch and trial:** if `retrieveLicense()` or `getTrialLicense()` throws, the error is turned into a message with `getLicenseErrorMessage` and dispatched with `setLicenseError`. The license-error screen ([`ApiKey.tsx`](../app/components/LicenseScreens/ApiKey.tsx)) shows it. A `success: false` response does not call `setLicenseError`: from fetch, the UI offers the trial (Step 4); from trial, `checkUserLicenseKeyResponse` stores the response's `responseMessage` as the error.
- **MAU check:** the message goes into `setLicenseError` too, and `setMauCheckFailed(true)` shows it inside the **Unable to Verify Monthly Active Users** modal.
- **SSA upload:** the message goes into `errorSSA` through `uploadNewSsaTokenResponse`, and the SSA-upload screen shows it.
- **Presence check:** if `isLicenseActive` throws, the error is only logged, and the listener falls back to fetch and activate (Step 4).
- **Config check:** any error other than an auth failure sets `isConfigValid` to `false`, which shows the SSA-upload screen.

The license-config check also handles auth failures: `isAuthFailure` treats both 401 and 403 (`AUTH_FAILURE_STATUSES`) as an auth failure and dispatches `handleSessionExpired`, which opens the session-expired modal. A 401 means the request was not authenticated, or the credentials were rejected; a 403 means the caller is authenticated but lacks the role to call the license endpoints. Either way the call cannot succeed by retrying, so the app signs out when the user acts on the modal. Backend reachability is tracked separately: when the API protection token mint fails, `mintApiToken` in [`app/redux/api/apiToken.ts`](../app/redux/api/apiToken.ts) (called through `ensureApiToken`) dispatches `setBackendStatus` with the status code and message, and `ApiKeyRedirect` renders the global `GluuErrorModal` with the service-down image. On the first load the token is minted from the license listener's config check. On the callback load, the `getAPIAccessToken` listener in [`authListener.ts`](../app/redux/listeners/authListener.ts) dispatches `setBackendStatus` again from its catch.

### Slice fields the UI reads

The `licenseSlice` exposes several booleans that the app shell uses to decide which screen to render:

- `isLicenseValid`: the master gate for normal app rendering.
- `islicenseCheckResultLoaded`: distinguishes "still loading the check" from "loaded and invalid".
- `isNoValidLicenseKeyFound`, `error`, `errorSSA`: drive the license-error screen sub-states (trial offer, SSA upload prompt, plain error).
- `isConfigValid`: the result of the config-check half. Tracked separately from `isLicenseValid` because the config check can fail on its own and produces the SSA-upload screen.
- `isUnderThresholdLimit`: when `false`, shows the full-screen "MAU over the limit" error modal.
- `isMauCheckFailed`: when `true`, shows the full-screen "Unable to Verify Monthly Active Users" modal. Reset each time `checkLicensePresent` runs.
- `isLicenseUnusable`: when `true`, shows the full-screen "License Not Usable" modal. Reset each time `checkLicensePresent` runs. The modal's **Reset License and Upload New SSA** button dispatches `resetLicenseForNewSsa`: the listener calls `licenseConfigDelete` (`DELETE /admin-ui/license/deleteConfig`), and on success clears `isLicenseUnusable` and sets `isConfigValid` to `false`, so `ApiKeyRedirect` shows the SSA upload page. A new SSA then sets `isConfigValid` back to `true`, which re-runs `checkLicensePresent`. If the reset fails, the modal stays and shows the reason from `error`.
- `isValidatingFlow`, `generatingTrialKey`, `isLoading`: UI spinner state on the license screens.

### License expiry notice

After sign-in, `LicenseExpiryNotice` (rendered at the top of `Layout.Content` in `app/layout/default.tsx`) reads `GET /admin-ui/license/details` through `useGetAdminuiLicense`, the same query the License page and dashboard use. It needs Read access to License. When `shouldWarnLicenseExpiry` (`app/routes/License/helper/licenseExpiry.ts`) finds the license is not expired and `validityPeriod` is at most 7 days away, it shows a warning with the expiry date and a **View License** link. It cannot be dismissed, and the day count is rechecked every hour while the page stays open.

## Tokens

Four tokens are held in memory, and they are **not interchangeable**:

| Token                      | Kept in                                                   | Returned by                                                                 | Used for                                                                                                              |
| -------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| API protection token       | `orval/axiosInstance.ts` (`setApiToken` / `getApiToken`)  | Config API `POST /jans-config-api/app/admin-ui/oauth2/api-protection-token` | The bootstrap calls (license checks, OAuth config) and `POST /session`                                                |
| `id_token`                 | `state.authReducer.idToken`                               | Auth Server `POST /jans-auth/restv1/token` (code + PKCE verifier)           | `id_token_hint` on the end-session call at sign-out, and Cedarling authorization                                      |
| `access_token` (UI scopes) | `state.authReducer.jwtToken`                              | The same `/token` call                                                      | Calling `/userinfo`, and Cedarling authorization                                                                      |
| `userinfo_jwt`             | `state.authReducer.userinfo_jwt`, decoded into `userinfo` | Auth Server `GET /jans-auth/restv1/userinfo` (`access_token` as Bearer)     | The user's profile and `jansAdminUIRole`, the `ujwt` sent to create the Admin UI session, and Cedarling authorization |

The Admin UI session itself is the `admin_ui_session_id` cookie, set by Config API `POST /jans-config-api/app/admin-ui/oauth2/session` from `userinfo_jwt` and the API protection token. It is HttpOnly, so the app never reads it; the browser sends it with every later Config API call. The Config API sets it `SameSite=Strict`, which is the CSRF defence.

A sign-in spans two page loads. The first runs the API protection token, the OAuth config fetch (`getOAuth2Config`, which supplies the `/authorize` parameters), the license checks, then the redirect to `/authorize`. The callback load skips the license checks when the issuer is already saved, and runs `/token`, `/userinfo`, the API protection token (`ensureApiToken`), `/session`, then the OAuth config and the policy-store fetch. On a reload the `/authorize` step needs no password while the Auth Server session is valid.

Tokens live in memory only and are never written to `localStorage` or `sessionStorage`. That memory is the Redux store. The store is not attached to `window`, and Redux DevTools is enabled only in development builds ([`app/redux/store/index.ts`](../app/redux/store/index.ts)), so a production page gives other scripts no direct handle on the tokens. AppAuth keeps the sign-in in progress (state and PKCE verifier) in `sessionStorage`, so it belongs to one tab and is removed when that sign-in completes. The few small values the app does store (issuer, sign-out time, one-tab flags) are listed under [Storage keys](#storage-keys).

### Reloads and new tabs

A reload or a new tab starts with empty memory, so the app runs the normal sign-in. While the Auth Server session is still valid, Jans returns a code without asking for credentials, so the user only sees a short redirect. [`startAtRoot`](../app/utils/startAtRoot.ts) always starts the app at `/admin/`, except a load on `/admin/logout`, which it leaves alone so the sign-out can finish.

If a tab returns from the Auth Server with a code it can't use, it restarts sign-in once, then shows an error. This happens when two tabs sit on the login page at the same time, for example after a sign-out sends every open tab there. Jans keeps one pending sign-in per browser session, so the tab that submits the form can come back with the other tab's sign-in request. The restart signs that tab in silently. The other tab's login page no longer works on the Auth Server side: reloading or submitting it shows "This flow may have already finished/timed out". Opening `/admin/` again in that tab signs it in silently.

## Storage keys

`localStorage` holds two kinds of values. Preferences have to be readable **before** React and Redux boot: theme and language are needed for the first paint, otherwise the user sees a flash of the wrong theme. A few small values are shared between tabs: the last sign-out time and the last activity time. No token is stored.

Every key lives in [`app/constants/storageKeys.ts`](../app/constants/storageKeys.ts), except three `sessionStorage` flags that are defined in their own helpers: `forceLogin` in [`forceLogin.ts`](../app/utils/forceLogin.ts), `noRoleSignOut` in [`noRoleSignOut.ts`](../app/utils/noRoleSignOut.ts) and `sessionEnded` in [`sessionEnded.ts`](../app/utils/sessionEnded.ts). Don't add inline string keys.

Application code reads and writes through the `storage` helper in [`app/utils/storage.ts`](../app/utils/storage.ts) (`get` / `set` / `getJSON` / `setJSON` / `remove` / `clear` / `keys`), which guards SSR and swallows quota and parse errors. `sessionStore` is the same helper for `sessionStorage`. Raw `localStorage` access is limited to two places: the pre-paint theme script in `index.html`, which has to run before the bundle loads, and [`logLevel.ts`](../app/utils/logLevel.ts), which the logger reads. The `storage` helper logs through the logger, so using it in `logLevel.ts` would be a circular import.

| Key                 | Feature                                                               | Set by                                                                        | Read by                                                                                          |
| ------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `USER_CONFIG`       | Per-user theme and language preferences                               | `useThemePersistence`, `useLangPersistence`                                   | `userConfig.ts`, `i18n.ts`, `themeContext`                                                       |
| `INIT_THEME`        | UI theme (light/dark)                                                 | `themeContext`, `useThemePersistence`, `clearAppStorage` reset                | `themeContext`, `default.tsx` layout, `index.html` pre-paint script                              |
| `INIT_LANG`         | UI language                                                           | `useLangPersistence`, `clearAppStorage` reset                                 | `i18n.ts`, `useLangPersistence`                                                                  |
| `ISSUER`            | OIDC issuer URL                                                       | `TokenController.saveIssuer` when sign-in starts                              | `TokenController.getIssuer`: the callback load, and the fallback for the `issuer` request header |
| `PAGING_SIZE`       | Rows per page in tables                                               | `pagingUtils`                                                                 | `pagingUtils`                                                                                    |
| `LOG_LEVEL`         | Browser log level (default `INFO`)                                    | `logLevel.ts`, from the Settings page                                         | `logger`, through `logLevel.ts`                                                                  |
| `SIGNED_OUT_AT`     | Time of the last sign-out, so the other open tabs follow it           | `sessionListener` on `logoutUser`; kept by `clearAppStorage`                  | `authSync`, in the other tabs and in the 401 recovery                                            |
| `LAST_ACTIVITY`     | Last user activity in any tab, for the shared idle timer              | `useIdleTimer` (at most every 10 s)                                           | `useIdleTimer` in every tab                                                                      |
| `SIGN_IN_RESTARTED` | `sessionStorage`: sign-in was restarted once in this tab              | `authSync.restartSignInOnce`                                                  | `authSync`; removed on sign-in                                                                   |
| `forceLogin`        | `sessionStorage`: the next sign-in must show the login form           | `ByeBye` on every logout, a sign-out in another tab, the sign-in retry button | `AppAuthProvider`, which adds `prompt=login` and removes the flag                                |
| `noRoleSignOut`     | `sessionStorage`: the user was signed out for having no Admin UI role | `AppAuthProvider`                                                             | `AppAuthProvider`, which shows the role error instead of signing in again                        |
| `sessionEnded`      | `sessionStorage`: the user was signed out, here or in another tab     | `ByeBye`, `authSync.leaveAfterSignOut`                                        | `AppAuthProvider`, which shows the Signed out screen instead of the login page                   |

On startup, [`clearLegacyAuthStorage`](../app/utils/legacyAuthStorage.ts) removes what older builds left in `localStorage`: the `persist:root` Redux state (which held the tokens) and AppAuth sign-in requests.

## 401 vs 403

The Config API rejects with two distinct status codes, and the shared axios response interceptor in [`orval/interceptors.ts`](../orval/interceptors.ts) handles each globally:

- **401 (unauthorized)**: no session cookie and no valid token. The interceptor calls `recoverAdminUiSession()` once to re-mint the Admin UI session, then retries the original request. The same applies to the backend client in [`app/redux/api/axios.ts`](../app/redux/api/axios.ts), except for the session and API protection token endpoints. If the user signed out in another tab since this tab signed in, the tab goes to the login page instead of recovering. A 401 that a new session cannot fix is not retried either. `REGEX_NON_RECOVERABLE_401` matches these Config API messages in the body or `WWW-Authenticate` header: `Insufficient scopes!` (the token lacks a scope, and a new session gets the same scopes), `Header Issuer is Invalid.`, `Authorization denied by external script` and ``Header attribute `User-inum` does not correspond to User token``. A scope or permission denial from the Config API comes back as 401 `Insufficient scopes!`: it is not retried and goes to the caller with no modal. Recovery re-mints a session from the `userinfo_jwt` captured at sign-in, so it works only while the server still accepts that JWT. If recovery fails, the error propagates.
- **403 (forbidden)**: a 403 on a generated (Orval) call goes through the Orval response interceptor, which dispatches `handleSessionExpired` and opens the session-expired modal. The backend client has no 403 handling, so its calls open no modal; the session and config listeners record a session-expired audit entry instead. A 403 means the session expired (no API call for `sessionTimeoutInMins`) or was revoked, for example after a password change, or the server refused the caller. The interceptor can't tell these apart and treats them the same. Signing out from the modal runs the logout flow below. A 403 is never recovered automatically, so the UI can't undo a revocation.

`isFourZeroThreeError(err)` in [`app/utils/TokenController.ts`](../app/utils/TokenController.ts) detects a 403. Both clients are set up globally, so pages don't handle 401 or 403 themselves. A few listeners still react to an auth failure directly, for example the license config check above and the auth listener's config fetch and save.

## Idle timeout

Users who leave the Admin UI open without interaction are signed out automatically. This protects browser tabs left unattended on shared machines.

[`app/routes/Apps/Gluu/GluuSessionTimeout.tsx`](../app/routes/Apps/Gluu/GluuSessionTimeout.tsx) is rendered by `AppAuthProvider` alongside the app, not around it, and tracks activity with the app's own [`useIdleTimer`](../app/hooks/useIdleTimer/useIdleTimer.ts) hook. The idle limit is `authReducer.config.sessionTimeoutInMins`, set on the Settings page, and defaults to 30 minutes. About one second after the user goes idle (`IDLE_TO_MODAL_DELAY`), a ten-second countdown modal warns the user, then a forced logout follows. When the modal countdown expires, the component dispatches `auditLogoutLogs`, which records the involuntary logout in the audit trail and sets `logoutRequested`. [`AuthenticatedRouteSelector`](../app/components/App/AuthenticatedRouteSelector.tsx) then navigates to `/logout`, and the logout flow below takes over.

Idle time is shared between tabs. Each tab records its last activity in `LAST_ACTIVITY` (at most every 10 seconds) and restarts its own timer when another tab records one. The user is signed out only when every open tab has been idle, and activity in another tab also closes an open countdown modal.

## Logout

Logout is one cleanup path. Every trigger routes the browser to `/logout`, which is served by [`app/routes/Pages/ByeBye.tsx`](../app/routes/Pages/ByeBye.tsx).

### Trigger paths

- **User-initiated**: the sign-out item in the profile dropdowns ([`DropdownProfile.tsx`](../app/routes/components/Dropdowns/DropdownProfile.tsx), [`MobileProfileDropdown.tsx`](../app/routes/components/Dropdowns/MobileProfileDropdown.tsx)) dispatches `auditLogoutLogs` with `MANUAL_LOGOUT`. That sets `logoutRequested`, and `AuthenticatedRouteSelector` navigates to `/logout` → `ByeBye.tsx`.
- **Forced**: when a listener in [`app/redux/listeners/authListener.ts`](../app/redux/listeners/authListener.ts) hits a fatal auth error (e.g. 403 from `createAdminUiSession`), it calls `auditSessionExpired()`, which dispatches `auditLogoutLogs`. That sets `logoutRequested` in the session slice, and [`AuthenticatedRouteSelector`](../app/components/App/AuthenticatedRouteSelector.tsx) navigates to `/logout`.
- **Idle timeout**: `GluuSessionTimeout` dispatches `auditLogoutLogs`, which audits the involuntary exit and leads to the same navigation to `/logout`.
- **Other pages**: the License page (after a license reset, or when the license has expired), activating a different policy store, and a role that can open no page at all also navigate to `/logout`.

A sign-out in one tab reaches the others without routing them to `/logout`. The other signed-in tabs see `SIGNED_OUT_AT` change (or find it newer than their own sign-in when they become visible again). They set the force-login flag and the `sessionEnded` flag and reload to the start, which shows the Signed out screen, for the same reason as after a sign-out in this tab. They don't repeat the end-session call: Jans answers a second end-session request for an ended session with a 400 error.

### What `ByeBye.tsx` does, in order

1. `dispatch(setAuthState({ state: false }))`: flips the auth flag immediately so any guarded UI hides while the rest of the cleanup runs.
2. Only if `state.authReducer.hasSession` is `true`, calls `deleteAdminUiSession()` against `ENDPOINTS.SESSION` (DELETE) so the Config API invalidates the admin-UI session cookie. Failures are logged but do not block the rest of logout.
3. `dispatch(logoutUser())`: the `logoutSlice` reducer runs [`clearAppStorage`](../app/utils/clearAppStorage.ts), which clears `localStorage` except the preferences (`USER_CONFIG`, `INIT_THEME`, `INIT_LANG`, paging size, log level) and `SIGNED_OUT_AT`. Keeping `SIGNED_OUT_AT` means no clear, here or on a sign-in retry, can hide a sign-out from a tab that hasn't seen it yet. The session listener then records the new sign-out time so the other tabs follow.
4. Sets the force-login flag, so the next sign-in asks for the password, and the `sessionEnded` flag, so the app shows a Signed out screen with a Sign in again button when the browser comes back instead of opening the login page at once. The Admin UI login flow (`org.gluu.agama.pw.main`) times out after 500 seconds and Jans checks that only when the form is submitted, so a login page left open while the user is away would answer the sign-in with "Resource not found. This flow may have already finished/timed out". Sign in again starts a new flow when the user is back. Without an end-session call, or when that call fails, the Auth Server session is still alive, and this stops the next sign-in from going through silently. It also covers a reload on `/logout`, where the config is no longer in memory.
5. If the OAuth config has an `endSessionEndpoint`, builds the end-session URL with `buildSafeLogoutUrl(endSessionEndpoint, postLogoutRedirectUri, state, idToken, clientId)` (from [`app/utils/urlSecurity.ts`](../app/utils/urlSecurity.ts)) and redirects there. Jans clears its own session and returns the browser to the redirect URI.
   - `id_token_hint` is sent only while the `id_token` is unexpired. The token lasts an hour and is never renewed, and Jans rejects a hint it no longer has in its token table with `invalid_grant_and_session`. Without the hint, Jans finds the session from its `session_id` cookie.
   - `client_id` makes Jans send an end-session error back to the redirect URI, instead of showing it as a raw JSON page. The force-login flag then asks for the password.
6. **Fallback**: if no `endSessionEndpoint` is available, redirects to `config.postLogoutRedirectUri` from `authReducer.config` (validated via `buildSafeNavigationUrl`), or the app's base path (`/admin/`) as a last resort.

`buildSafeLogoutUrl` and `buildSafeNavigationUrl` block any URL whose scheme is not `http` or `https`, such as `javascript:`. They allow any host. Always go through them when building these URLs.

## OAuth scopes vs Cedarling resource scopes

Two unrelated things are both called "scopes":

- **OIDC scopes** come from the Admin UI config fetched from the Config API (`config.scope`). AppAuth lists them in the `AuthorizationRequest`. They control what the OIDC token can be used for.
- **Cedarling resource scopes** are derived from [`RESOURCE_ACTIONS`](../app/cedarling/constants/resourceCatalog.ts), evaluated once right after Cedarling starts, and read at the page boundary by `usePermission()`. They control which UI elements render for which role.

A user can be signed in (OIDC scopes valid) but unauthorized (Cedarling denies). That is the normal case for role-restricted pages. See [cedarling.md](./cedarling.md).

## Debugging tips

- AppAuth has a verbose log flag. At the top of [`app/utils/AppAuthProvider.tsx`](../app/utils/AppAuthProvider.tsx), calling `setFlag('IS_LOG', true)` traces the OAuth flow locally. Useful for tracking down redirect mismatches. Never ship with this flag enabled: AppAuth then logs the PKCE `code_verifier` and the authorization code to the console.
- In a development build, Redux DevTools shows the full `authReducer` slice, tokens included. Production builds disable DevTools. If Config API calls fail with `401`, check `state.authReducer.hasSession`: a `false` value means `createAdminUiSession` never succeeded, so no session cookie exists and the Config API rejects every request.
- If the user is signed out a few seconds after sign-in with a "does not have a valid role" toast, then sees the role-not-found modal, the userinfo has no `jansAdminUIRole` claim. The check runs in `AppAuthProvider` before `/session`. Check the Jans Auth Server's user record.
