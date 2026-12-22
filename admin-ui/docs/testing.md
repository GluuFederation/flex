# Testing

Jest + React Testing Library + jsdom. Tests live next to the code they cover.

## Layout

```text
<rootDir>/
├── jest.config.ts
├── jest/
│   ├── setup-tests.ts   # setupFiles - before module imports
│   └── setup.ts         # setupFilesAfterEnv - after test framework
├── __mocks__/           # shared manual mocks
└── app/ + plugins/      # tests in __tests__/ siblings
```

Two placements are in use. Both are common, and the nested one is more common: of about 260 plugin test files, about 40% sit in a plugin-root `__tests__/` and about 60% in a nested `__tests__/` beside the code. A plugin-root `__tests__/` mirrors the source structure:

```text
plugins/scim/
├── components/ScimPage.tsx
└── __tests__/components/ScimPage.test.tsx
```

Or a `__tests__/` folder sits next to the code it covers, such as `plugins/auth-server/components/Scopes/__tests__/` or `plugins/admin/components/MAU/hooks/__tests__/`. Shared helpers and fixtures live in those folders too: `plugins/user-management/__tests__/helpers/userManagementTestUtils.tsx`, `plugins/auth-server/components/*/__tests__/fixtures/`.

## Running

| Command            | What it does                                                             |
| ------------------ | ------------------------------------------------------------------------ |
| `npm test`         | Plain `jest`: parallel workers + Watchman, for watch-friendly local work |
| `npm run test:all` | `jest --runInBand --watchman=false`: single process, deterministic       |

Neither script passes `--forceExit`. If code under test leaves an open handle (an idle timer, license polling), Jest logs _"Jest did not exit one second after the test run has completed"_ and the process hangs instead of exiting. Find the leak with `--detectOpenHandles` and clean it up in the test. Don't leave the flag on (it's slow).

## Test discovery

`jest.config.ts` matches `__tests__/**/*.test.[jt]s?(x)` and `*.(spec|test).[jt]s?(x)`. New tests go in `__tests__/`.

## Test environment

Each file runs in fresh jsdom. Setup runs before any test code:

1. **`jest/setup-tests.ts`**: loads `.env.development` via `dotenv` (tests are dev workflow; only `build:prod` and `preview:prod` touch `.env.production`). Polyfills `TextEncoder` / `TextDecoder` from `node:util`: jsdom lacks them and react-router needs them at module load.
2. **`jest/setup.ts`**: imports `@testing-library/jest-dom` matchers and initializes `app/i18n.ts`, so `t()` returns the English strings from `locales/en/translation.json`. Silences `console.log` / `console.warn` and filters specific known `console.error` patterns. Sets `jest.setTimeout(30000)`. Stubs `ResizeObserver`, `HTMLAnchorElement.prototype.click` and `URL.createObjectURL`. Runs `jest.restoreAllMocks()` in `afterAll`. Defines `window.matchMedia` with `matches: false`, so `useMediaQuery(MOBILE_MEDIA_QUERY)` is `false` and mobile-only components render `null` unless a test overrides `matchMedia`.

`testEnvironmentOptions.url = 'https://admin-ui-test.gluu.org/'`: drives `window.location` in tests.

## Path aliases in tests

`moduleNameMapper` in `jest.config.ts` mirrors `tsconfig.json`. `@/...`, `Plugins/...`, `JansConfigApi`, etc. all resolve. Don't reach for relative paths to dodge an alias. Add the alias to `moduleNameMapper` if it's missing. Drift between `tsconfig.json` and `jest.config.ts` causes obscure "module not found" errors.

## Shared mocks

`__mocks__/` holds Jest manual mocks wired via `moduleNameMapper` in `jest.config.ts`: they apply automatically.

| Mock                                | Why it's there                                                                                            |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `@janssenproject/cedarling_wasm.ts` | Replaces the WASM bundle (jsdom can't load it)                                                            |
| `cedarlingHookBridge.ts`            | Maps `@/cedarling/hooks/useCedarling` to a re-export of the real `useCedarling` from `@/cedarling`        |
| `cedarlingPermissionBridge.ts`      | Maps `@/cedarling/hooks/usePermission` to a re-implementation of `usePermission` on top of `useCedarling` |
| `fileMock.ts` / `styleMock.ts`      | Inert stubs for image, font, `.css/.scss` imports                                                         |
| `hmr.ts`, `loadPluginMetadata.ts`   | Inert stubs for runtime-only modules that crash jsdom                                                     |

