# Cloud-Native

## System Requirements


Use the listing below for a detailed estimation of the minimum required resources. The table contains the default resources recommendation per service. Depending on the use of each service the resources need may increase or decrease.

| Service                        | CPU Unit | RAM   | Processor Type | Required                 |
|--------------------------------|----------|-------|----------------|--------------------------|
| Auth server                    | 2.5      | 2.5GB | 64 Bit         | Yes                      |
| config - job                   | 0.3      | 0.3GB | 64 Bit         | Yes on fresh installs    |
| persistence - job              | 0.3      | 0.3GB | 64 Bit         | Yes on fresh installs    |
| auth-server-key-rotation - job | 0.3      | 0.3GB | 64 Bit         | No [Strongly recommended]|
| cleanup - job                  | 0.3      | 0.3GB | 64 Bit         | No [Strongly recommended]|
| nginx                          | 1        | 1GB   | 64 Bit         | No                       |
| config-api                     | 1        | 1.2GB | 64 Bit         | No                       |

## Installation

Follow the steps in order. To try the setup before you have Open Banking certificates, use [Test install without Open Banking certificates](test-setup.md) first.

The commands use the `gluu` namespace. If you install in another one, replace `gluu` everywhere, including in the `auth-tls-secret` annotations.

### 1. Prerequisites

* A Kubernetes cluster and a database. Follow the [Helm install docs](../install/helm-install/README.md) for your platform; skip their ingress controller and values steps, which are covered below.
* Credentials for the private `gluufederation/openbanking-auth-server` and `gluufederation/openbanking-persistence-loader` images. Create the pull secret:

    ```bash
    kubectl create namespace gluu
    kubectl create secret docker-registry -n gluu regcred --docker-server=https://index.docker.io/v1/ --docker-username=<some-username> --docker-password=<some-password>
    ```

* Official Open Banking certificates. Generate the private keys locally and submit a Certificate Signing Request (CSR) to your Open Banking Directory (e.g., OBIE) to receive the signed certificates. Self-signed certificates are for testing only. You need:

    | **Certificate / Key** | **Description** | **Value** |
    | --- | --- | --- |
    | OB Root CA `obrootca.pem`, OB Issuing CA `obissuingca.pem`, OB Signing CA `obsigningca.pem` | Trusted for TPP certificates, the OB Directory and the signing JWKS. | `cnObCaCerts` |
    | OB AS transport certificate and key `obtransport.pem`, `obtransport.key`, and the key passphrase | mTLS to the OB Directory. | `cnObTransportCrt`, `cnObTransportKey`, `cnObTransportKeyPassPhrase` |
    | OB AS signing certificate and key `obsigning.pem`, `obsigning.key`, and the key passphrase | Signs tokens and the client assertion sent to the OB Directory. | `cnObExtSigningJwksCrt`, `cnObExtSigningJwksKey`, `cnObExtSigningJwksKeyPassPhrase` |
    | Signing JWKS URI | Where the OB Directory publishes the AS signing keys. | `cnObExtSigningJwksUri` |
    | Signing key ID (`kid`) | `kid` of the signing key at the OB Directory. | `cnObStaticSigningKeyKid`, `cnObInternalSigningAlias` |
    | Operator client CA `client-ca.pem` | Issues client certificates for `jans-cli` and curl. Created in step 2. | `cnObClientCaCerts` |

* The signing JWKS URI must be reachable from the cluster over HTTPS with a certificate from one of the OB CAs. The auth server downloads it at startup and does not start if it cannot.

### 2. Prepare the certificates

1.  Put `obrootca.pem`, `obissuingca.pem`, `obsigningca.pem`, `obtransport.pem`, `obtransport.key`, `obsigning.pem` and `obsigning.key` in one directory, for example `ob-certs`.

1.  Create a CA for the client certificates of `jans-cli` and curl, see [Managing scripts with CURL](curl.md). Keep `client-ca.key` safe:

    ```bash
    openssl req -x509 -newkey rsa:4096 -nodes -days 3650 -subj "/CN=OB operator client CA" \
      -keyout ob-certs/client-ca.key -out ob-certs/client-ca.pem
    ```

