## Generate/install keys and certs for Gluu Open Banking Identity Platform

This section covers details about setting up the keys and certificates in Cloud-Native distribution.

* For MTLS keys, see the document that demonstrates [enabling mTLS in nginx ingress](https://gluu.org/docs/openbanking/install-cn/#enabling-mtls-in-ingress-nginx).

Remember, MTLS is needed not only for the TPPs to call the authorization and token endpoints for OpenID Connect flows, but also by clients that are calling the configuration API.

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

* The TPP sends a signed request object carrying `claims.id_token.openbanking_intent_id`. The script verifies its signature with the TPP keys and requires `client_id` in it to match the request and `exp` to be in the future.
* A session authorizes one intent. The post-authentication script `ob_intent_post_authn` (inum `B0B1-7A3E`) is attached to clients registered through DCR and forces authentication and consent again when a session is reused for another intent.
* `openbanking_intent_id` is added to the id_token, the access token and the introspection response. It is stored with the grant's tokens, so tokens obtained with a refresh token keep it after the session ends.
* The id_token `sub` is the intent id.
* This ACR reads the intent from the `request` parameter, so it does not work with pushed authorization requests (`request_uri`), although PAR itself stays enabled (see [PAR and JARM](par-jarm.md)).
* Neither mode checks the intent against the bank's consent store. The consent page in local mode, or the internal OP in external mode, must check that the intent exists, belongs to the TPP and is awaiting authorisation, and must record the decision.

!!! warning "FAPI settings apply to every client"
    The persistence loader applies these settings once, on install or on the first upgrade with this version, and records `ob_fapi_config_applied` so later changes are kept:

    * `fapiCompatibility` and `forceSignedRequestObject`: every authorization request needs a signed request object.
    * `tokenEndpointAuthMethodsSupported`: only `private_key_jwt` and `tls_client_auth`.
    * `tokenEndpointAuthSigningAlgValuesSupported` and `requestObjectSigningAlgValuesSupported`: `PS256` and `ES256`.
    * `idTokenSigningAlgValuesSupported` and `authorizationSigningAlgValuesSupported`: `PS256`.
    * `defaultSignatureAlgorithm`: `PS256`.
    * `requirePkce`: `false`. FAPI 1.0 Advanced needs PKCE only with PAR, where it is still enforced.

    They apply to all clients of this server, not only TPPs. Other clients, including ones that use `client_secret_basic` or send no request object, must be changed accordingly.

### Local mode

Step 1 is the server login page (`/login.xhtml`), checked against local users. Step 2 is the consent page `/ob/consent.xhtml`, which shows the TPP name and the intent id. **Allow** completes the authorization; **Deny** returns `access_denied` to the TPP.

The consent page ships in the Cloud-Native auth-server image at `/opt/jans/jetty/jans-auth/custom/pages/ob/consent.xhtml`. On a VM install copy it to the same path. The shipped page shows only the intent id. Replace it with a page that reads the intent from the bank's consent API, shows the permissions and accounts, and records the decision. Keep the form id `consentForm` and the button ids `allow` and `deny`. To replace it on Kubernetes, mount a ConfigMap at that file with `subPath`, so the other custom pages stay in place. A `subPath` mount is not updated when the ConfigMap changes; restart the pod after a change.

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

With `curl`, read the script, change only its properties and send it back. This keeps the script body and its other properties. Get a token with the `https://jans.io/oauth/config/scripts.write` scope as shown in [Managing scripts with CURL](curl.md), then set:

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
