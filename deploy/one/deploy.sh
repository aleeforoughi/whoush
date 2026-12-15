#!/usr/bin/env bash
# Ships Qooe One to its machine: the committed code only (git archive: no .env.local, no local data, no uncommitted work), built for /one
# as a self-contained Next server on the SSD (the Mac disk is kept free), plus the licensed files kept out of git (IRANSans, on-device models).
# Starts the machine when it is asleep. Usage: deploy/one/deploy.sh   (needs `aws login`; run deploy/one/provision.sh once first)
set -euo pipefail
export AWS_REGION=us-east-2
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
HERE="$ROOT/deploy/one"
ST="$HERE/state.json"
IID=$(python3 -c "import json;print(json.load(open('$ST'))['instance'])")
BUCKET=$(python3 -c "import json;print(json.load(open('$ST'))['bucket'])")
WORK="${QOOE_ONE_BUILD_DIR:-/Volumes/SSKData/AgentData/tmp/qooe-one-build}"
export TMPDIR="${QOOE_ONE_TMP:-/Volumes/SSKData/AgentData/tmp}"
SHA=$(git -C "$ROOT" rev-parse --short HEAD)
BUILD="$(date -u +%Y%m%d-%H%M%S)-$SHA"
[ -z "$(git -C "$ROOT" status --porcelain -- deploy/one next.config.ts)" ] || { echo "commit deploy/one and next.config.ts first" >&2; exit 1; }

echo "· building $SHA for /one"
mkdir -p "$WORK/src"
A="$WORK/arch"; rm -rf "$A" && mkdir -p "$A" && git -C "$ROOT" archive HEAD | tar -x -C "$A"
rsync -a --delete --exclude node_modules --exclude .next "$A/" "$WORK/src/"                     # exactly the committed code
rsync -a --delete "$ROOT/node_modules/" "$WORK/src/node_modules/"                             # only what changed since last time
rsync -a "$ROOT/public/fonts/" "$WORK/src/public/fonts/"                                      # licensed, not in git
rsync -a --delete "$ROOT/public/models/" "$WORK/src/public/models/"                           # on-device models, not in git
rm -rf "$A"
(cd "$WORK/src" && QOOE_ONE_BASE_PATH=/one QOOE_ONE_STANDALONE=1 NEXT_TELEMETRY_DISABLED=1 npx next build >"$WORK/build.log" 2>&1) \
  || { tail -30 "$WORK/build.log" >&2; exit 1; }
OUT="$WORK/out"; rm -rf "$OUT" && mkdir -p "$OUT/web" "$OUT/app/deploy"
cp -a "$WORK/src/.next/standalone/." "$OUT/web/"
mkdir -p "$OUT/web/.next" && cp -a "$WORK/src/.next/static" "$OUT/web/.next/static"
cp -a "$WORK/src/public" "$OUT/web/public"
rm -rf "$OUT/web/node_modules/@img/"*darwin* 2>/dev/null || true       # the Mac's image module; the server never uses it
cp -a "$WORK/src/deploy/one" "$OUT/app/deploy/one"
echo "$BUILD" > "$OUT/app/BUILD"
TGZ="$WORK/qooe-one-$BUILD.tgz"
COPYFILE_DISABLE=1 tar --no-xattrs --no-mac-metadata -czf "$TGZ" -C "$OUT" app web
echo "· bundle $(du -h "$TGZ" | cut -f1)"
aws s3 cp "$TGZ" "s3://$BUCKET/one/qooe-one-$BUILD.tgz" --only-show-errors && rm -f "$TGZ"

S=$(aws ec2 describe-instances --instance-ids $IID --query 'Reservations[0].Instances[0].State.Name' --output text)
if [ "$S" != running ]; then echo "· starting the machine ($S)"; aws ec2 start-instances --instance-ids $IID >/dev/null; aws ec2 wait instance-running --instance-ids $IID; fi
for i in $(seq 1 60); do
  [ "$(aws ssm describe-instance-information --filters Key=InstanceIds,Values=$IID --query 'InstanceInformationList[0].PingStatus' --output text 2>/dev/null)" = Online ] && break; sleep 5
done
P="$TMPDIR/qooe-one-ssm-$$.json"
python3 "$HERE/commands.py" "$BUCKET" "one/qooe-one-$BUILD.tgz" > "$P"
CID=$(aws ssm send-command --instance-ids $IID --document-name AWS-RunShellScript --timeout-seconds 3600 --parameters "file://$P" --query Command.CommandId --output text)
rm -f "$P"
echo "· build $BUILD · command $CID"
for i in $(seq 1 240); do
  S=$(aws ssm get-command-invocation --command-id "$CID" --instance-id $IID --query Status --output text 2>/dev/null || echo Pending)
  case "$S" in Success|Failed|Cancelled|TimedOut) break;; esac; sleep 5
done
aws ssm get-command-invocation --command-id "$CID" --instance-id $IID --query '[Status,StandardOutputContent,StandardErrorContent]' --output text | tail -20