1.  Generate `ob-certs-values.yaml`. `-k` is the `kid` of the signing key at the OB Directory and `-j` the signing JWKS URI. The script asks for the key passphrases and checks them:

    ```bash
    wget https://raw.githubusercontent.com/GluuFederation/flex/vreplace-flex-version/automation/openbanking/ob-values.sh
    chmod +x ob-values.sh
    (umask 077; ./ob-values.sh -d ob-certs -k XkwIzWy44xWSlcWnMiEc8iq9s2G \
      -j https://keystore.openbanking.org.uk/<org-id>/<software-id>.jwks > ob-certs-values.yaml)
    ```

    The file holds private keys and passphrases. Keep it out of version control.

### 3. Ingress controller

The protected ingresses use the `configuration-snippet` annotation. ingress-nginx must allow it, otherwise the ingresses are rejected. FAPI 1.0 Advanced also limits TLS 1.2 to four cipher suites:

```yaml
controller:
  allowSnippetAnnotations: true
  config:
    annotations-risk-level: Critical
    ssl-protocols: "TLSv1.2 TLSv1.3"
    ssl-ciphers: "ECDHE-RSA-AES128-GCM-SHA256:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES128-GCM-SHA256:DHE-RSA-AES256-GCM-SHA384"
```

!!! warning
    These settings apply to every Ingress served by that controller. Anyone who can create an Ingress for it can inject nginx configuration and read the controller's secrets. Do not enable them on a shared controller. Install a dedicated ingress-nginx controller for Gluu with its own IngressClass, in and limited to the `gluu` namespace so it also watches its own ConfigMap, and point the chart at it. `controller.scope.enabled` only limits what the controller watches. Without `rbac.scope=true` the chart binds a ClusterRole that lets the controller list Secrets in every namespace, so a snippet that reads its service account token exposes them all. An IngressClass does not restrict who can use it, so allow only trusted principals to create Ingresses in the `gluu` namespace:

    ```bash
    helm repo add ingress-nginx https://kubernetes.github.io/ingress-nginx
    helm install ingress-nginx-gluu ingress-nginx/ingress-nginx -n gluu --create-namespace \
      --set controller.ingressClassResource.name=nginx-gluu \
      --set controller.ingressClassResource.controllerValue=k8s.io/ingress-nginx-gluu \
      --set controller.ingressClass=nginx-gluu \
      --set controller.allowSnippetAnnotations=true \
      --set controller.config.annotations-risk-level=Critical \
      --set controller.config.ssl-protocols="TLSv1.2 TLSv1.3" \
      --set controller.config.ssl-ciphers="ECDHE-RSA-AES128-GCM-SHA256:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES128-GCM-SHA256:DHE-RSA-AES256-GCM-SHA384" \
      --set controller.scope.enabled=true \
      --set controller.scope.namespace=gluu \
      --set rbac.scope=true
    ```

    Replace `gluu` with the namespace Gluu is installed in. With `rbac.scope=true` the chart creates only a namespaced Role, and the controller cannot read IngressClasses, which are cluster-scoped. Grant that one permission. `kubectl apply` makes the commands safe to rerun, and moves the binding if you reinstall in another namespace:

    ```bash
    kubectl create clusterrole ingress-nginx-gluu-ingressclass \
      --verb=get,list,watch --resource=ingressclasses.networking.k8s.io \
      --dry-run=client -o yaml | kubectl apply -f -
    kubectl create clusterrolebinding ingress-nginx-gluu-ingressclass \
      --clusterrole=ingress-nginx-gluu-ingressclass \
      --serviceaccount=gluu:ingress-nginx-gluu \
      --dry-run=client -o yaml | kubectl apply -f -
    kubectl rollout restart deployment ingress-nginx-gluu-controller -n gluu
    kubectl rollout status deployment ingress-nginx-gluu-controller -n gluu
    ```

    Check that the controller has no cluster-wide Secret access. This does not show that other namespaces grant it nothing; review their RoleBindings separately:

    ```bash
    kubectl auth can-i list secrets -A --as=system:serviceaccount:gluu:ingress-nginx-gluu  # no
    kubectl auth can-i list secrets -n gluu --as=system:serviceaccount:gluu:ingress-nginx-gluu  # yes
    ```

    Then point the Gluu chart at the new class in `openbanking-values.yaml` (step 4):

    ```yaml
    nginx-ingress:
      ingress:
        ingressClassName: nginx-gluu
    ```

    The dedicated controller gets its own load balancer address. Before installing Gluu, point the FQDN DNS record, `global.lbIp` and `config.configmap.lbAddr` at it:

    ```bash
    kubectl get svc ingress-nginx-gluu-controller -n gluu --output jsonpath='{.status.loadBalancer.ingress[0]}'
    ```

