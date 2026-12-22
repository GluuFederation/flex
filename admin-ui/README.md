# Gluu Admin UI

Reactive web interface for managing Janssen Auth Server configuration (clients, scopes, scripts, sessions, attributes, SAML/SCIM/FIDO/SMTP/Cache config, metrics).

## Quick start

```bash
git clone https://github.com/GluuFederation/flex
cd flex/admin-ui

cat > .env.development <<'EOF'
BASE_PATH=/admin/
CONFIG_API_BASE_URL=https://<jans-server-host>/jans-config-api
EOF

npm install
npm run api:orval   # generate the typed Config API client
npm start           # http://localhost:4100/admin/
```

Prerequisites: Node `24.x`, npm `10+`, a reachable Jans Server. Full walkthrough in [docs/onboarding.md](./docs/onboarding.md).

## Documentation

| Doc                                      | Read when                                            |
| ---------------------------------------- | ---------------------------------------------------- |
| [Onboarding](./docs/onboarding.md)       | First time setting up                                |
| [Architecture](./docs/architecture.md)   | Host + plugins, dependency rules                     |
| [Tech stack](./docs/tech-stack.md)       | What each library is, when to use it                 |
| [Conventions](./docs/conventions.md)     | **Before opening any PR**                            |
| [Styling](./docs/styling.md)             | Component styles, theming, responsive and mobile UI  |
| [Recipes](./docs/recipes.md)             | Adding a page / plugin / slice / form / audit record |
| [Auth](./docs/auth.md)                   | OIDC + PKCE, tokens, sessions, idle timeout, logout  |
| [Cedarling](./docs/cedarling.md)         | Adding or gating an authorization check              |
| [Config API](./docs/config-api.md)       | Calling the Janssen backend, regenerating the client |
| [Testing](./docs/testing.md)             | Jest setup, mocks, writing a new test                |
| [Build & deploy](./docs/build-deploy.md) | Bundle analysis, chunking, env injection, CI         |

## npm scripts

| Command                           | What it does                                                                |
| --------------------------------- | --------------------------------------------------------------------------- |
| `npm start`                       | Vite dev server (alias for `start:dev`)                                     |
| `npm run start:dev`               | Vite dev server in `development` mode                                       |
| `npm run build:dev`               | Build with `development` mode (sourcemaps, dev env)                         |
| `npm run build:prod`              | Build with `production` mode (minified)                                     |
| `ANALYZE=true npm run build:prod` | Prod build + `dist/sonda-report.html` + `.json` (shell env only)            |
| `npm run preview:prod`            | Build prod and preview                                                      |
| `npm run preview:prod:analyze`    | Full prod build + Sonda + knip + preview, prints report links               |
| `npm test`                        | Jest, watch-friendly                                                        |
| `npm run test:all`                | Jest single-pass, in-band, no watchman                                      |
| `npm run check:all`               | ESLint + markdownlint + `tsc` (parallel)                                    |
| `npm run format`                  | Prettier write (covers `.md` too)                                           |
| `npm run check:deprecated`        | Deprecated API scan of `app/` and `plugins/`                                |
| `npm run knip`                    | Unused files, exports and dependencies                                      |
| `npm run api:orval`               | Regenerate the Jans Config API TS client from the merged OpenAPI            |
| `npm run clean`                   | Wipe `dist/`, Vite cache, ESLint cache                                      |
| `npm run clean:all`               | Full wipe to fresh-clone state (node_modules, lock, Orval client, coverage) |
| `npm run reset`                   | `clean:all` → `npm install` → `npm run api:orval`: one-shot recovery        |
| `npm run clean:paths -- <path…>`  | Wipe specific paths                                                         |
| `npm run cache:terminal:clean`    | Clear npm cache + terminal                                                  |

## Pre-commit hook

The Husky `pre-commit` hook checks that a signing key is configured, then runs Prettier, ESLint, the deprecation ESLint pass (`eslint.deprecation.cjs`) and markdownlint on staged files, plus `tsc` and knip over the whole project. `commit-msg` requires a `Signed-off-by:` trailer. `pre-push` requires every pushed commit to carry a signature (GPG or SSH). Only `npm run format` auto-fixes (Prettier). Other tools report. Fix the cause yourself.

Don't bypass with `--no-verify`. Lint and type-check enforcement lives **only** in the hook. `build-admin-ui.yml` runs Jest only when `run_tests` is true (the manual-dispatch default, and releases); nightly builds set it to false. On PRs only SonarCloud and CodeQL scan admin-ui, and CI never lints or type-checks (see [build-deploy.md](./docs/build-deploy.md#ci)).

## Issues & contributing

- Bugs / requests: <https://github.com/GluuFederation/flex/issues>
- Read [conventions.md](./docs/conventions.md) before opening a PR.
- Commits must be signed and signed off: `git commit -S -s -m "<type>(admin-ui): <summary>"`.
