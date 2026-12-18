# Conventions

Much of this is enforced by ESLint, TypeScript, Prettier, or the husky pre-commit hook, and where a lint rule exists the linter is authoritative. Import boundaries, inline regexes and inline types are not lint-enforced. This doc is the reference for those and the other things tooling can't enforce.

## Imports

| Pattern                                       | Rule                                               |
| --------------------------------------------- | -------------------------------------------------- |
| Plugin A → Plugin B internals                 | ❌ not in new code                                 |
| `app/` → `Plugins/...`                        | ❌ not in new code (plugin loader excepted)        |
| `plugin` → `@/...` (host)                     | ✅                                                 |
| `plugin` → `@/constants` for shared constants | ✅                                                 |
| Self-imports inside a plugin                  | `Plugins/<self>/...` alias or relative (both fine) |

Two plugins need to share something → lift it into `app/`. The host must not depend on a plugin. See [architecture.md](./architecture.md#import-rules).

No lint rule enforces these two rules, and existing code has exceptions: about 13 host → plugin imports (for example `app/hooks/useFilteredMenus.ts` and `app/routes/Dashboards/DashboardPage.tsx`) and about 16 plugin → plugin imports (for example `plugins/scim/components/ScimPage.tsx` and `plugins/user-management/components/UserEditPage.tsx` importing admin's `WebhookSlice`). Don't add new ones. The host may import the plugin loader (`plugins/Plugin*Resolver.ts`, `plugins/internal`), as `app/redux/store/index.ts` and `app/routes/index.tsx` do.

These imports are lint-enforced. ESLint's `no-restricted-imports` blocks them in `app/` and `plugins/` source. Tests, `app/cedarling/**`, `app/utils/RouteLoader.tsx` and `plugins/**/plugin-metadata.{ts,tsx}` are exempt:

- The `@/cedarling` barrel. Import leaf modules such as `@/cedarling/hooks/useCedarling` or `@/cedarling/utility`.
- `lodash` and `lodash/*`. Use named imports from `lodash-es`, for example `import { cloneDeep } from 'lodash-es'`.
- Barrel imports of `@mui/icons-material`, `@mui/lab`, `@mui/x-date-pickers(-pro)` and `@mui/x-data-grid(-pro, -premium)`. Import the component path directly.
- `@mui/styles`, which is deprecated. Use `@mui/material/styles` or `tss-react`.
- Static imports of the lazy route modules (`DashboardPage`, `ProfilePage`, `ByeBye`, `GluuNavBar`, `DefaultSidebar`, `GluuToast`, `GluuWebhookExecutionDialog`). Load them only through `app/utils/RouteLoader.tsx`.

Import icons from `@/components/icons`, and add a re-export there if one is missing.

### Path aliases

| Alias                                                                               | Resolves to                |
| ----------------------------------------------------------------------------------- | -------------------------- |
| `@/*`                                                                               | `app/*`                    |
| `Plugins/*`                                                                         | `plugins/*`                |
| `Routes/*`, `Utils/*`, `Components`, `Redux/*`, `Context/*`, `Styles/*`, `Images/*` | Their `app/` subfolders    |
| `Orval`, `Orval/*`                                                                  | `orval/index`, `orval/*`   |
| `JansConfigApi`                                                                     | The Orval-generated client |

Prefer aliases for cross-folder imports. Moving a file doesn't break dozens of `../../` paths.

A new alias goes in three places: `paths` in `tsconfig.json`, `resolve.alias` in `vite.config.mts` and `moduleNameMapper` in `jest.config.ts`.

## Navigation

Navigate with `navigateToRoute` and `navigateBack` from `useAppNavigation()` in `@/helpers/navigation`, using paths from `ROUTES`. Don't call `useNavigate` in a plugin.

## Constants

Magic literals. Storage keys, language codes, service names, date formats, attribute names, audit actions, status values. Must reference a named constant. No inline `'jans-lock'`, `'YYYY-MM-DD'`, `'userId'`.

| Where it's used                       | Where it lives                                                                                       |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Across multiple plugins, or by `app/` | `app/constants/` (via `@/constants` barrel)                                                          |
| Inside one plugin only                | Plugin's own `helper/constants.ts` (most common), `common/Constants.ts` or `components/constants.ts` |
| Inside one component only             | Local `const`                                                                                        |

Don't pre-emptively hoist single-use constants. Lift when a second plugin needs them, not "might one day."

## Types

- **`type` only, never `interface`**, everywhere. The only exception is where TypeScript needs declaration merging (`declare global { interface Window }`, `.d.ts` files). Older code still has `interface` declarations that are being migrated.
- **One unexported type per non-types file.** A component, hook or helper file may declare one type (usually its `Props`) at the top, right after the imports, and never exports it. Every other type goes in a `types/` folder (plugins use `<plugin>/types/`). Tests are exempt from the one-type limit.
- **No escape hatches**: no `any`, no `unknown` as a public type, no `as unknown as`, no unknown index signatures, no `never` casts. Fix the underlying type. ESLint warns on every `unknown` annotation, including `catch (e: unknown)`, and the pre-commit hook fails on warnings.

## Regex

Every regex lives in `app/utils/regex.ts` with the `REGEX_` prefix:

```ts
export const REGEX_IDENTIFIER = /^[a-zA-Z0-9_]+$/
```

```ts
import { REGEX_IDENTIFIER } from '@/utils/regex'
```

Never declare a regex inline. Naming centralizes audits and makes call sites readable.

## Logging

Use `logger` from `@/utils/logger`. Never call `console.log` / `console.warn` / `console.error` directly in source.

```ts
import { logger } from '@/utils/logger'
logger.warn('Something to know about', context)
```

`logger` exposes `trace` / `debug` / `info` / `warn` / `error`. Each call is dropped unless its level is at or above the level stored in `localStorage` under `gluu.logLevel`, which the Settings page writes and which defaults to `INFO`. The gate is the same in dev and production builds. Raw `console.*` bypasses it. Build scripts under `script/` are allowed to use `console` directly. They don't ship to the browser.

Code under `app/cedarling/`, and the Cedarling lines in `PermissionsPolicyInitializer`, use `cedarLogger` from `@/cedarling/utility/cedarLogger` instead. It wraps `logger` with a second gate: `trace` through `warn` also respect the "Cedarling logs?" switch, and `error` always logs. See [cedarling.md](./cedarling.md#logging).

## Styling

Component styles go in a `*.style.ts` file using `makeStyles` from `tss-react/mui`. They usually sit in a `styles/` subfolder next to the component; some sit beside it as `Foo.style.ts`. Colors come from the theme rather than literals. Every page has to work across the full supported range, 320px to 1440px: phones, tablets in both orientations, and laptops, not just the desktop width you built it at. Full rules in [styling.md](./styling.md).

## Loaders

Use `GluuLoader` for any blocking / loading UI. Wrap content with `<GluuLoader blocking={isLoading}>{children}</GluuLoader>` to show the standard overlay, or render `<GluuLoader blocking />` standalone when there's nothing to wrap.

## Internationalization

Four locales: `en`, `es`, `fr`, `pt`. Translations in `app/locales/<lang>/translation.json`.

Add every key to all four files in the same commit. The i18n fallback returns English when a key is missing, so English-only changes are invisible until a non-English user opens the page. In development, a key missing from English also raises a warning toast. If you don't speak the others, copy the English value and flag it in the PR. A translator replaces it later.

## Lint, type-check, format

- **Don't suppress**: no `eslint-disable`, no `// @ts-ignore`, no `// @ts-expect-error`. Fix the cause.
- **`npm run check:all`** runs only ESLint, markdownlint and `tsc` ([`script/check-all.ts`](../script/check-all.ts)). It does not cover Prettier, the deprecation check or knip. Neither it nor the hook type-checks `script/`, which has its own `tsconfig.json`.
- **`npm run format`** runs Prettier across `.js/.jsx/.ts/.tsx/.json/.css/.scss/.md`: auto-applies fixes.

## Exports

Build CSV with `toCsv` from `@/utils/csv`, which neutralizes spreadsheet formula injection, and save files with `downloadTextFile` from `@/utils/fileDownload`.

## Commits

- **Sign and sign off:** always `git commit -S -s -m "<type>(admin-ui): <summary>"`, with a conventional type such as `fix` or `feat`. `-S` signs the commit and `-s` adds sign-off.
- **No AI attribution** in commit messages, PR titles or PR descriptions.
- **Branch naming:** `admin-ui-issue-<n>` matching the GitHub issue.

## Pre-commit hook

Husky runs Prettier, ESLint, a deprecated-API check, `tsc`, markdownlint and knip. Prettier works on staged `.js/.jsx/.ts/.tsx/.json/.css/.scss/.md` files, ESLint and the deprecation check on the staged `.js/.jsx/.ts/.tsx` subset, and markdownlint on staged `.md` files. `tsc` and knip run over the whole project. Failure aborts the commit. Fix, re-stage, commit again. The test suite is not part of any hook.

Three separate gates guard the commit itself:

- **`pre-commit`** refuses to run unless commit signing is possible: either `commit.gpgsign=true` or a `user.signingkey` is configured.
- **`commit-msg`** requires a `Signed-off-by:` trailer, which `git commit -s` adds.
- **`pre-push`** re-checks every commit being pushed and blocks any that carries no signature.

In practice that means committing with `git commit -S -s -m "<type>(admin-ui): <summary>"`.

Don't bypass with `--no-verify` unless approved. CI does not run lint or type-check, so if you skip the hook nothing catches those before merge. `npm run check:all` covers ESLint, markdownlint and `tsc` only; Prettier, the deprecation check and knip run only in the hook (see [build-deploy.md](./build-deploy.md#ci)).

## Comments

Ship code without explanatory comments. Names carry the meaning, and the reasoning behind a change goes in the PR description.

The only exceptions are a real `TODO` / `FIXME`, or a terse one-line note naming a non-obvious external constraint such as an API quirk or a browser bug. Match the surrounding comment density, which is close to zero.