The two Cedarling bridges are not stubs. App code can't import the `@/cedarling` barrel (`no-restricted-imports` in `eslint.config.cjs`), so components import the leaf hook paths. The bridges route those leaf paths back through `@/cedarling`, so a single `jest.mock('@/cedarling', …)` in a test also covers components that import `useCedarling` or `usePermission` directly.

Don't re-mock the WASM, file, style, `hmr` or `loadPluginMetadata` stubs in individual test files. Creates competing definitions.

## Writing a component test

Use the repo's standard wrapper, `AppTestWrapper` (`app/routes/Apps/Gluu/Tests/Components/AppTestWrapper.tsx`). It provides only `BrowserRouter`, `I18nextProvider` and `ThemeProvider`. A page that reads Redux (`useAppSelector`) or React Query needs its own `<Provider store>` and `QueryClientProvider`, as in `app/components/LicenseScreens/__tests__/ApiKey.test.tsx` and `plugins/scim/__tests__/components/ScimPage.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { combineReducers, configureStore } from '@reduxjs/toolkit'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import YourPage from 'Plugins/<name>/components/YourPage'

jest.mock('@/cedarling', () => ({
  useCedarling: jest.fn(() => ({
    hasCedarReadPermission: jest.fn(() => true),
    hasCedarWritePermission: jest.fn(() => true),
    hasCedarDeletePermission: jest.fn(() => false),
    authorizeHelper: jest.fn(),
  })),
}))

const store = configureStore({
  reducer: combineReducers({
    authReducer: (state = { userinfo: { name: 'Test' } }) => state,
  }),
})

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

it('renders', () => {
  render(
    <QueryClientProvider client={queryClient}>
      <AppTestWrapper>
        <Provider store={store}>
          <YourPage />
        </Provider>
      </AppTestWrapper>
    </QueryClientProvider>,
  )
  expect(screen.getByText('Expected English text')).toBeInTheDocument()
})
```

Give the store a stub reducer for each slice the page reads.

- Don't grant blanket `true` for read, write, and delete in every test. Flip them off in at least one to verify the gated UI actually disappears. `jest.requireMock('@/cedarling').useCedarling.mockImplementation(…)` swaps the permissions per test.
- Mock `@/cedarling`, as about 60 test files do. Through the bridges it covers both `useCedarling` and `usePermission` callers. Some tests mock `@/cedarling/hooks/usePermission` directly instead, which also works for a page that only uses `usePermission`. Unmocked, Cedarling sees no tokens, returns `false`, and the page hides everything.

## Writing a listener / reducer test

Reducers are pure. Test directly:

```ts
import reducer, { yourAction } from '@/redux/features/yourSlice'

it('reduces yourAction', () => {
  const state = reducer(undefined, { type: '@@INIT' })
  expect(reducer(state, yourAction(payload)).field).toBe(expected)
})
```

Slices don't export `initialState`, so build the base state by running the reducer with `undefined` and an `@@INIT` action, as `app/redux/features/__tests__/toastSlice.test.ts` does.

For a listener, test its effect as a plain async function: pass a `jest.fn()` as dispatch and assert the actions it dispatches. Example under `app/redux/listeners/__tests__/authListener.test.ts`.

## Conventions

- **No real network calls**: mock the Orval hook or API helper at the import boundary. Mocking the shared axios directly is brittle.
- **No real timers without `jest.useFakeTimers()`**: idle-timer and session-timeout use real `setInterval` / `setTimeout`.
- **Snapshots are discouraged** beyond inert presentational output. They rot.
- **English strings, not translation keys**: test-mode i18n loads the real English translations, so assert the text a user sees, e.g. `getByText('Welcome to Admin UI')`. Keys appear only when a test passes its own `t` or mocks `react-i18next`.
- **Mock Cedarling on any guarded page**: otherwise every permission check comes back denied (`false` from `usePermission`, `undefined` from the `useCedarling` getters) and the page renders nothing.

## Knip and tests

knip scans test files, so unused fixtures, helpers, and exports inside `__tests__/` get flagged like any other dead code.

Liveness still comes from production imports: a `jest.mock(...)` that _replaces_ a module doesn't keep the production file alive in knip's view. If knip flags a module you know is in use, check whether a test mocks it _instead of_ importing it.

knip can't trace `jest.requireActual('<path>')` (a dynamic string require), so a helper consumed only that way looks unused. List it in `knip.json` `entry`, as `plugins/user-claims/__tests__/cedarTestHelpers.ts` is.
