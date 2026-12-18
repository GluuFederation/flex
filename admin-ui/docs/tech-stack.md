# Tech stack

One-page reference for every notable library. What it is, where it's wired, when to reach for it.

## At a glance

| Concern             | Library                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------- |
| Language            | TypeScript 6 (strict)                                                                       |
| Framework           | React 19                                                                                    |
| Build               | Vite 8 (Rolldown bundler)                                                                   |
| State (client/auth) | Redux Toolkit (+ listener middleware)                                                       |
| State (server)      | TanStack React Query 5                                                                      |
| HTTP                | axios (driven by Orval-generated hooks)                                                     |
| Forms               | Formik + Yup                                                                                |
| UI                  | MUI 9 (`@mui/material`, `@mui/icons-material`, `@mui/x-date-pickers`) + Emotion + tss-react |
| Global styles       | Bootstrap 5 SCSS + Sass                                                                     |
| Routing             | React Router 7                                                                              |
| I18n                | i18next + react-i18next                                                                     |
| Charts              | Recharts                                                                                    |
| Code editor         | react-ace                                                                                   |
| File uploads        | In-house `useFileDrop` hook                                                                 |
| Auth                | OpenID AppAuth (`@openid/appauth`) + Cedarling                                              |
| Testing             | Jest + Testing Library                                                                      |
| Lint / format       | ESLint 9 + Prettier                                                                         |
| Dead-code           | knip                                                                                        |
| Bundle analysis     | Sonda                                                                                       |
| Git hooks           | Husky                                                                                       |
| Date                | dayjs                                                                                       |
| Utilities           | lodash-es, animejs, react-json-view-lite, react-error-boundary                              |

## What each library is

### Framework / runtime

