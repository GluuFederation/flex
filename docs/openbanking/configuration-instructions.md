## Generate/install keys and certs for Gluu Open Banking Identity Platform

This section covers details about setting up the keys and certificates in Cloud-Native distribution.

* For the ingress controller, see [Ingress controller](install-cn.md#3-ingress-controller); for the mTLS annotations and the mTLS CA secret, [Configure `openbanking-values.yaml`](install-cn.md#4-configure-openbanking-valuesyaml).

With `authServerProtectedTokenCertOptional: false`, every client that calls `/jans-auth/restv1/token` needs a certificate from a CA in `ca.crt`, including `jans-cli` and other clients that get tokens for the config API.

## Add/Update Custom Scripts:

To add or update custom scripts, you can use either `jans-cli` or `curl`.

* `jans-cli` in interactive mode, `option 13` enables you to manage custom scripts. For more info, see the [docs](https://gluu.org/docs/openbanking/jans-cli/).

* `jans-cli` in command line argument mode is more conducive to scripting and automation. To display the available operations for custom scripts, use `config-cli.py --info CustomScripts`. See the [docs](https://gluu.org/docs/openbanking/jans-cli) for more info.

* To use `curl` see these [docs](https://gluu.org/docs/openbanking/curl/#managing-scripts-with-curl)

Note: If using VM installation you can normally find `jans-cli.py` in the `/opt/jans/jans-cli/` folder.

## Configure user authentication and consent

The `urn:openbanking:psd2:sca` person authentication script (inum `A51E-76DA`) authenticates the PSU and records which intent they consented to. Set its `auth_mode` property:

* `local`: this server authenticates the user with its own login page and shows its consent page. Use it when the Open Banking AS is also the bank's AS.
* `external`: a separate internal OpenID Provider of the bank authenticates the user and collects consent. This server acts as its OpenID Connect client.

Login with this ACR is refused until `auth_mode` and the properties of that mode are set. On Cloud-Native installs, `CN_OB_AUTH_MODE` on the persistence job sets `auth_mode` when the script or the property is created.

In both modes:

* The TPP sends a signed request object carrying `claims.id_token.openbanking_intent_id`. The script verifies its signature with the TPP keys and the FAPI rules below.
* A session authorizes one request object. The post-authentication script `ob_intent_post_authn` (inum `B0B1-7A3E`) is attached to clients registered through DCR and forces authentication and consent again when a session is reused for another or an expired request object.
* `openbanking_intent_id` is added to the id_token, the access token and the introspection response. It is stored with the grant's tokens, so tokens obtained with a refresh token keep it after the session ends.
* The id_token `sub` is the intent id.
* This ACR reads the intent from the `request` parameter, so it does not work with pushed authorization requests (`request_uri`), although PAR itself stays enabled (see [PAR and JARM](par-jarm.md)).
* Neither mode checks the intent against the bank's consent store. The consent page in local mode, or the internal OP in external mode, must check that the intent exists, belongs to the TPP and is awaiting authorisation, and must record the decision.

### FAPI enforcement

FAPI 1.0 Advanced is enforced per TPP client, so the Admin UI, `jans-cli` and other clients of this server work normally.

* DCR allows only the `code` and `id_token` response types and pins every TPP client to `PS256` for the id_token, access token and JARM response, `PS256` or `ES256` for the request object and the `private_key_jwt` assertion, and the `urn:openbanking:psd2:sca` ACR as the only authorized one.
* The `urn:openbanking:psd2:sca` script refuses an authorization request unless its signed request object (`PS256` or `ES256`) has `client_id`, `aud` with the issuer, `exp`, `nbf` at most 60 minutes old and at most 60 minutes before `exp`, `scope`, `nonce`, `redirect_uri`, and `response_type` `code id_token`, or `code` with `response_mode=jwt`. A `redirect_uri`, `state` or `response_mode` query parameter must equal the one in the request object, and `response_mode=query` is refused.
* A DCR update (`PUT`) must carry the software statement. The same settings and scripts are applied again, inline `jwks` is dropped so the keys at the SSA `org_jwks_endpoint` are used, and scopes the SSA roles no longer allow are removed. An update cannot add scopes; register again for a new role.
* The post-authentication script `B0B1-7A3E` is part of this enforcement: keep it enabled, and do not attach other post-authentication scripts to TPP clients.
* An `acr` requested in `claims.id_token` other than `urn:openbanking:psd2:sca` makes the authorization fail.
* Clients registered through DCR (those with script `CABA-2222` or `D3C1-2E4C`) are restricted to this ACR and to exactly the OB scripts on every start of the persistence loader. Inline `jwks` is dropped when a `jwks_uri` is set, and each unset id_token, access token and JARM signing alg becomes `PS256`.

On Cloud-Native installs the persistence loader applies these server settings once, on install or on the first upgrade with this version, and records `ob_auth_config_applied` so later changes are kept:

* `fapiCompatibility` and `forceSignedRequestObject`: `false`. Both are server-wide and would refuse every client that sends no request object.
* `tokenEndpointAuthSigningAlgValuesSupported` and `requestObjectSigningAlgValuesSupported` include `PS256` and `ES256`; `idTokenSigningAlgValuesSupported` and `authorizationSigningAlgValuesSupported` include `PS256`; `tokenEndpointAuthMethodsSupported` includes `private_key_jwt` and `tls_client_auth`.
* `requirePkce`: `false`. FAPI 1.0 Advanced needs PKCE only with PAR, which this ACR refuses.
* The `ciba`, `device_authz`, `ssa` and `client_id_metadata_document` feature flags are removed. `jans-cli` and the TUI must use a client id and secret, not the device flow, and the Admin UI SSA pages do not work.

New VM installs get the same settings. On an existing VM install, change them with `jans-cli` or `curl`.

### Admin UI

Install with `openbanking-admin-ui-values.yaml`, as in [Install](install-cn.md#5-install). On Open Banking:

* The Admin UI signs in with `simple_password_auth`, the built-in password login, because Agama is disabled. An Admin UI configuration created with the Agama ACR `agama_org.gluu.agama.pw.main` is switched to it on start. Another ACR you set is kept. To change it, send `acrValues` to the config-api `PUT /admin-ui/config` endpoint (scope `https://jans.io/oauth/jans-auth-server/config/adminui/properties.write`).
* The persistence loader creates the `admin` user once, with the `admin` Admin UI role and the password from `config.adminPassword`. It skips the user when that password is the chart default `Test1234#`, or when `CN_OB_CREATE_ADMIN_USER` is `false` on the persistence job (`persistence.usrEnvs.normal`). A deleted `admin` user is not created again. In `local` mode `admin` can also sign in on the Open Banking login page, like any local user.

To add another Admin UI user, get a config-api token with the `https://jans.io/oauth/config/user.admin` scope as shown in [Managing scripts with CURL](curl.md), then:

```bash
TOKEN=<access_token>
read -rsp "Admin UI user password: " ADMIN_PW && export ADMIN_PW && echo
jq -n '{userId: "obadmin", mail: "obadmin@example.org", displayName: "OB Admin", givenName: "OB", sn: "Admin",
  userPassword: $ENV.ADMIN_PW, jansStatus: "active",
  customAttributes: [{name: "jansAdminUIRole", multiValued: true, values: ["admin"]}]}' \
| curl -s -o /dev/null -w '%{http_code}\n' -X POST https://<FQDN>/jans-config-api/mgt/configuser \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  --cert client.crt --key client.key --data @-
unset ADMIN_PW
```

It prints `201`.

The Admin UI exchanges its authorization code in the browser, so it has no client certificate. The overlay sets `global.auth-server.ingress.authServerProtectedTokenCertOptional: true` (off in `openbanking-values.yaml`) so nginx no longer returns 403 at `/jans-auth/restv1/token` when there is no certificate. Then the OB update-token script is the only check: it refuses access tokens for OB clients without a certificate verified by nginx. On an existing install, turn the flag on only after the shipped update-token script is active (not locally modified, see the upgrade notes) and attached to every TPP client (`updateTokenScriptDns` holds `inum=D3C1-2E4C,ou=scripts,o=jans`); clients registered through OB DCR get it automatically. `/jans-auth/restv1/register` still requires a certificate. This option applies to the nginx ingress and to NGINX Gateway Fabric with client certificate snippets.

The auth server trusts the `X-ClientCert`, `X-Forwarded-Client-Cert` and `X-Forwarded-Tls-Client-Cert` headers as the client's certificate, so the charts drop client-supplied values:

* nginx ingress, when `authServerProtectedToken` or `authServerProtectedRegister` is on, and NGINX Gateway Fabric with client certificate snippets: only a certificate nginx verified is forwarded, in `X-ClientCert`. With both flags off the nginx ingress needs no configuration snippet and leaves the headers as they are.
* Other Gateway API implementations: the auth server routes always remove `X-ClientCert`, and also `X-Forwarded-Client-Cert` and `X-Forwarded-Tls-Client-Cert` unless listed in `gateway-api.routes.trustedClientCertHeaders`. List a header only when the gateway verifies client certificates and removes or overwrites a client-supplied value of that header on every request, including requests without a certificate. Envoy-based gateways sanitize `X-Forwarded-Client-Cert` by default, but not `X-Forwarded-Tls-Client-Cert`.
* nginx also returns 403 without a verified certificate for variants of the protected paths: `/jans-auth/restv1/register/` or `/jans-auth/restv1/register;x` when `authServerProtectedRegister` is on, and `/jans-auth/restv1/token/` when `authServerProtectedToken` is on and `authServerProtectedTokenCertOptional` is off.
* Istio: the routes remove `X-ClientCert` and `X-Forwarded-Tls-Client-Cert`; Istio sanitizes `X-Forwarded-Client-Cert` itself.

The charts configure client certificate verification only for the nginx ingress and NGINX Gateway Fabric. The Istio gateway they create uses `SIMPLE` TLS, and other Gateway API implementations need their own client certificate settings.

### Local mode

Step 1 is the server login page (`/login.xhtml`), checked against local users. The install creates none; add them as shown for the [Admin UI](#admin-ui) user, without `customAttributes`. Step 2 is the consent page `/ob/consent.xhtml`, which shows the TPP name and the intent id. **Allow** completes the authorization; **Deny** returns `access_denied` to the TPP.

The consent page ships in the Cloud-Native auth-server image at `/opt/jans/jetty/jans-auth/custom/pages/ob/consent.xhtml`. The VM installer does not ship it. On a VM install, copy it out of the `gluufederation/openbanking-auth-server` image, which needs the same registry credentials as the Cloud-Native install, to the same path, owned by the user that runs `jans-auth`:

```bash
mkdir -p /opt/jans/jetty/jans-auth/custom/pages/ob
docker create --name ob-auth gluufederation/openbanking-auth-server:<tag>
docker cp ob-auth:/opt/jans/jetty/jans-auth/custom/pages/ob/consent.xhtml /opt/jans/jetty/jans-auth/custom/pages/ob/
docker rm ob-auth
chown -R jetty:jetty /opt/jans/jetty/jans-auth/custom/pages/ob
```

The shipped page shows only the TPP name and the intent id. Replace it with a page that reads the intent from the bank's consent API, shows the permissions and accounts, and records the decision. Keep the form id `consentForm` and the button ids `allow` and `deny`. To replace it on Kubernetes, mount a ConfigMap at that file with `subPath`, so the other custom pages stay in place. A `subPath` mount is not updated when the ConfigMap changes; restart the pod after a change.

### External mode

1. The script redirects the user to the internal OP with a per-request `state`, `nonce` and PKCE (`S256`) challenge, plus the `intent_id` parameter. The internal OP must accept `intent_id`.
2. The internal OP authenticates the user, collects consent and redirects to `https://<FQDN>/jans-auth/postlogin.htm` with a `code`.
3. The script checks `state`, redeems the code with `client_secret_basic`, and validates the `id_token` signature, `iss`, `aud`, `exp` and `nonce`. The discovery document's `issuer` must equal `op_issuer`.
4. The user is mapped to one local account per internal OP subject.

#### Register the AS at the internal OP

Create a client at the internal OP with:

* grant type `authorization_code`, response type `code`
* redirect URI `https://<FQDN>/jans-auth/postlogin.htm`
* token endpoint authentication `client_secret_basic`
* PKCE `S256` accepted
* `id_token` signed with an RSA or EC key published in the OP's `jwks_uri` (HMAC-signed id_tokens are not accepted)

Set `op_intent_claim` and have the OP return the consented intent in that id_token claim. Without it, the AS cannot check that the user consented to the intent in the request.

### Script properties

| Property | Required | Value |
|---|---|---|
| `auth_mode` | yes | `local` or `external`. |
| `redirect_url` | external | Authorization endpoint of the internal OP with `client_id`, `redirect_uri`, `response_type` (`code`), `scope` (include `openid`) and any extra parameters such as `acr_values`. `state`, `nonce` and PKCE values in it are ignored, and `response_type` is always sent as `code`. |
| `op_issuer` | external | Issuer of the internal OP. The token endpoint and JWKS are read from its discovery document. |
| `op_client_secret` | external | Client secret of the AS at the internal OP. Keep it hidden. |
| `op_intent_claim` | recommended | `id_token` claim that must equal `openbanking_intent_id`, so the OP confirms which intent the user consented to. |
| `op_token_endpoint` | no | Overrides the token endpoint from discovery. Not present by default; add it as a new property. |
| `op_jwks_uri` | no | Overrides the JWKS URI from discovery. Not present by default; add it as a new property. |

The `op_` properties and `redirect_url` are used only in `external` mode.

Example `redirect_url`:

```text
https://idp.example.org/authorize?client_id=ob-as&redirect_uri=https%3A%2F%2F<FQDN>%2Fjans-auth%2Fpostlogin.htm&scope=openid&response_type=code
```

Update the properties with `jans-cli` or `curl` as described above. The script reloads on the next script refresh.

With `curl`, read the script, change only its properties and send it back. This keeps the script body and its other properties. Get a token with the `https://jans.io/oauth/config/scripts.admin` scope as shown in [Managing scripts with CURL](curl.md), then set:

```bash
TOKEN=<access_token>
API=https://<FQDN>/jans-config-api/api/v1/config/scripts
SETPROP='def setprop($k; $v; $hide):
  if any(.configurationProperties[]; .value1 == $k)
  then .configurationProperties |= map(if .value1 == $k then .value2 = $v | .hide = $hide else . end)
  else .configurationProperties += [{"value1": $k, "value2": $v, "hide": $hide}]
  end;'
```

For `local` mode:

```bash
curl -sf "$API/inum/A51E-76DA" -H "Authorization: Bearer $TOKEN" \
  --cert client.crt --key client.key \
| jq "$SETPROP"' setprop("auth_mode"; "local"; false) | .revision += 1' \
| curl -sf -o /dev/null -w '%{http_code}\n' -X PUT "$API" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  --cert client.crt --key client.key --data @-
```

For `external` mode, first read the internal OP client secret in its own step:

```bash
read -rs -p "Internal OP client secret: " OP_SECRET && export OP_SECRET && echo
```

Then:

```bash
curl -sf "$API/inum/A51E-76DA" -H "Authorization: Bearer $TOKEN" \
  --cert client.crt --key client.key \
| jq --arg issuer "https://idp.example.org" \
     --arg authz "https://idp.example.org/authorize?client_id=ob-as&redirect_uri=https%3A%2F%2F<FQDN>%2Fjans-auth%2Fpostlogin.htm&scope=openid&response_type=code" \
     --arg claim "openbanking_intent_id" "$SETPROP"'
  if ($ENV.OP_SECRET // "") == "" then error("OP_SECRET is empty") else . end
  | setprop("auth_mode"; "external"; false) | setprop("redirect_url"; $authz; false)
  | setprop("op_issuer"; $issuer; false) | setprop("op_intent_claim"; $claim; false)
  | setprop("op_client_secret"; $ENV.OP_SECRET; true) | .revision += 1
' \
| { body=$(cat); [ -n "$body" ] && printf '%s' "$body" \
  | curl -sf -o /dev/null -w '%{http_code}\n' -X PUT "$API" \
    -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
    --cert client.crt --key client.key --data @-; }

unset OP_SECRET
```

The secret is read without echo and passed through the environment and a pipe, so it does not land in shell history, the process list or a file. The update is skipped when the secret is empty or the script cannot be read, and the response, which contains the secret, is discarded; only the HTTP status is printed.

!!! note "Upgrades"
    On Cloud-Native upgrades the persistence loader:

    * replaces Open Banking scripts that still match a shipped version,
    * adds missing properties such as `auth_mode` (set from `CN_OB_AUTH_MODE`, empty by default),
    * adds the `ob_intent_post_authn` script,
    * attaches the update token and `ob_intent_post_authn` scripts to clients registered through DCR.

    Open Banking logins fail until `auth_mode` and the properties of its mode are set, so plan them with the upgrade. Scripts that were modified locally are left as they are and a warning is logged. `CN_OB_FORCE_SCRIPTS_UPGRADE` replaces every modified Open Banking script (authentication, registration, update token and introspection); set it for one run and remove it afterwards:

    ```yaml
    persistence:
      usrEnvs:
        normal:
          CN_OB_FORCE_SCRIPTS_UPGRADE: "true"
    ```

    A Job's pod template cannot be changed. Before the upgrade that adds the variable and before the one that removes it, wait until the completed persistence Job is deleted (`jobTtlSecondsAfterFinished`, 300 seconds by default) or delete it with `kubectl delete job`.

### Client registration script properties

Before it registers a TPP, the client registration script (`client_registration`, inum `DAA9-B788`) checks that the AS's own software statement is active in the OB Directory. It gets a token from `tokenUrl` with an `RS256` `private_key_jwt` assertion over mTLS and queries `tppUrl`. The software statement ID is the CN of the transport certificate. The installed values are placeholders, so every DCR request is refused until `tokenUrl` points at your OB Directory.

On Cloud-Native installs, set `global.cnObDcr` in the chart values. The persistence loader then sets every property below. It sets them again only when the `cnObDcr` values change, so changes made with `jans-cli` or curl in between are kept. The loader runs only when its Job is created: before an upgrade that changes `cnObDcr`, wait until the completed persistence Job is deleted (`jobTtlSecondsAfterFinished`, 300 seconds by default) or delete it with `kubectl delete job`.

| Property | Value | Set from |
|---|---|---|
| `tokenUrl`, `aud` | OB Directory token endpoint, also the assertion audience. | `cnObDcr.tokenUrl` |
| `tppUrl` | OB Directory SCIM `OBThirdPartyProviders` endpoint. | `cnObDcr.tppUrl` |
| `jwks_endpoint` | OB Directory JWKS, used to verify the software statement and the DCR request. | `cnObDcr.jwksUri` |
| `clientScopes` | Scopes requested from the OB Directory. | `cnObDcr.clientScopes`, if set |
| `keyId` | `kid` of the AS signing key at the OB Directory. | `cnObDcr.keyId`, else `cnObStaticSigningKeyKid` |
| `signingKey` | `/etc/certs/ob-dcr-signing.key`: `cnObExtSigningJwksKey` as unencrypted PKCS#8, written by the auth server on start. | fixed |
| `transportKeyStore`, `transportKeyStorePassword` | `/etc/certs/ob-transport.pkcs12`, built from `cnObTransportCrt` and `cnObTransportKey`, and its generated password, hidden. | fixed |
| `trustKeyStore`, `trustKeyStorePassword` | `/etc/certs/ob-dcr-truststore.p12`, built from `cnObCaCerts` by the auth server on start, and its password, hidden. | fixed |

`signingCert` is required but not used. A refused registration returns `invalid_client_metadata`; the reason is in `jans-auth_script.log`.

To change a property by hand, use the `setprop` filter above on `$API/inum/DAA9-B788`, and pass passwords with `hide` set to `true`.