To use NGINX Gateway Fabric instead of ingress-nginx, install it with snippets enabled (`--set nginxGateway.snippets.enable=true`). Snippets carry the same risk as `allowSnippetAnnotations`: anyone who can create a `SnippetsFilter` for that gateway can inject nginx configuration. Then set in `openbanking-values.yaml`:

```yaml
global:
  gateway-api:
    enabled: true
  nginx-ingress:
    enabled: false
gateway-api:
  gateway:
    className: nginx
    verifyClientCertProtection: true
    # for f in ob-certs/{obrootca,obissuingca,obsigningca,client-ca}.pem; do cat "$f"; echo; done | base64 | tr -d '\n'
    caCert: <base64 CA bundle>
  additionalConfig:
    nginx:
      enableClientCertSnippets: true
```

The routes use the same `authServerProtectedToken`, `authServerProtectedRegister` and `authServerProtectedTokenCertOptional` flags as the nginx ingress. NGINX Gateway Fabric rejects a certificate from a CA outside `caCert` during the TLS handshake with `400`, on every endpoint of the FQDN.

Other Gateway API implementations and the chart's Istio gateway do not verify client certificates, so TPPs cannot authenticate with mTLS through them. Their routes remove client-supplied certificate headers; see [Admin UI](configuration-instructions.md#admin-ui) for which headers and `gateway-api.routes.trustedClientCertHeaders`.

### 4. Configure `openbanking-values.yaml`

1.  Download the Open Banking values file:

    ```bash
    wget https://raw.githubusercontent.com/GluuFederation/flex/vreplace-flex-version/charts/gluu/openbanking-values.yaml
    ```

1.  Set `global.fqdn`, `global.lbIp`, the `nginx-ingress.ingress.hosts` and the database settings under `config.configmap` for your platform, as in the [Helm install docs](../install/helm-install/README.md).

