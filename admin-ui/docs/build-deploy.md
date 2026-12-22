# Build and deploy

## Introduction

The Admin UI is built by Vite into a single static `dist/` folder containing `index.html`, hashed JavaScript chunks, CSS, and image assets. The same `dist/` runs in every environment (a developer's laptop, a CI-deployed test VM, a customer's installer VM) without re-building. Environment-specific values (mostly the Config API URL) are injected at runtime through a small `env-config.js` script that the installer, the Docker image or the CI deploy provides. The dev server does not serve one.

The production bundle is `npm run build:prod`. The output is `dist/`.

## Build modes

Vite supports two build modes in this project, each producing a different `dist/` shape. The mode is set by the `--mode` flag, which Vite uses to choose both the env file to load and the build optimizations to apply.

| Script               | Mode        | Notes                                                                                                    |
| -------------------- | ----------- | -------------------------------------------------------------------------------------------------------- |
| `npm run build:dev`  | development | `NODE_ENV=development` (React dev build), source maps, `.env.development` values                         |
| `npm run build:prod` | production  | `NODE_ENV=production`, no source maps unless `ANALYZE=true`, `.env.production` values. The real artifact |

Vite minifies both. They differ only in `NODE_ENV`, source maps (`build.sourcemap` in [`vite.config.mts`](../vite.config.mts)) and the env file.

Output is always `dist/`. `npm run clean` wipes `dist/`, the Vite cache, and the ESLint cache.

For local development you usually don't run `build:dev`: you run `npm start`, which boots the Vite dev server with HMR and serves files directly. `build:dev` exists for the rare case where you want a production-shaped artifact with dev env values (debugging a build issue, for example).

## Env files per mode

Vite loads environment values from `.env`, `.env.local`, `.env.<mode>` and `.env.<mode>.local` (later wins). Only `.env` is tracked, and it holds just `BASE_PATH=/admin/`. `.env.*` and `*.local` are gitignored, so create `.env.development` and `.env.production` locally. Each build mode pairs with the matching `.env.<mode>`:

| Mode          | File               | Used by                                      |
| ------------- | ------------------ | -------------------------------------------- |
| `development` | `.env.development` | `npm start`, `npm run build:dev`             |
| `production`  | `.env.production`  | `npm run build:prod`, `npm run preview:prod` |

The mode is selected by Vite's `--mode <name>` flag, which the `build:*` npm scripts pass automatically.

