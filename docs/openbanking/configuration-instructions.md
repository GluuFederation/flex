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

## Configure the internal authentication and consent service

The `urn:openbanking:psd2:sca` person authentication script (inum `A51E-76DA`) delegates user authentication and consent to the bank's internal OpenID Provider. The Open Banking AS acts as an OpenID Connect client of that provider:

1. The TPP sends a signed request object carrying `openbanking_intent_id`.
2. The script redirects the user to the internal OP with a per-request `state`, `nonce` and PKCE (`S256`) challenge, plus the `intent_id` parameter.
3. The internal OP authenticates the user, collects consent and redirects to `https://<FQDN>/jans-auth/postlogin.htm` with a `code`.
4. The script checks `state`, redeems the code with `client_secret_basic`, and validates the `id_token` signature, `iss`, `aud`, `exp` and `nonce`.
5. The user is mapped to one local account per internal OP subject, and `openbanking_intent_id` is added to the AS tokens.

Login with this ACR is refused until `op_issuer` and `op_client_secret` are set.

### Register the AS at the internal OP

Create a client at the internal OP with:

* grant type `authorization_code`, response type `code`
* redirect URI `https://<FQDN>/jans-auth/postlogin.htm`
* token endpoint authentication `client_secret_basic`
* PKCE `S256` accepted
* `id_token` signed with a key published in the OP's `jwks_uri`

### Script properties

| Property | Required | Value |
|---|---|---|
| `redirect_url` | yes | Authorization endpoint of the internal OP with `client_id`, `redirect_uri`, `response_type` (`code`), `scope` (include `openid`) and any extra parameters such as `acr_values`. `state`, `nonce` and PKCE values in it are ignored, and `response_type` is always sent as `code`. |
| `op_issuer` | yes | Issuer of the internal OP. The token endpoint and JWKS are read from its discovery document. |
| `op_client_secret` | yes | Client secret of the AS at the internal OP. Keep it hidden. |
| `op_intent_claim` | no | `id_token` claim that must equal `openbanking_intent_id`, so the OP confirms which intent the user consented to. |
| `op_token_endpoint` | no | Overrides the token endpoint from discovery. |
| `op_jwks_uri` | no | Overrides the JWKS URI from discovery. |

Example `redirect_url`:

```text
https://idp.example.org/authorize?client_id=ob-as&redirect_uri=https%3A%2F%2F<FQDN>%2Fjans-auth%2Fpostlogin.htm&scope=openid&response_type=code
```

Update the properties with `jans-cli` or `curl` as described above. The script reloads on the next script refresh.

With `curl`, read the script, change only its properties and send it back. This keeps the script body and its other properties. Get a token with the `https://jans.io/oauth/config/scripts.write` scope as shown in [Managing scripts with CURL](curl.md), then:

```bash
TOKEN=<access_token>
API=https://<FQDN>/jans-config-api/api/v1/config/scripts
read -rs -p "Internal OP client secret: " OP_SECRET && export OP_SECRET && echo

curl -s "$API/inum/A51E-76DA" -H "Authorization: Bearer $TOKEN" \
  --cert client.crt --key client.key \
| jq --arg issuer "https://idp.example.org" '
  def setprop($k; $v; $hide):
    if any(.configurationProperties[]; .value1 == $k)
    then .configurationProperties |= map(if .value1 == $k then .value2 = $v | .hide = $hide else . end)
    else .configurationProperties += [{"value1": $k, "value2": $v, "hide": $hide}]
    end;
  setprop("op_issuer"; $issuer; false) | setprop("op_client_secret"; $ENV.OP_SECRET; true) | .revision += 1
' \
| curl -s -X PUT "$API" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  --cert client.crt --key client.key --data @-

unset OP_SECRET
```

The secret is read without echo and passed through the environment and a pipe, so it does not land in shell history, the process list or a file.

!!! note "Upgrades"
    On Cloud-Native upgrades the persistence loader replaces Open Banking scripts that still match a shipped version and adds missing properties such as `op_issuer` and `op_client_secret`. Scripts that were modified locally are left as they are and a warning is logged; set `CN_OB_FORCE_SCRIPTS_UPGRADE` on the persistence job to replace them:

    ```yaml
    persistence:
      usrEnvs:
        normal:
          CN_OB_FORCE_SCRIPTS_UPGRADE: "true"
    ```
