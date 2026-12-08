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

Login with this ACR is refused until `auth_mode` and the properties of that mode are set.

In both modes:

* The TPP sends a signed request object carrying `claims.id_token.openbanking_intent_id`. The script verifies its signature with the TPP keys and checks `exp` and `client_id` before using the intent.
* A session authorizes one intent. The post-authentication script `ob_intent_post_authn` (inum `B0B1-7A3E`) is attached to clients registered through DCR and forces authentication and consent again when a session is reused for another intent.
* `openbanking_intent_id` in the id_token and introspection response comes from the request object the grant was issued for.
* Pushed authorization requests (PAR) are not supported.

!!! note
    The FAPI settings (`fapiCompatibility`, `forceSignedRequestObject`, PS256) apply to every client of this server, not only TPPs.

### Local mode

Step 1 is the server login page (`/login.xhtml`), checked against local users. Step 2 is the consent page `/ob/consent.xhtml`, which shows the TPP name and the intent. **Allow** completes the authorization; **Deny** returns `access_denied` to the TPP.

The consent page ships in the auth-server image at `/opt/jans/jetty/jans-auth/custom/pages/ob/consent.xhtml`. To show the intent details from the bank's consent API, replace it with your own page, for example from a ConfigMap mounted at that path. Keep the form id `consentForm` and the button ids `allow` and `deny`.

### External mode

1. The script redirects the user to the internal OP with a per-request `state`, `nonce` and PKCE (`S256`) challenge, plus the `intent_id` parameter.
2. The internal OP authenticates the user, collects consent and redirects to `https://<FQDN>/jans-auth/postlogin.htm` with a `code`.
3. The script checks `state`, redeems the code with `client_secret_basic`, and validates the `id_token` signature, `iss`, `aud`, `exp` and `nonce`.
4. The user is mapped to one local account per internal OP subject.

#### Register the AS at the internal OP

Create a client at the internal OP with:

* grant type `authorization_code`, response type `code`
* redirect URI `https://<FQDN>/jans-auth/postlogin.htm`
* token endpoint authentication `client_secret_basic`
* PKCE `S256` accepted
* `id_token` signed with a key published in the OP's `jwks_uri`

### Script properties

| Property | Required | Value |
|---|---|---|
| `auth_mode` | yes | `local` or `external`. |
| `redirect_url` | external | Authorization endpoint of the internal OP with `client_id`, `redirect_uri`, `response_type` (`code`), `scope` (include `openid`) and any extra parameters such as `acr_values`. `state`, `nonce` and PKCE values in it are ignored, and `response_type` is always sent as `code`. |
| `op_issuer` | external | Issuer of the internal OP. The token endpoint and JWKS are read from its discovery document. |
| `op_client_secret` | external | Client secret of the AS at the internal OP. Keep it hidden. |
| `op_intent_claim` | no | `id_token` claim that must equal `openbanking_intent_id`, so the OP confirms which intent the user consented to. |
| `op_token_endpoint` | no | Overrides the token endpoint from discovery. |
| `op_jwks_uri` | no | Overrides the JWKS URI from discovery. |

The `op_` properties and `redirect_url` are used only in `external` mode.

Example `redirect_url`:

```text
https://idp.example.org/authorize?client_id=ob-as&redirect_uri=https%3A%2F%2F<FQDN>%2Fjans-auth%2Fpostlogin.htm&scope=openid&response_type=code
```

Update the properties with `jans-cli` or `curl` as described above. The script reloads on the next script refresh.

With `curl`, read the script, change only its properties and send it back. The example below sets up `external` mode; for `local` mode set only `auth_mode`. This keeps the script body and its other properties. Get a token with the `https://jans.io/oauth/config/scripts.write` scope as shown in [Managing scripts with CURL](curl.md), then:

```bash
read -rs -p "Internal OP client secret: " OP_SECRET && export OP_SECRET && echo
```

```bash
TOKEN=<access_token>
API=https://<FQDN>/jans-config-api/api/v1/config/scripts

curl -s "$API/inum/A51E-76DA" -H "Authorization: Bearer $TOKEN" \
  --cert client.crt --key client.key \
| jq --arg issuer "https://idp.example.org" '
  def setprop($k; $v; $hide):
    if any(.configurationProperties[]; .value1 == $k)
    then .configurationProperties |= map(if .value1 == $k then .value2 = $v | .hide = $hide else . end)
    else .configurationProperties += [{"value1": $k, "value2": $v, "hide": $hide}]
    end;
  if ($ENV.OP_SECRET // "") == "" then error("OP_SECRET is empty") else . end
  | setprop("auth_mode"; "external"; false)
  | setprop("op_issuer"; $issuer; false) | setprop("op_client_secret"; $ENV.OP_SECRET; true) | .revision += 1
' \
| { body=$(cat); [ -n "$body" ] && printf '%s' "$body" \
  | curl -sf -o /dev/null -w '%{http_code}\n' -X PUT "$API" \
    -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
    --cert client.crt --key client.key --data @-; }

unset OP_SECRET
```

Run the `read` block on its own first. The secret is read without echo and passed through the environment and a pipe, so it does not land in shell history, the process list or a file. The update is refused when the secret is empty, and the response, which contains the secret, is discarded; only the HTTP status is printed.

!!! note "Upgrades"
    On Cloud-Native upgrades the persistence loader replaces Open Banking scripts that still match a shipped version, adds missing properties such as `auth_mode`, adds the `ob_intent_post_authn` script and attaches it to clients registered through DCR. Open Banking logins fail until `auth_mode` is set, so set it right after the upgrade. Scripts that were modified locally are left as they are and a warning is logged; set `CN_OB_FORCE_SCRIPTS_UPGRADE` on the persistence job to replace them:

    ```yaml
    persistence:
      usrEnvs:
        normal:
          CN_OB_FORCE_SCRIPTS_UPGRADE: "true"
    ```