Values from these files are **not** exposed wholesale. [`vite.config.mts`](../vite.config.mts) loads them with `loadEnv` and then hand-picks a whitelist into the `processEnv` object: `NODE_ENV`, `BASE_PATH` and `CONFIG_API_BASE_URL`. That object is what `define` substitutes for `process.env` at build time. Adding a variable to `.env.<mode>` does nothing until it is also added to `processEnv`. See [Runtime env injection](#runtime-env-injection) below for how the Config API base URL reaches the running app. Full variable list in [onboarding.md](./onboarding.md#variables).

## Preview mode

After `npm run build:prod`, you can serve the resulting `dist/` over a local static server to sanity-check it before shipping. This is what `vite preview` does.

| Script                         | What it does                                                                                    |
| ------------------------------ | ----------------------------------------------------------------------------------------------- |
| `npm run preview:prod`         | `build:prod` → `vite preview --host 0.0.0.0`                                                    |
| `npm run preview:prod:analyze` | Same as `preview:prod` + Sonda + `knip --reporter json`. Prints `file://` links to both reports |

The preview has no `env-config.js`, so `/admin/env-config.js` has no real file behind it and the app falls back to the `CONFIG_API_BASE_URL` baked into the bundle at build time (see [Runtime env injection](#runtime-env-injection)). That value has to be available when you run the build, or the preview has no Config API to call. `loadEnv` takes it from `.env`, `.env.local`, `.env.production`, `.env.production.local` or the shell environment.

## Bundle analysis

Two tools inspect the output bundle. Both are opt-in. Running an ordinary `build:prod` does not invoke them.

- **Sonda**: produces a treemap of which packages contribute which bytes, plus a list of used and unused exports per module. Enabled by `ANALYZE=true npm run build:prod`. Emits `dist/sonda-report.html` (interactive treemap) and `dist/sonda-report.json` (machine-readable; the `.issues[]` array lists anything Sonda flagged as a potential problem, like duplicate package versions).
- **knip**: finds dead code: unused files, exports, and dependencies. Runs as part of `preview:prod:analyze` and writes its findings to `dist/knip-report.json`.

For a full analyze pass: `npm run preview:prod:analyze`. That builds prod with `ANALYZE=true`, runs `knip --reporter json`, prints `file://` links to both reports, and starts `vite preview` on `0.0.0.0` so you can browse the analyzed bundle interactively.

## Chunking

### Why it matters

The production bundle is split into chunks so the browser can cache vendor code separately from app code. Changing one component file shouldn't invalidate the entire React download. Chunking is configured declaratively in [`vite.config.mts`](../vite.config.mts) under `build.rolldownOptions.output.codeSplitting.groups`, which takes the `VENDOR_CHUNK_GROUPS` array. That array puts `vendor-react` first, then the `FEATURE_GROUPS` package buckets, then `vendor-orval-jans` for the generated client, a per-package `vendor-<pkg>` fallback, and `app-shared` for app and plugin code.

### How groups work

Each group is a named bundle for a set of related `node_modules` packages. Modules from those packages land in the group's chunk, so the vendor chunks have predictable contents: `vendor-react` holds React, `vendor-mui-core` holds MUI core, and so on. Two global settings limit what a group captures: `minShareCount: 3` leaves a module in its importing chunk unless at least three chunks share it, and `minSize: 10 * 1024` drops a group whose chunk would be under 10 KB.

Anything in `node_modules` that is not matched by an explicit group falls into a per-package `vendor-<pkg>` chunk, within the same limits. This keeps the unmatched libraries from being lumped into one giant "vendor" blob and helps each one update independently. The generated API client goes to `vendor-orval-jans`, and app or plugin code shared across chunks goes to `app-shared`.

### Rules to follow

- **`vendor-react` must come first and stay runtime-only.** React must not be duplicated across chunks (see the warning below).
- **Group related packages together.** Put UI libraries together: `vendor-mui-core` holds MUI core, Emotion and tss-react, with icons and date pickers split out into `vendor-mui-icons` and `vendor-mui-pickers`. State libraries (Redux Toolkit, TanStack Query) in another. Forms (Formik, Yup) in a third. Etc. Related packages tend to be loaded together by the same routes, so grouping them produces fewer requests.
- **The current group list lives in code, not docs.** Read `VENDOR_CHUNK_GROUPS` in [`vite.config.mts`](../vite.config.mts), and the `REACT_RUNTIME_PACKAGES` and `FEATURE_GROUPS` lists it uses, for the authoritative version. This doc would drift if it duplicated the list.

> [!WARNING]
> **Don't use the `manualChunks` callback form** on Vite 8 / Rolldown. It duplicates React across chunks and produces React error #130 at runtime ("Element type is invalid"). Always use the declarative `build.rolldownOptions.output.codeSplitting.groups` form. `vendor-react` must come first in the groups list and stay runtime-only. We have hit this bug before. If a future PR proposes switching to a `manualChunks` callback for any reason, the answer is no.

## Runtime env injection

### Why it exists

The Admin UI ships a single `dist/` artifact that runs unchanged in every environment. The way one bundle works in many places is by deferring environment-specific values (most importantly the Config API URL) to a small script loaded before the app bundle. Without this, every environment would need its own build.

### How it works

`index.html` carries:

```html
<script src="/admin/env-config.js"></script>
```

This script's only job is to set `window.configApiBaseUrl` (and a few sibling globals) before the main React code reads them. Different environments provide different versions of this file.

| Environment                | Who provides `env-config.js`                                                                                                                                                                                                                              |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Flex installer VMs         | `flex-linux-setup/flex_linux_setup/flex_setup.py` downloads `admin-ui-<tag>-built.tar.gz` and renders the real file next to `index.html`                                                                                                                  |
| Docker (`docker-admin-ui`) | `docker-admin-ui/scripts/bootstrap.py` renders `/opt/flex/admin-ui/dist/env-config.js` from `docker-admin-ui/templates/admin-ui/env-config.js`                                                                                                            |
| CI-deployed VMs            | The GitHub Actions workflow writes `env-config.js` next to `index.html` for the target host                                                                                                                                                               |
| Dev (Vite)                 | Nothing. `public/` has no such file, so with `appType: 'spa'` Vite's HTML fallback returns `index.html` (200) and the browser reports a `SyntaxError` for `env-config.js`. `window.configApiBaseUrl` stays unset and the axios fallback chain takes over. |

Because the env values are not baked into the bundle, two installs of the same Admin UI version can point at different Config APIs without rebuilding. CDN caching also works correctly. The `dist/` content is identical across deployments, only `env-config.js` differs.

### Fallback chain at boot

If `env-config.js` is missing or empty, the axios instance in [`orval/axiosInstance.ts`](../orval/axiosInstance.ts) falls through a chain. See [config-api.md](./config-api.md#base-url-resolution) for the resolution order. In dev the `SyntaxError` for `env-config.js` is harmless thanks to that fallback. The base URL comes from `process.env.CONFIG_API_BASE_URL` (set in your local `.env.development`) instead. CI builds have no `.env.<mode>` file, so they bake in no `CONFIG_API_BASE_URL` and rely on `env-config.js` at runtime.

## CI

CI is a GitHub Actions workflow, `.github/workflows/build-admin-ui.yml`. There is no Jenkinsfile in the repository. The workflow has only `workflow_dispatch` and `workflow_call` triggers, so it never runs on a push or pull request. `build-nightly.yml` calls it on a schedule (with `run_tests: false`), and `release-trigger.yml` calls it for releases. On pull requests to `main`, the only workflows that cover admin-ui are the SonarCloud scan in `scan-sonar.yml` and the CodeQL scan in `scan-codeql.yml`. The SonarCloud scan reads only `app/` and ignores the TypeScript, JavaScript and React rule sets, so don't count on it to review plugin code.

The workflow:

1. **Installs from scratch.** It clears the npm cache, deletes `node_modules`, `jans_config_api_orval` and `package-lock.json`, runs `npm install`, then regenerates the API client with `npm run api:orval`. Resolving dependencies fresh catches problems a warm local tree hides.
2. **Runs the test suite** when the `run_tests` input is set, preferring `npm run test:all`. Lint and type-check are not run here; that is the pre-commit hook's job.
3. **Builds** with `npm run build:$BUILD_ENV`, after clearing `dist/*` and `node_modules/.cache`.
4. **Packages and publishes** `dist/` and `node_modules` as tarballs and uploads them as workflow artifacts on every run. With `publish: auto` (the default), attaching them to GitHub Releases and publishing to GitHub Maven happens only on `main` or a `v*` or `nightly` tag. With `deploy: auto` the VM deploy runs only for other refs, such as feature branches.

When deploying to a VM, the workflow writes an `env-config.js` next to `index.html` pointing at that host's `jans-config-api`. It sets only `configApiBaseUrl` and `apiBaseUrl`, with values JSON-encoded through `jq` so a hostname cannot break out of the string literal. Only this CI-written file is escaped. The Docker `bootstrap.py` and the Flex installer render theirs from templates with plain Python `%` substitution.

Anything that must pass _before merge_ belongs in `.husky/pre-commit`. Anything that produces or ships the artifact belongs in CI.