1.  Set the images and the pull secret. Use the latest [Open Banking release](https://github.com/GluuFederation/openbanking/releases) as the tag:

    ```yaml
    auth-server:
      image:
        repository: gluufederation/openbanking-auth-server
        tag: <ob-release>
        pullSecrets:
          - name: regcred
    persistence:
      image:
        repository: gluufederation/openbanking-persistence-loader
        tag: <ob-release>
        pullSecrets:
          - name: regcred
    ```

1.  Point client registration at your OB Directory. Client registration is refused until `tokenUrl` is set. The persistence loader sets the client registration script properties from these values; see [Client registration script properties](configuration-instructions.md#client-registration-script-properties):

    ```yaml
    global:
      cnObDcr:
        tokenUrl: https://matls-sso.openbanking.org.uk/as/token.oauth2
        tppUrl: https://matls-api.openbanking.org.uk/scim/v2/OBThirdPartyProviders/
        jwksUri: https://keystore.openbanking.org.uk/keystore/openbanking.jwks
    ```

1.  Set the user authentication mode, `local` or `external`; see [Configure user authentication and consent](configuration-instructions.md#configure-user-authentication-and-consent):

    ```yaml
    persistence:
      usrEnvs:
        normal:
          CN_OB_AUTH_MODE: local
    ```

1.  Review the mTLS settings. mTLS is enabled by default in `openbanking-values.yaml` for `/jans-auth/restv1/token` and `/jans-auth/restv1/register` only. Other endpoints on the same FQDN do not require a client certificate:

    ```yaml
    global:
      auth-server:
        ingress:
          authServerProtectedToken: true
          authServerProtectedRegister: true
          authServerProtectedTokenAdditionalAnnotations:
            nginx.ingress.kubernetes.io/auth-tls-verify-client: "optional_no_ca"
            nginx.ingress.kubernetes.io/auth-tls-secret: "gluu/tls-ob-ca-certificates"
            nginx.ingress.kubernetes.io/auth-tls-verify-depth: "10"
            nginx.ingress.kubernetes.io/auth-tls-pass-certificate-to-upstream: "true"
          authServerProtectedRegisterAdditionalAnnotations:
            nginx.ingress.kubernetes.io/auth-tls-verify-client: "optional_no_ca"
            nginx.ingress.kubernetes.io/auth-tls-secret: "gluu/tls-ob-ca-certificates"
            nginx.ingress.kubernetes.io/auth-tls-verify-depth: "10"
            nginx.ingress.kubernetes.io/auth-tls-pass-certificate-to-upstream: "true"
    ```

    These annotations enable [client certificate authentication](https://kubernetes.github.io/ingress-nginx/user-guide/nginx-configuration/annotations/#client-certificate-authentication) for the FQDN. ingress-nginx applies client certificate settings per host, so nginx requests a client certificate on every endpoint of the FQDN. `optional_no_ca` tolerates certificates from an untrusted CA, so endpoints other than token and register work without a certificate or with one nginx cannot chain to `ca.crt`. An expired certificate from a trusted CA can still make nginx return `400` on any endpoint that shares the FQDN. The protected ingresses return `403` unless the certificate verifies against `ca.crt`. If you install in a namespace other than `gluu`, change `auth-tls-secret` to `<namespace>/tls-ob-ca-certificates`, and in the dedicated controller step above use the same namespace for `-n`, `controller.scope.namespace`, the service account in the ClusterRoleBinding and the service lookup.

    Do not add these annotations to `nginx-ingress.ingress.additionalAnnotations`, as that applies them to every ingress.

    With these flags on, the chart adds a configuration snippet to the auth server ingresses. nginx forwards a client certificate to the auth server in `X-ClientCert` only after verifying it against `ca.crt`, and removes `X-ClientCert`, `X-Forwarded-Client-Cert` and `X-Forwarded-Tls-Client-Cert` sent by the client. Your own `configuration-snippet` is appended after the chart's snippet. On the protected ingresses only one of yours is kept: a snippet in `authServerProtectedTokenAdditionalAnnotations` or `authServerProtectedRegisterAdditionalAnnotations` replaces the one in `authServerAdditionalAnnotations`, so repeat any lines you need from it.

    The chart creates the `tls-ob-ca-certificates` secret from `cnObCaCerts` and `cnObClientCaCerts` (`cnObCreateCaSecret: true`).

    `authServerProtectedTokenCertOptional` stays `false` in `openbanking-values.yaml`, so `/jans-auth/restv1/token` returns `403` without a verified certificate. The Admin UI overlay in step 5 turns it on; see [Admin UI](configuration-instructions.md#admin-ui).

### 5. Install

```bash
helm install gluu oci://ghcr.io/gluufederation/charts/gluu \
  --version replace-flex-version -n gluu -f openbanking-values.yaml -f ob-certs-values.yaml
```

To include the Admin UI, add its overlay. It turns on the Admin UI and `authServerProtectedTokenCertOptional`. The ingress then passes token requests without a certificate for every client: OB clients are still refused by the update-token script, while other clients, such as the one jans-cli uses, rely on their client secret alone. The persistence loader creates the `admin` user with the password from `config.adminPassword`, but not while it is the chart default `Test1234#`: set another one in `openbanking-values.yaml` first, or create the first Admin UI user afterward. See [Admin UI](configuration-instructions.md#admin-ui):

```bash
wget https://raw.githubusercontent.com/GluuFederation/flex/vreplace-flex-version/charts/gluu/openbanking-admin-ui-values.yaml
helm install gluu oci://ghcr.io/gluufederation/charts/gluu \
  --version replace-flex-version -n gluu -f openbanking-values.yaml -f ob-certs-values.yaml \
  -f openbanking-admin-ui-values.yaml
```

The classic chart repository still resolves, if you already use it:

```bash
helm repo add gluu-flex https://docs.gluu.org/charts
helm repo update
helm install gluu gluu-flex/gluu -n gluu -f openbanking-values.yaml -f ob-certs-values.yaml
```

Wait for the auth server:

```bash
kubectl rollout status deploy/gluu-auth-server -n gluu --timeout=15m
```

### 6. Check the setup

1.  In `external` mode, set the internal OP properties; see [Script properties](configuration-instructions.md#script-properties). `local` mode needs no script changes.

1.  Run the checks in [Testing the setup](#testing-the-setup).

## Upgrading the chart

Changes in the auth server routes when an existing installation moves to this chart version:

* ingress-nginx with `authServerProtectedToken` or `authServerProtectedRegister` on: the main `/jans-auth` ingress also gets a configuration snippet, so the controller must allow snippets as described above. Variants of the protected paths now return `403` without a verified certificate: `/jans-auth/restv1/register;x` or `/jans-auth/restv1;x/register` when `authServerProtectedRegister` is on, and `/jans-auth/restv1/token/` or `/jans-auth/restv1;x/token` when `authServerProtectedToken` is on and `authServerProtectedTokenCertOptional` is off.
* Gateway API: `X-Forwarded-Client-Cert` and `X-Forwarded-Tls-Client-Cert` are removed on the auth server routes. If your gateway verifies client certificates, sets one of them, and removes or overwrites a client-supplied value of it on every request, list it in `gateway-api.routes.trustedClientCertHeaders`.
* Istio: `X-ClientCert` and `X-Forwarded-Tls-Client-Cert` are removed on the auth server routes.

From this version:

* The chart creates `tls-ob-ca-certificates` when `cnObCreateCaSecret` is `true`, as in `openbanking-values.yaml`. Helm refuses to replace a secret you created. Either set `cnObCreateCaSecret: false` to keep managing it, or put every CA of its `ca.crt` in `cnObCaCerts` and `cnObClientCaCerts` and let Helm adopt it before the upgrade. Helm keeps the secret on rollback and uninstall; delete it by hand when no longer needed:

    ```bash
    kubectl annotate secret tls-ob-ca-certificates -n gluu meta.helm.sh/release-name=gluu meta.helm.sh/release-namespace=gluu
    kubectl label secret tls-ob-ca-certificates -n gluu app.kubernetes.io/managed-by=Helm
    ```

* `cnObTransportTrustStore` is no longer used by the client registration script. The auth server builds its truststore from `cnObCaCerts`, so add the OB Signing CA to `cnObCaCerts` if it is not there.
* The persistence loader creates the `admin` user once, unless `config.adminPassword` is the chart default or `CN_OB_CREATE_ADMIN_USER` is `false` on the persistence job.
* When `cnObDcr.tokenUrl` is set, the persistence loader overwrites the client registration script properties listed in [Client registration script properties](configuration-instructions.md#client-registration-script-properties). It does so again only when the `cnObDcr` values change and a new persistence Job runs: before that upgrade, wait until the completed Job is deleted (`jobTtlSecondsAfterFinished`) or delete it with `kubectl delete job`. A chart rollback does not restore the previous script properties; note them before upgrading and set them back by hand if you roll back.

Upgrade the Open Banking scripts in the same run; see the upgrade notes under [Script properties](configuration-instructions.md#script-properties). Then run the checks in [Check the mTLS boundary](#check-the-mtls-boundary).

## Testing the setup

After successful installation, you can access and test the Gluu Open Banking Platform using either [curl](https://docs.gluu.org/head/openbanking/curl/) or [Jans-CLI](https://docs.gluu.org/head/openbanking/jans-cli/).

### Check the mTLS boundary

Run these against the FQDN after install and after every ingress change. `client.crt` and `client.key` are a TPP transport certificate issued by a CA in `ca.crt`, and `CLIENT_ID` is a client registered with `tls_client_auth` for that certificate.

```bash
FQDN=demoexample.gluu.org
CLIENT_ID=<client id registered with tls_client_auth for client.crt>
CERT=$(jq -sRr @uri < client.crt)
CERT_BASE64=$(sed '/-----BEGIN CERTIFICATE-----/d; /-----END CERTIFICATE-----/d' client.crt | tr -d '\r\n')

# no certificate on register: 403 from nginx
curl -sk -o /dev/null -w "%{http_code}\n" -H "Content-Type: application/jwt" -d x https://$FQDN/jans-auth/restv1/register

# forged certificate headers: each returns 401 invalid_client from the auth server
curl -sk -w "\n%{http_code}\n" -H "X-ClientCert: $CERT" -d client_id=$CLIENT_ID -d token=x https://$FQDN/jans-auth/restv1/revoke
curl -sk -w "\n%{http_code}\n" -H "X-Forwarded-Client-Cert: Hash=00;Cert=\"$CERT\"" -d client_id=$CLIENT_ID -d token=x https://$FQDN/jans-auth/restv1/revoke
curl -sk -w "\n%{http_code}\n" -H "X-Forwarded-Tls-Client-Cert: $CERT_BASE64" -d client_id=$CLIENT_ID -d token=x https://$FQDN/jans-auth/restv1/revoke

# real certificate: 200 with an access token
curl -sk -w "\n%{http_code}\n" --cert client.crt --key client.key -d client_id=$CLIENT_ID -d grant_type=client_credentials https://$FQDN/jans-auth/restv1/token
```

A `200` on any forged-header command means the gateway passes that client-supplied header to the auth server; any client can then pose as a `tls_client_auth` client. With `authServerProtectedTokenCertOptional: false`, `/jans-auth/restv1/token` without a certificate also returns `403`.


### Changing the signing key kid for the AS dynamically


1.  Get a client id and its associated password. We will use the `jans-config-api` client id and secret:

    ```bash
    TESTCLIENT=$(kubectl get cm cn -n gluu --template={{.data.jca_client_id}})
    TESTCLIENTSECRET=$(kubectl get secret cn -n gluu --template={{.data.jca_client_pw}} | base64 -d)
    ```

1.  Get a token with the `https://jans.io/oauth/config/write-all` scope. The config-api client is not granted `https://jans.io/oauth/jans-auth-server/config/properties.write`. To pass the mTLS network boundary, use a client certificate from a CA in `ca.crt`, such as a `client.crt` signed by `client-ca.pem` as in [Managing scripts with CURL](curl.md). curl prompts for the passphrase of an encrypted key:

    ```bash
    TOKEN=$(curl -s -k -u $TESTCLIENT:$TESTCLIENTSECRET https://demoexample.gluu.org/jans-auth/restv1/token -d "grant_type=client_credentials&scope=https://jans.io/oauth/config/write-all" --cert client.crt --key client.key | grep -o '"access_token":"[^"]*' | cut -d'"' -f4)

    echo "My Token is: $TOKEN"
    ```

1.  Add the entry `staticKid` to force the AS to use a specific signing key. Replace `XhCYDfFM7UFXHfykNaLk1aLCnZM` with the kid to use; it must be listed at `https://<FQDN>/jans-auth/restv1/jwks`:

    ```bash
    curl -k -X PATCH "https://demoexample.gluu.org/jans-config-api/api/v1/jans-auth-server/config" \
    -H "accept: application/json" \
    -H "Content-Type: application/json-patch+json" \
    -H "Authorization: Bearer $TOKEN" \
    -d '[{"op":"add","path":"/staticKid","value":"XhCYDfFM7UFXHfykNaLk1aLCnZM"}]'
    ```

1.  Perform a rolling restart for the auth-server and config-api deployments.

    ```bash
    kubectl rollout restart deployment gluu-auth-server -n gluu
    kubectl rollout restart deployment gluu-config-api -n gluu
    ```

    New id_tokens carry the kid in their header.

## Known issues

### Config API rejects JWT access tokens

Config API returns `401 Jwt Signature is Invalid` for JWT access tokens when `cnObExtSigningJwksUri` is set. It swaps the host of the external `jwks_uri` for its own auth server URL, so the JWKS request returns `404`. Opaque access tokens are not affected. Tracked in [JanssenProject/jans#16069](https://github.com/JanssenProject/jans/issues/16069).

Workaround: keep `accessTokenAsJwt` set to `false` on clients that call the Config API. This is the default, and the Admin UI clients use it. Setting `CN_AUTH_BASE_URL` on the Config API does not help.

## Adding custom scopes upon installation

1.  Copy the Open Banking scopes file out of the persistence loader image:

    ```bash
    docker run --rm --entrypoint cat gluufederation/openbanking-persistence-loader:<ob-release> /app/templates/scopes.ldif > scopes.ldif
    ```

1.  Add the custom scopes to the file.

1.  Create a configmap with the scopes file:

    ```bash
    kubectl create cm custom-scopes -n gluu --from-file=scopes.ldif
    ```

1.  Mount the configmap in `openbanking-values.yaml` under `persistence.volumes` and `persistence.volumeMounts`:

    ```yaml
    persistence:
      volumes:
        - name: custom-scopes
          configMap:
            name: custom-scopes
      volumeMounts:
        - name: custom-scopes
          mountPath: /app/templates/scopes.ldif
          subPath: scopes.ldif
    ```

1.  Run `helm install`, or `helm upgrade` if Gluu is already installed.
