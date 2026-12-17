# Onboarding

The Admin UI is a pure client. It talks to the Jans Config API. You need a reachable Jans Server first.

## Prerequisites

| Tool          | Version    | Notes                                                                                    |
| ------------- | ---------- | ---------------------------------------------------------------------------------------- |
| Node.js       | `24.x` LTS | Declared in `engines` in `package.json` (`.nvmrc` shipped); npm only warns on a mismatch |
| npm           | `10+`      | Bundled with Node 24                                                                     |
| Java          | `17+`      | Only if you also run a local Jans Server                                                 |
| A Jans Server | latest     | See [Jans Server install](#jans-server-install) below                                    |

`nvm use` in `admin-ui/` picks the right Node version automatically.

## Jans Server install

Multiple install paths. Pick whichever fits:

- [Docker quick-start](https://docs.gluu.org/stable/install/docker-install/quick-start): fastest local setup
- [VM install](https://docs.gluu.org/stable/install/vm-install/vm-requirements/): bare-metal or VM with the Linux setup script
- Your own dev VM. Local development runs against it; the shared `admin-ui-test` VM is for deployed builds only.

Whichever you pick, note its hostname. You'll point the Admin UI at it in [Step 2](#step-2-configure-environment).

## Step 1: Clone

```bash
git clone https://github.com/GluuFederation/flex
cd flex/admin-ui
```

Everything you do happens under `admin-ui/`.

## Step 2: Configure environment

Create `.env.development` in `admin-ui/`:

```dotenv
BASE_PATH=/admin/
CONFIG_API_BASE_URL=https://<jans-server-host>/jans-config-api
```

Replace `<jans-server-host>` with your Jans Server's hostname.

### Variables

| Variable               | Purpose                                                                                                                           |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `BASE_PATH`            | URL path the app is served from (`/admin/`)                                                                                       |
| `CONFIG_API_BASE_URL`  | Jans Config API base URL                                                                                                          |
| `API_BASE_URL`         | Read by nothing; no need to set it                                                                                                |
| `NPM_TOKEN`            | Unused (leave empty)                                                                                                              |
| `AUTH_SERVER_HOSTNAME` | Read by nothing; no need to set it                                                                                                |
| `ANALYZE`              | Read from the shell only, not from `.env` files: `ANALYZE=true npm run build:prod` (any build mode) emits the Sonda bundle report |

Vite loads `.env`, `.env.local`, `.env.<mode>`, `.env.<mode>.local` (later wins). The `.local` files are for per-machine overrides. They are gitignored; never commit secrets. Full model in [build-deploy.md](./build-deploy.md#env-files-per-mode).

## Step 3: Install + generate client

```bash
npm install
npm run api:orval
```

The second runs **Orval**: pulls upstream OpenAPI specs, merges, generates the typed client under `jans_config_api_orval/src/`. The generated hooks are the default for backend calls; `app/redux/api/backend-api.ts` and a few plugin files call axios or `fetch` directly (see [config-api.md](./config-api.md)). Without the generated client, nothing compiles. Re-run when the upstream spec changes. See [config-api.md](./config-api.md#regenerating-the-client).

## Step 4: Run the dev server

```bash
npm start
```

`npm start` first runs `npm cache clean --force` and clears the terminal, then starts the Vite dev server.

Default URL is `http://localhost:4100/admin/`. Open it and you'll be redirected to your Jans Server to sign in via OAuth + PKCE. See [auth.md](./auth.md#oauth--pkce-sign-in).

Two things on your dev VM must be in place first:

- The VM's Admin UI config must have `redirectUrl` set to `http://localhost:4100/admin`. `AppAuthProvider` sends `config.redirectUrl` as the `redirect_uri`, so without it sign-in returns to the VM's own `/admin`.
- The Config API session cookie is `SameSite=Strict`, so a page on `localhost:4100` that calls the VM's Config API directly gets 401s after `/session`. Ask the team for the local dev setup.

After sign-in, the sidebar shows whichever plugins your Cedarling role can read. The Lock, FIDO, SCIM and SAML menus also stay hidden unless the matching health check (Keycloak for SAML) reports the service up.

In dev, nothing serves `/admin/env-config.js`. With `appType: 'spa'`, Vite's HTML fallback answers that request with `index.html` (status 200), so the browser reports a `SyntaxError` for `env-config.js`. It's harmless: the base URL falls back to `CONFIG_API_BASE_URL`. See [build-deploy.md](./build-deploy.md#runtime-env-injection).

## Step 5: Set up commit signing

The pre-commit hook blocks every commit, the first one included, until a signing key is configured. Set either `git config user.signingkey <your-key-id>` or `git config commit.gpgsign true`. Then commit with `git commit -S -s -m "<message>"`: `-S` signs the commit and `-s` adds the `Signed-off-by:` trailer.

## Quality gates

- **Husky pre-commit hook** runs automatically on `git commit`. It checks that a signing key is configured, then runs Prettier, ESLint, the deprecation ESLint pass and markdownlint on staged files, plus whole-project `tsc` and knip. Fix, re-stage, commit again. The `commit-msg` hook requires a `Signed-off-by:` trailer and `pre-push` requires a signature (GPG or SSH), so use `git commit -S -s -m "<message>"`; see [conventions.md](./conventions.md#pre-commit-hook).
- **`npm run check:all`** runs ESLint + markdownlint + `tsc` across the whole repo. Use it if you skipped the hook, but note it covers less than the hook does: no Prettier, no deprecated-API check and no knip.

CI never lints or type-checks, so the hook is the only lint and type gate before `main`. Jest runs only when `run_tests` is true: in the manually dispatched `Build: Admin UI` workflow (where it defaults to `true`) and in releases. The nightly build sets `run_tests: false`. On pull requests only the SonarCloud and CodeQL scans cover `admin-ui`, and neither runs Jest. See [build-deploy.md](./build-deploy.md#ci).

## Next steps

- [architecture.md](./architecture.md): host + plugin split. The most important read for new developers.
- [tech-stack.md](./tech-stack.md): every library, one page.
- [conventions.md](./conventions.md): imports and path aliases, constants, types, logging, i18n, comments, commits and the [Husky hooks](./conventions.md#pre-commit-hook).
- [styling.md](./styling.md): `*.style.ts` and tss-react, theming, breakpoints, mobile-only components.
- [auth.md](./auth.md): sign-in, session, license dance.
- [cedarling.md](./cedarling.md): permissions and policy gating.
- [config-api.md](./config-api.md): how Orval + React Query talk to the Jans Config API.
- [recipes.md](./recipes.md): adding a page, plugin, slice, etc.
- [build-deploy.md](./build-deploy.md): Vite build, env injection, CI.
- [testing.md](./testing.md): Jest unit tests.

## If something doesn't work

- **"Cannot find module 'JansConfigApi'"** → you skipped `npm run api:orval`. Re-run it.
- **Error toast "You will be logged out in 3 seconds", then a "Signed Out" modal with Try Again** → user lacks the `jansAdminUIRole` claim. See [auth.md](./auth.md#debugging-tips).
- **Stuck on "Redirecting..." or shown the API-key / trial screen instead of the sign-in page** → license check still pending or no valid license. The license check runs on load, before the redirect to sign-in. Check network tab for `/admin-ui/license/...` and [auth.md](./auth.md#license-verification).
- **`SyntaxError` for `env-config.js` in the console** → expected in dev and harmless. Vite answers `/admin/env-config.js` with `index.html`, and the base URL falls back to `CONFIG_API_BASE_URL`.
- **Pages show "Missing required permission" and the sidebar shows the same message instead of menus** → Cedarling policy store didn't load. Check network for the request to `…/admin-ui/security/policyStore` and [cedarling.md](./cedarling.md).
