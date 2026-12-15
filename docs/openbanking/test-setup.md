# Test Install without Open Banking Certificates

Install the Open Banking distribution with a self-signed test PKI and a mock OB Directory, then check that dynamic client registration (DCR), mTLS and token issuance work. Use it to validate the setup before you have certificates from an OB Directory, then follow [Cloud-Native](install-cn.md) for the real install.

!!! warning
    Test only. The test CA, the mock OB Directory, the database without persistent storage and the shared ingress controller with snippets enabled are not safe for production.

## Requirements

* A Linux host with 4 CPU, 8 GB RAM and root access. These steps were tested on Ubuntu 22.04 with k3s.
* Registry credentials for the private `gluufederation/openbanking-auth-server` and `gluufederation/openbanking-persistence-loader` images.
* `openssl`, `keytool`, `jq`, `curl` and Python 3 with `requests` and `cryptography`:

    ```bash
    apt-get install -y openssl openjdk-17-jre-headless jq curl python3-requests python3-cryptography
    ```

Run every step in one `bash` shell, from the same directory. Keep `NS` as `gluu`: the `auth-tls-secret` annotations in `openbanking-values.yaml` name that namespace. Set `OB_TAG` to the latest [Open Banking release](https://github.com/GluuFederation/openbanking/releases):

```bash
export NS=gluu FQDN=demoexample.gluu.org OB_TAG=6.7.0-3
mkdir -p ~/ob-test && cd ~/ob-test
```

## 1. Cluster, ingress and database

Skip what you already have. Install k3s and Helm:

```bash
curl -sfL https://get.k3s.io | INSTALL_K3S_EXEC="--disable traefik --write-kubeconfig-mode 644" sh -
mkdir -p ~/.kube && cp /etc/rancher/k3s/k3s.yaml ~/.kube/config
curl -fsSL https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | bash
```

Install ingress-nginx with configuration snippets allowed. The Open Banking ingresses need them. In production use a dedicated controller instead, as described in [Cloud-Native](install-cn.md#3-ingress-controller):

```bash
helm repo add ingress-nginx https://kubernetes.github.io/ingress-nginx
helm install ingress-nginx ingress-nginx/ingress-nginx -n ingress-nginx --create-namespace \
  --set controller.allowSnippetAnnotations=true \
  --set controller.config.annotations-risk-level=Critical
```

Run MySQL with the service name and database that `openbanking-values.yaml` expects:

```bash
printf %s "$(openssl rand -hex 12)" > mysql.pw && chmod 600 mysql.pw
kubectl create secret generic mysql-pw -n default --from-file=pw=mysql.pw
kubectl apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata: {name: mysql, namespace: default}
spec:
  selector: {matchLabels: {app: mysql}}
  template:
    metadata: {labels: {app: mysql}}
    spec:
      containers:
      - name: mysql
        image: mysql:8.4
        env:
        - {name: MYSQL_ROOT_PASSWORD, valueFrom: {secretKeyRef: {name: mysql-pw, key: pw}}}
        - {name: MYSQL_DATABASE, value: gluu}
        - {name: MYSQL_USER, value: gluu}
        - {name: MYSQL_PASSWORD, valueFrom: {secretKeyRef: {name: mysql-pw, key: pw}}}
        ports: [{containerPort: 3306}]
---
apiVersion: v1
kind: Service
metadata: {name: my-release-mysql, namespace: default}
spec:
  selector: {app: mysql}
  ports: [{port: 3306}]
EOF
kubectl rollout status deploy/mysql -n default --timeout=5m
```

## 2. Test PKI

One test root CA stands in for the OB Root, Issuing and Signing CAs. It issues:

| File | Stands in for |
|---|---|
| `obsigning.pem`, `obsigning.key` | OB AS signing certificate and key, with a passphrase |
| `obtransport.pem`, `obtransport.key` | OB AS transport certificate and key, with a passphrase |
| `tpp.pem`, `tpp.key` | Transport certificate of a TPP |
| `obdir.pem`, `obdir.key` | TLS certificate of the mock OB Directory |

`dir-sig.key` signs software statements as the OB Directory, and `tpp-sig.key` signs the TPP's registration requests.

```bash
mkdir -p pki && cd pki
printf %s "$(openssl rand -hex 12)" > pass && chmod 600 pass
openssl req -x509 -newkey rsa:2048 -nodes -keyout rootca.key -out rootca.pem -days 365 -subj "/CN=Test OB Root CA"

issue() {  # issue <name> <subject> [dns name] [passphrase file]
  if [ -n "$4" ]; then enc="-passout file:$4"; else enc="-nodes"; fi
  openssl req -newkey rsa:2048 $enc -keyout $1.key -out $1.csr -subj "$2"
  if [ -n "$3" ]; then echo "subjectAltName=DNS:$3" > $1.ext; else echo "basicConstraints=CA:FALSE" > $1.ext; fi
  openssl x509 -req -in $1.csr -CA rootca.pem -CAkey rootca.key -CAcreateserial -days 365 -extfile $1.ext -out $1.pem
}
issue obsigning "/CN=test-as-signing" "" pass
issue obtransport "/CN=test-as-0001/O=Test Bank" "" pass
issue tpp "/CN=tpp-0001/O=Test TPP"
issue obdir "/CN=obdir.default.svc.cluster.local" obdir.default.svc.cluster.local

openssl genrsa -out dir-sig.key 2048
openssl genrsa -out tpp-sig.key 2048
cp rootca.pem ob-ca-certs.pem
keytool -importcert -noprompt -alias obrootca -file rootca.pem -storetype PKCS12 \
  -keystore ob-transport-truststore.p12 -storepass "$(cat pass)"
openssl pkcs8 -topk8 -nocrypt -in obsigning.key -passin file:pass -out obsigning-pkcs8.key
cd ..
```

## 3. Mock OB Directory

The auth server downloads `cnObExtSigningJwksUri` at startup and does not start if it cannot, so the JWKS must be reachable before you install. The mock directory serves it, with the endpoints the client registration script calls:

| Path | Serves |
|---|---|
| `/jwks.json` | The AS signing key, for `cnObExtSigningJwksUri` |
| `/keystore/openbanking.jwks` | Directory and TPP signing keys, for the script's `jwks_endpoint` |
| `/tpp/org.jwks` | TPP signing key, the `org_jwks_endpoint` of the software statement |
| `/as/token.oauth2` | A token for any request, for the script's `tokenUrl` |
| `/scim/v2/OBThirdPartyProviders/...` | An active software statement for any ID, for the script's `tppUrl` |

It accepts any client certificate and assertion. A real OB Directory checks both.

```bash
python3 - <<'EOF'
import base64, json
from cryptography import x509
from cryptography.hazmat.primitives import serialization

def b64(n):
    return base64.urlsafe_b64encode(n.to_bytes((n.bit_length() + 7) // 8, "big")).rstrip(b"=").decode()

def jwk(pub, kid, **extra):
    n = pub.public_numbers()
    return {"kty": "RSA", "use": "sig", "alg": "PS256", "kid": kid, "n": b64(n.n), "e": b64(n.e), **extra}

def pub(f):
    return serialization.load_pem_private_key(open(f, "rb").read(), None).public_key()

c = x509.load_pem_x509_certificate(open("pki/obsigning.pem", "rb").read())
x5c = [base64.b64encode(c.public_bytes(serialization.Encoding.DER)).decode()]
tpp = jwk(pub("pki/tpp-sig.key"), "tpp-sig-1")
json.dump({"keys": [jwk(c.public_key(), "ob-test-signing", x5c=x5c)]}, open("jwks.json", "w"))
json.dump({"keys": [jwk(pub("pki/dir-sig.key"), "dir-sig-1"), tpp]}, open("directory.jwks", "w"))
json.dump({"keys": [tpp]}, open("tpp.jwks", "w"))
EOF

cat > obdir.py <<'EOF'
import http.server, json, ssl

FILES = {"/jwks.json": "jwks.json", "/keystore/openbanking.jwks": "directory.jwks", "/tpp/org.jwks": "tpp.jwks"}

class Handler(http.server.BaseHTTPRequestHandler):
    def reply(self, code, body):
        b = body.encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        path = self.path.split("?")[0]
        if path in FILES:
            return self.reply(200, open("/data/" + FILES[path]).read())
        if path.startswith("/scim/v2/OBThirdPartyProviders"):
            return self.reply(200, json.dumps({"totalResults": 1}))
        self.reply(404, "{}")

    def do_POST(self):
        self.rfile.read(int(self.headers.get("Content-Length", 0)))
        if self.path.startswith("/as/token.oauth2"):
            return self.reply(200, json.dumps({"access_token": "test", "token_type": "Bearer", "expires_in": 300}))
        self.reply(404, "{}")

ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
ctx.load_cert_chain("/tls/tls.crt", "/tls/tls.key")
server = http.server.HTTPServer(("0.0.0.0", 443), Handler)
server.socket = ctx.wrap_socket(server.socket, server_side=True)
server.serve_forever()
EOF

kubectl create secret tls obdir-tls -n default --cert=pki/obdir.pem --key=pki/obdir.key
kubectl create configmap obdir -n default --from-file=obdir.py --from-file=jwks.json \
  --from-file=directory.jwks --from-file=tpp.jwks
kubectl apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata: {name: obdir, namespace: default}
spec:
  selector: {matchLabels: {app: obdir}}
  template:
    metadata: {labels: {app: obdir}}
    spec:
      containers:
      - name: obdir
        image: python:3.12-alpine
        command: ["python3", "-u", "/data/obdir.py"]
        volumeMounts: [{name: data, mountPath: /data}, {name: tls, mountPath: /tls}]
      volumes:
      - {name: data, configMap: {name: obdir}}
      - {name: tls, secret: {secretName: obdir-tls}}
---
apiVersion: v1
kind: Service
metadata: {name: obdir, namespace: default}
spec:
  selector: {app: obdir}
  ports: [{port: 443}]
EOF
kubectl rollout status deploy/obdir -n default --timeout=5m
```

## 4. Values

Create the namespace, the registry secret and the secret holding the key the client registration script signs with:

```bash
kubectl create namespace $NS
read -rp "Registry username: " REG_USER && read -rsp "Registry password: " REG_PW && echo
kubectl create secret docker-registry regcred -n $NS --docker-server=https://index.docker.io/v1/ \
  --docker-username="$REG_USER" --docker-password="$REG_PW"
unset REG_PW
kubectl create secret generic ob-dcr-signing-key -n $NS --from-file=obsigning-pkcs8.key=pki/obsigning-pkcs8.key
```

Download `openbanking-values.yaml` and write the test overrides. Every `cnOb*` value is base64 encoded, passphrases included:

```bash
wget https://raw.githubusercontent.com/GluuFederation/flex/vreplace-flex-version/charts/gluu/openbanking-values.yaml
LB_IP=$(kubectl get svc ingress-nginx-controller -n ingress-nginx -o jsonpath='{.status.loadBalancer.ingress[0].ip}')
b64() { base64 -w0 < "$1"; }
cat > ob-test-values.yaml <<EOF
auth-server:
  image:
    tag: "$OB_TAG"
    pullSecrets: [{name: regcred}]
  volumes:
    - name: ob-dcr-signing-key
      secret: {secretName: ob-dcr-signing-key}
  volumeMounts:
    - name: ob-dcr-signing-key
      mountPath: /etc/certs/obdir
      readOnly: true
persistence:
  image:
    tag: "$OB_TAG"
    pullSecrets: [{name: regcred}]
  usrEnvs:
    normal:
      CN_OB_AUTH_MODE: local
config:
  configmap:
    cnSqldbUserPassword: "$(cat mysql.pw)"
global:
  fqdn: $FQDN
  lbIp: "$LB_IP"
  cloud:
    testEnvironment: true
  cnObExtSigningJwksUri: https://obdir.default.svc.cluster.local/jwks.json
  cnObExtSigningJwksCrt: $(b64 pki/obsigning.pem)
  cnObExtSigningJwksKey: $(b64 pki/obsigning.key)
  cnObExtSigningJwksKeyPassPhrase: $(b64 pki/pass)
  cnObStaticSigningKeyKid: ob-test-signing
  cnObInternalSigningAlias: ob-test-signing
  cnObTransportCrt: $(b64 pki/obtransport.pem)
  cnObTransportKey: $(b64 pki/obtransport.key)
  cnObTransportKeyPassPhrase: $(b64 pki/pass)
  cnObTransportAlias: obtransport
  cnObTransportTrustStore: $(b64 pki/ob-transport-truststore.p12)
  cnObCaCerts: $(b64 pki/ob-ca-certs.pem)
nginx-ingress:
  ingress:
    hosts: [$FQDN]
    tls: [{secretName: tls-certificate, hosts: [$FQDN]}]
EOF
chmod 600 ob-test-values.yaml
```

`ob-test-values.yaml` holds the database password and the test keys. Keep it private.

## 5. Install

```bash
helm install gluu oci://ghcr.io/gluufederation/charts/gluu --version replace-flex-version \
  -n $NS -f openbanking-values.yaml -f ob-test-values.yaml
```

The mTLS ingresses verify client certificates against `ca.crt` in the `tls-ob-ca-certificates` secret. Create it as soon as the configuration job has generated the web certificate. `ca.crt` holds the web CA, which `jans-cli` and [curl](curl.md) client certificates are issued from, and the test root CA, which stands in for the OB CAs:

```bash
until kubectl get secret cn -n $NS -o jsonpath='{.data.ssl_ca_cert}' 2>/dev/null | grep -q .; do sleep 10; done
kubectl get secret cn -n $NS -o jsonpath='{.data.ssl_ca_cert}' | base64 -d > web_https_ca.crt
kubectl get secret cn -n $NS -o jsonpath='{.data.ssl_cert}' | base64 -d > web_https.crt
kubectl get secret cn -n $NS -o jsonpath='{.data.ssl_key}' | base64 -d > web_https.key
cat web_https_ca.crt pki/rootca.pem > ca.crt
kubectl create secret generic tls-ob-ca-certificates -n $NS \
  --from-file=tls.crt=web_https.crt --from-file=tls.key=web_https.key --from-file=ca.crt=ca.crt
kubectl rollout status deploy/gluu-auth-server -n $NS --timeout=15m
kubectl rollout status deploy/gluu-config-api -n $NS --timeout=15m
```

`FQDN` is not in DNS, so map it to the load balancer on this host:

```bash
echo "$LB_IP $FQDN" >> /etc/hosts
```

## 6. Point DCR at the mock directory

The client registration script refuses every registration until its properties point at an OB Directory. Get a config-api token. `/jans-auth/restv1/token` requires a client certificate, so use the TPP one:

```bash
CURL="curl -s --cacert web_https_ca.crt"
MTLS="--cert pki/tpp.pem --key pki/tpp.key"
CLIENT_ID=$(kubectl get cm cn -n $NS -o jsonpath='{.data.jca_client_id}')
CLIENT_PW=$(kubectl get secret cn -n $NS -o jsonpath='{.data.jca_client_pw}' | base64 -d)
TOKEN=$($CURL $MTLS -u "$CLIENT_ID:$CLIENT_PW" https://$FQDN/jans-auth/restv1/token \
  -d grant_type=client_credentials --data-urlencode scope=https://jans.io/oauth/config/scripts.admin | jq -r .access_token)
```

Set the properties described in [Client registration script properties](configuration-instructions.md#client-registration-script-properties):

```bash
export JKS_PW=$(kubectl get secret cn -n $NS -o jsonpath='{.data.auth_openid_jks_pass}' | base64 -d)
export TRUST_PW=$(cat pki/pass)
API=https://$FQDN/jans-config-api/api/v1/config/scripts
DIR=https://obdir.default.svc.cluster.local
$CURL $MTLS "$API/inum/DAA9-B788" -H "Authorization: Bearer $TOKEN" \
| jq --arg dir "$DIR" '
  def setprop($k; $v; $hide):
    if any(.configurationProperties[]; .value1 == $k)
    then .configurationProperties |= map(if .value1 == $k then .value2 = $v | .hide = $hide else . end)
    else .configurationProperties += [{"value1": $k, "value2": $v, "hide": $hide}]
    end;
  setprop("tokenUrl"; $dir + "/as/token.oauth2"; false)
  | setprop("tppUrl"; $dir + "/scim/v2/OBThirdPartyProviders/"; false)
  | setprop("jwks_endpoint"; $dir + "/keystore/openbanking.jwks"; false)
  | setprop("keyId"; "test-as-signing"; false)
  | setprop("signingKey"; "/etc/certs/obdir/obsigning-pkcs8.key"; false)
  | setprop("transportKeyStore"; "/etc/certs/ob-transport.pkcs12"; false)
  | setprop("transportKeyStorePassword"; $ENV.JKS_PW; true)
  | setprop("trustKeyStore"; "/etc/certs/ob-transport-truststore.p12"; false)
  | setprop("trustKeyStorePassword"; $ENV.TRUST_PW; true)
  | .revision += 1' \
| $CURL $MTLS -o /dev/null -w '%{http_code}\n' -X PUT "$API" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" --data @-
unset JKS_PW TRUST_PW
```

It prints `200`. The auth server reloads the script within about two minutes; until then DCR fails with `The software_statement is malformed or invalid`. Wait before the next step.

## 7. Check the setup

The discovery document lists the Open Banking ACR and `PS256`:

```bash
$CURL https://$FQDN/jans-auth/.well-known/openid-configuration \
  | jq '{acr_values_supported, id_token_signing_alg_values_supported}'
```

`ob-test.py` registers a TPP through DCR with `tls_client_auth` and gets a token with its certificate:

```bash
cat > ob-test.py <<'EOF'
import base64, json, sys, time, uuid
import requests
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding

ISS = "https://" + sys.argv[1]
AUTH = ISS + "/jans-auth/restv1"
DIR = "https://obdir.default.svc.cluster.local"
CA, CERT = "web_https_ca.crt", ("pki/tpp.pem", "pki/tpp.key")
SID, CB = "tpp-0001", "https://example.org/cb"
failed = 0


def b64(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def sign(claims, keyfile, kid):
    key = serialization.load_pem_private_key(open(keyfile, "rb").read(), None)
    si = b64(json.dumps({"alg": "PS256", "kid": kid, "typ": "JWT"}).encode()) + "." + b64(json.dumps(claims).encode())
    return si + "." + b64(key.sign(si.encode(), padding.PSS(padding.MGF1(hashes.SHA256()), 32), hashes.SHA256()))


def check(name, r, ok):
    global failed
    failed += not ok
    print("%s  %-40s %s %s" % ("PASS" if ok else "FAIL", name, r.status_code, "" if ok else r.text[:200]))


now = int(time.time())
ssa = sign({"iss": "OpenBanking Ltd", "iat": now, "jti": str(uuid.uuid4()), "software_id": SID,
            "software_client_id": SID, "software_roles": ["AISP", "PISP"], "software_redirect_uris": [CB],
            "org_jwks_endpoint": DIR + "/tpp/org.jwks", "software_jwks_endpoint": DIR + "/tpp/org.jwks",
            "org_id": "testorg", "org_name": "Test TPP"}, "pki/dir-sig.key", "dir-sig-1")
request = sign({"iss": SID, "aud": ISS, "iat": now, "exp": now + 300, "jti": str(uuid.uuid4()),
                "redirect_uris": [CB], "token_endpoint_auth_method": "tls_client_auth",
                "tls_client_auth_subject_dn": "CN=tpp-0001,O=Test TPP",
                "grant_types": ["authorization_code", "refresh_token", "client_credentials"],
                "response_types": ["code id_token"], "scope": "openid accounts", "application_type": "web",
                "id_token_signed_response_alg": "PS256", "request_object_signing_alg": "PS256",
                "software_statement": ssa}, "pki/tpp-sig.key", "tpp-sig-1")
jwt = {"Content-Type": "application/jwt"}

r = requests.post(AUTH + "/register", data=request, headers=jwt, verify=CA)
check("DCR without certificate refused", r, r.status_code == 403)
r = requests.post(AUTH + "/register", data=request, headers=jwt, cert=CERT, verify=CA)
check("DCR with TPP certificate", r, r.ok)
if r.ok:
    body = {"grant_type": "client_credentials", "scope": "accounts", "client_id": r.json()["client_id"]}
    r = requests.post(AUTH + "/token", data=body, cert=CERT, verify=CA)
    check("token with TPP certificate", r, r.ok and "access_token" in r.json())
    r = requests.post(AUTH + "/token", data=body, verify=CA)
    check("token without certificate refused", r, r.status_code == 403)
sys.exit(1 if failed else 0)
EOF
python3 ob-test.py $FQDN
```

All four checks print `PASS`. The client id is the CN of the TPP certificate, so a second run fails at registration until you delete client `tpp-0001`, for example in the Admin UI or with `jans-cli`.

If DCR fails with `invalid_client_metadata`, read the reason in the auth server script log:

```bash
kubectl exec -n $NS deploy/gluu-auth-server -- tail -50 /opt/jans/jetty/jans-auth/logs/jans-auth_script.log
```

Then run the checks in [Check the mTLS boundary](install-cn.md#check-the-mtls-boundary) with `client.crt` set to `pki/tpp.pem`, `client.key` set to `pki/tpp.key` and `CLIENT_ID` set to `tpp-0001`.

## Next steps

* Users log in with the server's login page and consent page (`CN_OB_AUTH_MODE: local`); see [Configure user authentication and consent](configuration-instructions.md#configure-user-authentication-and-consent).
* For the real install, get the OB Directory certificates and follow [Cloud-Native](install-cn.md). Set the client registration script properties to the OB Directory endpoints.

Remove the test install:

```bash
helm uninstall gluu -n $NS
kubectl delete namespace $NS
kubectl delete deploy,svc obdir mysql my-release-mysql -n default --ignore-not-found
kubectl delete secret obdir-tls mysql-pw -n default
kubectl delete configmap obdir -n default
sed -i "/ $FQDN\$/d" /etc/hosts
```
