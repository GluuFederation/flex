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

    | **Certificate / Key**                                     | **Description**                                                                                    | **Override Property Name**        |
    | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------- |
    | OB Root CA `obrootca.pem`                             | Used to build the OB transport truststore.                                                         | `cnObTransportTrustStore`         |
    | OB Issuing CA `obissuingca.pem`                       | Used to build the OB transport truststore.                                                         | `cnObTransportTrustStore`         |
    | OB Signing CA `obsigningca.pem`                       | Used to build the OB transport truststore.                                                         | `cnObTransportTrustStore`         |
    | OB CA bundle `ob-ca-certs.pem`                        | OB Issuing CA and Root CA in one PEM. Imported into the JVM cacerts to trust the OB Directory keystore serving the signing JWKS. | `cnObCaCerts`                     |
    | OB AS Transport key `obtransport.key`                 | Used for mTLS. This is also added to the JVM.                                                      | `cnObTransportKey`                |
    | OB AS Transport crt `obtransport.pem`                 | Used for mTLS. This is also added to the JVM.                                                      | `cnObTransportCrt`                |
    | OB transport truststore `ob-transport-truststore.p12` | Generated from the OB Root CA, Issuing CA, and Signing CA. Used in SSA validation.                 | `cnObTransportTrustStore`         |
    | OB AS signing crt `obsigning.pem`                    | Used for SSA validation and provided through the external signing JWKS configuration.              | `cnObExtSigningJwksCrt`           |
    | OB AS signing key `obsigning.key`                     | Used for SSA validation and provided through the external signing JWKS configuration.              | `cnObExtSigningJwksKey`           |
    | OB AS signing key passphrase                         | Passphrase used to unlock the OB AS signing key.                                                   | `cnObExtSigningJwksKeyPassPhrase` |
    | OB AS signing JWKS URI                               | URI where the external signing public keys are published.                                          | `cnObExtSigningJwksUri`           |
    | External signing key ID (`kid`)                       | Identifies the signing key used in outgoing JWTs.                                                  | `cnObStaticSigningKeyKid`         |
    | Internal signing alias                                | JVM/JKS alias used to locate the Open Banking private signing key. Should match the signing `kid`. | `cnObInternalSigningAlias`        |
    | OB AS transport key passphrase                        | Passphrase used to unlock the OB AS transport private key.                                         | `cnObTransportKeyPassPhrase`      |
    | OB transport alias                                    | Alias for the Open Banking transport certificate/key inside the JVM.                               | `cnObTransportAlias`              |

* The signing JWKS URI must be reachable from the cluster over HTTPS with a certificate from a CA in `ob-ca-certs.pem`. The auth server downloads it at startup and does not start if it cannot.

### 2. Prepare the certificates

1.  base64 encode all `.pem` and `.key` files.

    ```bash
    cat obsigning.pem | base64 | tr -d '\n' > obsigningbase64.pem
    cat obsigning.key | base64 | tr -d '\n' > obsigningbase64.key
    cat obtransport.pem | base64 | tr -d '\n' > obtransportbase64.pem
    cat obtransport.key | base64 | tr -d '\n' > obtransportbase64.key
    ```

1.  Generate the transport truststore `ob-transport-truststore.p12`. `keytool` imports one certificate per call, so import each CA with its own alias. Keep the store password: it is the `trustKeyStorePassword` of the client registration script.

    ```bash
    read -rsp "Truststore password: " TRUST_PW && export TRUST_PW && echo
    for ca in obrootca obissuingca obsigningca; do
      keytool -importcert -noprompt -storetype PKCS12 -keystore ob-transport-truststore.p12 \
        -storepass:env TRUST_PW -alias $ca -file $ca.pem
    done
    keytool -list -storetype PKCS12 -keystore ob-transport-truststore.p12 -storepass:env TRUST_PW
    unset TRUST_PW
    ```

    The list shows three `trustedCertEntry` entries.

1.  base64 encode the `ob-transport-truststore.p12`

    ```bash
    cat ob-transport-truststore.p12 | base64 | tr -d '\n' > obtransporttruststorebase64.pem
    ```

1.  Create the OB CA bundle from the OB Issuing CA and OB Root CA, then base64 encode it. The auth-server imports it into the JVM cacerts so it can fetch `cnObExtSigningJwksUri` from the OB Directory keystore without a PKIX error.

    ```bash
    cat obissuingca.pem obrootca.pem > ob-ca-certs.pem
    cat ob-ca-certs.pem | base64 | tr -d '\n' > obcacertsbase64.pem
    ```

1.  base64 encode the passphrases of `obsigning.key` and `obtransport.key`. Run once per key; the passphrase is read without echo, so it stays out of shell history:

    ```bash
    read -rsp "Passphrase: " PW && echo && printf %s "$PW" | base64 | tr -d '\n'; echo; unset PW
    ```

