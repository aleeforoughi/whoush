#!/usr/bin/env bash
# At start (root, qooe-one-keys.service): the keys into /srv/qooe-one/keys.env, mode 600, owned by the app. Values are never printed.
# Provider keys are the shared Qooe ones (qooe-keys 2.0, owner rule 2026-12-14): ArgoLink for media and GPT, Anthropic for Claude, BytePlus (ARK) as the
# backup, read from /qooe/shared/. Only these names are copied: a forbidden direct key (OpenAI, Gemini, Higgsfield, Kling ...) never reaches the app.
# /qooe/one/ holds only Qooe One's own switches (LLM_ASTRA_ENABLED).
set -euo pipefail
OUT=/srv/qooe-one/keys.env
TMP=$(mktemp)
{
  aws ssm get-parameters --names /qooe/shared/ARGOLINK_API_KEY /qooe/shared/ANTHROPIC_API_KEY /qooe/shared/ARK_API_KEY \
    --with-decryption --region us-east-2 --output json
  aws ssm get-parameters --names /qooe/one/LLM_ASTRA_ENABLED --with-decryption --region us-east-2 --output json
} | python3 -c '
import json,sys
dec=json.JSONDecoder();s=sys.stdin.read();i=0
while i<len(s):
    if s[i].isspace(): i+=1; continue
    o,i=dec.raw_decode(s,i)
    for p in o["Parameters"]: print(p["Name"].rsplit("/",1)[1]+"="+p["Value"])' > "$TMP"
install -m 600 -o qooeone -g qooeone "$TMP" "$OUT"; rm -f "$TMP"
echo "keys: $(cut -d= -f1 "$OUT" | tr '\n' ' ')from Parameter Store"
