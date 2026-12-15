#!/usr/bin/env bash
# From the Mac: copies Qooe One's own switches from the app's .env.local into Parameter Store (/qooe/one/*, SecureString). Provider keys are NOT
# copied: the machine reads the shared Qooe keys from /qooe/shared/ (keys-from-ssm.sh; qooe-keys 2.0, owner rule 2026-12-14).
# Values never pass through the command line or the screen: each goes in a 600 file on the SSD that is deleted at once. Needs `aws login`.
set -euo pipefail
export AWS_REGION=us-east-2
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
T=$(mktemp -d "${QOOE_ONE_TMP:-/Volumes/SSKData/AgentData/tmp}/qooe-one-keys.XXXXXX"); chmod 700 "$T"; trap 'rm -rf "$T"' EXIT
NAMES="LLM_ASTRA_ENABLED"
for k in $NAMES; do
  ROOT="$ROOT" K="$k" OUT="$T/p.json" python3 -I -c '
import json,os,re
k=os.environ["K"];v=None
for line in open(os.environ["ROOT"]+"/.env.local"):
    m=re.match(r"^"+k+r"=(.*)$",line.rstrip("\n"))
    if m: v=m.group(1).strip().strip("\"").strip("'"'"'")
if v:
    fd=os.open(os.environ["OUT"],os.O_WRONLY|os.O_CREAT|os.O_TRUNC,0o600)
    os.write(fd,json.dumps({"Name":"/qooe/one/"+k,"Value":v,"Type":"SecureString","Overwrite":True}).encode()); os.close(fd)
' 
  if [ -s "$T/p.json" ]; then aws ssm put-parameter --cli-input-json "file://$T/p.json" >/dev/null && echo "· $k"; rm -f "$T/p.json"; else echo "· $k: not set, skipped"; fi
done