1.  Configure your Signing Key IDs: You must define both the external identifier for your signing key and its internal Java Keystore label. To ensure the system correctly maps the outgoing signature to the internal private key, these two values must be identical:

    - `cnObStaticSigningKeyKid` (External ID): This is the unique Key ID (kid) provided by your Open Banking Directory (e.g., `XkwIzWy44xWSlcWnMiEc8iq9s2G`). Gluu stamps this ID onto the header of outgoing JWTs so receiving parties know which public key to fetch from your JWKS URI. This exact kid must exist at your published JWKS endpoint.

    - `cnObInternalSigningAlias` (Internal Label): This is the internal label ("alias") used by the Authorization Server to locate your private key inside its local Java Keystore (.jks). Set this to match your kid value exactly(`cnObStaticSigningKeyKid`).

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
    # OB CAs for the install: cat obissuingca.pem obrootca.pem obsigningca.pem | base64 | tr -d '\n'
    # replaced by the full ca.crt after step 5
    caCert: <base64 OB CAs>
  additionalConfig:
    nginx:
      enableClientCertSnippets: true
```

`ca.crt` also holds the web server CA, which exists only after install. Step 5 sets `caCert` to the full `ca.crt` with a `helm upgrade`.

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

1.  Add the values from step 2:

    ```yaml
    global:
      # -- Open banking external signing jwks uri. Used in SSA Validation.
      cnObExtSigningJwksUri: "https://mykeystore.openbanking.wow/xxxxx/xxxxx.jwks"
      # -- Open banking external signing jwks AS certificate authority string. Used in SSA Validation. This must be encoded using base64. Used when `.global.cnObExtSigningJwksUri` is set.
      cnObExtSigningJwksCrt: <base64 string in obsigningbase64.pem>
      # -- Open banking external signing jwks AS key string. Used in SSA Validation. This must be encoded using base64. Used when `.global.cnObExtSigningJwksUri` is set.
      cnObExtSigningJwksKey: <base64 string in obsigningbase64.key>
      # -- Open banking external signing jwks AS key passphrase to unlock provided key. This must be encoded using base64. Used when `.global.cnObExtSigningJwksUri` is set.
      cnObExtSigningJwksKeyPassPhrase: <base64 string passphrase of obsigningbase64.key>
      # -- External Key ID (kid) stamped onto the header of outgoing JWTs. This tells receiving parties which public key to fetch from your JWKS URI to verify the signature.
      cnObStaticSigningKeyKid: "XkwIzWy44xWSlcWnMiEc8iq9s2G"
      # -- Internal Java Keystore (JKS) alias used to locate the Open Banking private signing key. To ensure correct internal mapping, this string must identically match your `cnObStaticSigningKeyKid`.
      cnObInternalSigningAlias: "XkwIzWy44xWSlcWnMiEc8iq9s2G"
      # -- Open banking AS transport crt. Used in SSA Validation. This must be encoded using base64.
      cnObTransportCrt: <base64 string in obtransportbase64.pem>
      # -- Open banking AS transport key. Used in SSA Validation. This must be encoded using base64.
      cnObTransportKey: <base64 string in obtransportbase64.key>
      # -- Open banking AS transport key passphrase to unlock AS transport key. This must be encoded using base64.
      cnObTransportKeyPassPhrase: <base64 string passphrase in obtransportbase64.key>
      # -- Open banking transport Alias used inside the JVM.
      cnObTransportAlias: ""
      # -- Open banking AS transport truststore crt. This is normally generated from the OB issuing CA, OB Root CA and Signing CA. Used when .global.cnObExtSigningJwksUri is set. Used in SSA Validation. This must be encoded using base64.
      cnObTransportTrustStore: <base64 string in obtransporttruststorebase64.pem>
      # -- Open banking Issuing and Root CA certificates bundle in PEM format. Imported into the auth-server JVM cacerts. This must be encoded using base64.
      cnObCaCerts: <base64 string in obcacertsbase64.pem>
    ```

1.  Set the user authentication mode, `local` or `external`; see [Configure user authentication and consent](configuration-instructions.md#configure-user-authentication-and-consent):

    ```yaml
    persistence:
      usrEnvs:
        normal:
          CN_OB_AUTH_MODE: local
    ```

1.  Mount the key the client registration script signs with, as described in [Client registration script properties](configuration-instructions.md#client-registration-script-properties).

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

    `authServerProtectedTokenCertOptional` stays `false` in `openbanking-values.yaml`, so `/jans-auth/restv1/token` returns `403` without a verified certificate. The Admin UI needs it `true`; see [Admin UI](configuration-instructions.md#admin-ui) before changing it.

### 5. Install

```bash
helm install gluu oci://ghcr.io/gluufederation/charts/gluu \
  --version replace-flex-version -n gluu -f openbanking-values.yaml