- **React + React DOM**: UI runtime. Bootstrapped in [`app/index.tsx`](../app/index.tsx).
- **React Router**: client-side routing. Routes in `app/routes/` plus per-plugin contributions via `plugin-metadata.ts`.
- **Vite (Rolldown)**: dev server + production bundler. Config in [`vite.config.mts`](../vite.config.mts) (chunking, plus the small `admin-ui:timing`, `admin-ui:base-path-redirect` and `admin-ui:wasm-preload` plugins). See [build-deploy.md](./build-deploy.md#chunking). Never use a `manualChunks` callback.

### State

Two libraries, intentional split. See [architecture.md](./architecture.md#state-management).

- **Redux Toolkit**: store in `app/redux/`. Client / auth / session state, in memory only (not persisted). (Theme and language live in React context + `localStorage`, not Redux.)
- **RTK listener middleware**: side-effect runtime for async flows (auth, license, webhooks). Core listeners in `app/redux/listeners/`, per-plugin listeners in `plugins/*/redux/listeners/`. A trigger action dispatched from a component runs the matching listener `effect`; `cancelActiveListeners()` gives takeLatest semantics.
- **TanStack React Query 5**: server-state cache via Orval-generated hooks (`use<OperationId>`, e.g. `useIsLicenseActive`). The default for every new Config API read/write; the existing exceptions are listed in [config-api.md](./config-api.md#introduction).

### HTTP / API client

- **axios**: shared instance in [`orval/axiosInstance.ts`](../orval/axiosInstance.ts) (base URL and timeout). The bearer token, `withCredentials` and 401 recovery are added by [`orval/interceptors.ts`](../orval/interceptors.ts). It backs the Orval hooks. Don't call it directly in new code.
- **Orval**: generates the typed client + React Query hooks from the merged OpenAPI spec. Run `npm run api:orval` after upstream spec changes. See [config-api.md](./config-api.md).

### Forms

- **Formik**: form state (values, touched, errors, submission).
- **Yup**: validation schema, paired with Formik. See [recipes.md](./recipes.md#add-a-form-formik--yup).

### UI

- **MUI** (`@mui/material`, `@mui/icons-material`, `@mui/x-date-pickers`): default for new UI components.
- **Bootstrap 5 SCSS + Sass**: global layout and theme styles, compiled from [`app/styles/bootstrap.scss`](../app/styles/bootstrap.scss) and `app/styles/miltonbo/scss/`.
- **Emotion + tss-react**: CSS-in-JS engine MUI rides on. `tss-react` is `makeStyles`-style. Use for component-scoped styles.

### Domain

- **i18next + react-i18next**: `app/i18n.ts`. Locales under `app/locales/{en,es,fr,pt}/`. Update all four when adding a key.
- **dayjs**: light date library. Use wrappers in `app/utils/dayjsUtils.ts`. Import `formatDate` and `DATE_FORMATS` from there, not the older `formatDate` in `@/utils/Util`. Send date-time filters with `toApiDatetime` and `toApiEndDatetime`, never `toISOString()`. For inputs, use `GluuDatePicker` or `GluuDateRangeSelector`.
- **Recharts**: dashboard / metrics charts in `app/routes/Dashboards/Chart/`, `app/components/GluuAuthMetrics/`, `plugins/admin/`, and `plugins/fido/components/{Metrics,SecurityMonitor}/`. The shared chart shell (card, legend, zoom, full screen) is `app/components/GluuChart/`.
- **react-ace**: Ace editor as React component. Wrapped by `app/routes/Apps/Gluu/GluuAceEditor.tsx` and `GluuInputEditor.tsx` (scripts, webhooks) and imported directly in a few plugin pages (Cedarling archive explorer, client CIBA/PAR/UMA panel, Agama project config).
- **`useFileDrop`** ([`app/hooks/useFileDrop/useFileDrop.ts`](../app/hooks/useFileDrop/useFileDrop.ts)): drag-and-drop file picking, used by `UploadSSA.tsx`, `GluuUploadFile.tsx` and `AgamaFlows.tsx`. No dropzone library.
- **@openid/appauth**: OIDC PKCE client. Sign-in is initiated by `AppAuthProvider`; the auth listener only handles follow-up side effects after auth-state actions. See [auth.md](./auth.md).
- **Cedarling (`@janssenproject/cedarling_wasm`)**: Cedar policy engine compiled to WASM. Every permission check goes through `useCedarling()`. See [cedarling.md](./cedarling.md).

### Build / quality / dev-only

- **Sonda**: bundle analyzer. `ANALYZE=true npm run build:prod` emits `dist/sonda-report.{html,json}`.
- **knip**: unused files / exports / deps. Runs on the whole project in `.husky/pre-commit`, on demand with `npm run knip`, and as a JSON report in `npm run preview:prod:analyze`. A magic-string Redux dispatch leaves its action creator unused, knip flags it, and the pre-commit hook blocks the commit. Import and dispatch the action creator instead (see [recipes.md](./recipes.md#add-a-redux-slice-and-listener)).
- **Jest + Testing Library**: `__tests__/` siblings throughout `app/` and `plugins/`. See [testing.md](./testing.md).
- **ESLint + Prettier**: config in `eslint.config.cjs`. Enforced via `.husky/pre-commit`. Never disable rules.
- **Husky**: `.husky/pre-commit` checks that a signing key is configured, then runs Prettier, ESLint, the deprecation ESLint pass (`eslint.deprecation.cjs`) and markdownlint on staged files, plus whole-project `tsc` and knip. `.husky/commit-msg` rejects a message without a `Signed-off-by:` trailer. `.husky/pre-push` verifies every pushed commit carries a signature (GPG or SSH). CI builds the artifact and runs Jest only when `run_tests` is true (manual builds by default, and releases; nightly skips it), but never lints or type-checks.

## Build pipeline at a glance

```text
source ──(Vite + Rolldown)──► dist/ ──► (GitHub Actions | Flex installer | docker-admin-ui) ──► browser
```

Same `dist/` runs everywhere, including the `docker-admin-ui` image. Env-specific values are injected at runtime via `env-config.js`. See [build-deploy.md](./build-deploy.md).
