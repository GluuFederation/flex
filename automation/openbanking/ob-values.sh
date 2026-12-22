#!/usr/bin/env bash
# Print the Open Banking certificate values for the Helm chart.
#
#   (umask 077; ./ob-values.sh -d <dir> -k <kid> -j <jwks uri> > ob-certs-values.yaml)
#
# <dir> holds obsigning.pem, obsigning.key, obtransport.pem, obtransport.key,
# obrootca.pem and obissuingca.pem; obsigningca.pem and client-ca.pem (CA of the
# client certificates for jans-cli and curl) are optional. Key passphrases are
# read from the terminal.
set -euo pipefail

usage() { echo "usage: $0 -d DIR -k KID -j JWKS_URI" >&2; exit 2; }

dir="" kid="" jwks=""
while getopts d:k:j: opt; do
  case $opt in
    d) dir=$OPTARG ;;
    k) kid=$OPTARG ;;
    j) jwks=$OPTARG ;;
    *) usage ;;
  esac
done
[ -n "$dir" ] && [ -n "$kid" ] && [ -n "$jwks" ] || usage

for f in obsigning.pem obsigning.key obtransport.pem obtransport.key obrootca.pem obissuingca.pem; do
  [ -f "$dir/$f" ] && [ -r "$dir/$f" ] || { echo "missing or unreadable $dir/$f" >&2; exit 1; }
done
for f in obsigningca.pem client-ca.pem; do
  [ ! -e "$dir/$f" ] || [ -r "$dir/$f" ] || { echo "unreadable $dir/$f" >&2; exit 1; }
done

b64() { base64 < "$1" | tr -d '\n'; }

# prints the base64 passphrase after checking it opens the key
passphrase() {
  local key=$1 pw
  read -rsp "Passphrase of $(basename "$key") (empty if none): " pw
  echo >&2
  if ! OB_PW=$pw openssl pkey -in "$key" -passin env:OB_PW -noout 2>/dev/null; then
    echo "wrong passphrase for $key" >&2
    exit 1
  fi
  printf %s "$pw" | base64 | tr -d '\n'
}

signing_pin=$(passphrase "$dir/obsigning.key")
transport_pin=$(passphrase "$dir/obtransport.key")

cas=("$dir/obrootca.pem" "$dir/obissuingca.pem")
[ -f "$dir/obsigningca.pem" ] && cas+=("$dir/obsigningca.pem")
# echo keeps PEM blocks apart when a file lacks a final newline
ca_bundle=$(for ca in "${cas[@]}"; do cat "$ca" || exit 1; echo; done | base64 | tr -d '\n')
client_ca=""
[ -f "$dir/client-ca.pem" ] && client_ca=$(b64 "$dir/client-ca.pem")
signing_crt=$(b64 "$dir/obsigning.pem")
signing_key=$(b64 "$dir/obsigning.key")
transport_crt=$(b64 "$dir/obtransport.pem")
transport_key=$(b64 "$dir/obtransport.key")

cat <<YAML
global:
  cnObExtSigningJwksUri: "$jwks"
  cnObExtSigningJwksCrt: $signing_crt
  cnObExtSigningJwksKey: $signing_key
  cnObExtSigningJwksKeyPassPhrase: "$signing_pin"
  cnObStaticSigningKeyKid: "$kid"
  cnObInternalSigningAlias: "$kid"
  cnObTransportCrt: $transport_crt
  cnObTransportKey: $transport_key
  cnObTransportKeyPassPhrase: "$transport_pin"
  cnObCaCerts: $ca_bundle
  cnObClientCaCerts: "$client_ca"
YAML