```

The classic chart repository still resolves, if you already use it:

```bash
helm repo add gluu-flex https://docs.gluu.org/charts
helm repo update
helm install gluu gluu-flex/gluu -n gluu -f openbanking-values.yaml
```

The mTLS endpoints verify client certificates against `ca.crt` in the `tls-ob-ca-certificates` secret, and refuse them until it exists. `ca.crt` holds the OB CAs, which issue TPP certificates, and the web server CA, which issues the client certificates for `jans-cli` and [curl](curl.md). For more information read [here](https://kubernetes.github.io/ingress-nginx/examples/auth/client-certs/).

During a fresh install, the configuration job uses the web server certificate and key mounted as files. If there are none, it downloads the certificate from the FQDN and generates an empty key file. If that fails too, it generates a self-signed CA, certificate and key:

| certificates and keys of interest in https | Notes                                      |
| ----------------------------------------  | ------------------------------------------ |
| web_https.crt         | (nginx) web server certificate. This is commonly referred to as server.crt |
| web_https.key         | (nginx) web server key. This is commonly referred to as server.key |
| web_https.csr         | (nginx) web server certificate signing request. This is commonly referred to as server.csr |
| web_https_ca.crt      | Certificate authority certificate that signed/signs the web server certificate. |
| web_https_ca.key      | Certificate authority key that signed/signs the web server certificate.|

Once the configuration job has stored them in the `cn` secret, create `tls-ob-ca-certificates`:

```bash
until kubectl get secret cn -n gluu -o jsonpath='{.data.ssl_ca_cert}' 2>/dev/null | grep -q .; do sleep 10; done
kubectl get secret cn -n gluu --template={{.data.ssl_ca_cert}} | base64 -d > web_https_ca.crt
kubectl get secret cn -n gluu --template={{.data.ssl_cert}} | base64 -d > web_https.crt
kubectl get secret cn -n gluu --template={{.data.ssl_key}} | base64 -d > web_https.key
cat web_https_ca.crt obissuingca.pem obrootca.pem obsigningca.pem > ca.crt
kubectl create secret generic tls-ob-ca-certificates -n gluu --from-file=tls.crt=web_https.crt --from-file=tls.key=web_https.key --from-file=ca.crt=ca.crt
```

Wait for the auth server:

```bash
kubectl rollout status deploy/gluu-auth-server -n gluu --timeout=15m
```

With NGINX Gateway Fabric, set `gateway-api.gateway.caCert` in `openbanking-values.yaml` to the output of `base64 -w0 ca.crt` and apply it, so the gateway also accepts client certificates from the web server CA:

```bash
helm upgrade gluu oci://ghcr.io/gluufederation/charts/gluu \
  --version replace-flex-version -n gluu -f openbanking-values.yaml
kubectl rollout restart deployment gluu-gateway-nginx -n gluu
kubectl rollout status deployment gluu-gateway-nginx -n gluu
```

The gateway reads the CA file only at start, so restart it after every `caCert` change.

### 6. Configure the Open Banking scripts

1.  `auth_mode` is set from `CN_OB_AUTH_MODE`. In `external` mode also set the internal OP properties; see [Script properties](configuration-instructions.md#script-properties).

1.  Set the client registration script properties. DCR is refused until they point at your OB Directory; see [Client registration script properties](configuration-instructions.md#client-registration-script-properties). The `transportKeyStorePassword` is the keystore password generated at install:

    ```bash
    kubectl get secret cn -n gluu --template={{.data.auth_openid_jks_pass}} | base64 -d
    ```

1.  Run the checks in [Testing the setup](#testing-the-setup).

## Upgrading the chart

Changes in the auth server routes when an existing installation moves to this chart version:

* ingress-nginx with `authServerProtectedToken` or `authServerProtectedRegister` on: the main `/jans-auth` ingress also gets a configuration snippet, so the controller must allow snippets as described above. Variants of the protected paths now return `403` without a verified certificate: `/jans-auth/restv1/register;x` or `/jans-auth/restv1;x/register` when `authServerProtectedRegister` is on, and `/jans-auth/restv1/token/` or `/jans-auth/restv1;x/token` when `authServerProtectedToken` is on and `authServerProtectedTokenCertOptional` is off.
* Gateway API: `X-Forwarded-Client-Cert` and `X-Forwarded-Tls-Client-Cert` are removed on the auth server routes. If your gateway verifies client certificates, sets one of them, and removes or overwrites a client-supplied value of it on every request, list it in `gateway-api.routes.trustedClientCertHeaders`.
* Istio: `X-ClientCert` and `X-Forwarded-Tls-Client-Cert` are removed on the auth server routes.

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

1.  Get a token with the `https://jans.io/oauth/config/write-all` scope. The config-api client is not granted `https://jans.io/oauth/jans-auth-server/config/properties.write`. To pass the mTLS network boundary, use a client certificate from a CA in `ca.crt`, such as the `client.crt` from [Managing scripts with CURL](curl.md). curl prompts for the passphrase of an encrypted key:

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
