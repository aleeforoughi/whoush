#!/usr/bin/env bash
# At start (root, qooe-one-keys.service): the provider keys from Parameter Store (/qooe/one/*) into /srv/qooe-one/keys.env, mode 600, owned by the app.
# Values are never printed.
set -euo pipefail
OUT=/srv/qooe-one/keys.env
TMP=$(mktemp)
aws ssm get-parameters-by-path --path /qooe/one/ --with-decryption --region us-east-2 --output json \
  | python3 -c 'import json,sys; [print(p["Name"].rsplit("/",1)[1]+"="+p["Value"]) for p in json.load(sys.stdin)["Parameters"]]' > "$TMP"
install -m 600 -o qooeone -g qooeone "$TMP" "$OUT"; rm -f "$TMP"
echo "keys: $(wc -l < "$OUT") from Parameter Store"
