#!/usr/bin/env bash
# Installs or updates Qooe One on its own machine (Ubuntu 24.04). Run as root with the code in /srv/qooe-one/{app,web}.
# Idempotent: tools once; the service restarts on every deploy. Data lives in /srv/qooe-one/data and survives deploys.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
D=/srv/qooe-one
APP=$D/app
id qooeone >/dev/null 2>&1 || useradd --system --create-home --home-dir $D/home --shell /usr/sbin/nologin qooeone
mkdir -p $D/data/projects $D/data/media $D/tmp $D/home

if ! swapon --show | grep -q /swapfile; then                   # t3.small has 2 GB
  fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q /swapfile /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
if [ ! -f $D/.tools-1 ]; then                                  # system tools, once
  apt-get update -y
  apt-get install -y ffmpeg curl unzip ca-certificates python3
  if ! node -v 2>/dev/null | grep -q '^v22'; then
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y nodejs
  fi
  touch $D/.tools-1
fi
# The quote signing key: made once on this machine, never leaves it.
if [ ! -s $D/secret.env ]; then
  umask 077; echo "QUOTE_SIGNING_SECRET=$(head -c 48 /dev/urandom | base64 | tr -d '\n=+/')" > $D/secret.env
fi
chown qooeone:qooeone $D/secret.env; chmod 600 $D/secret.env
# The bundle is built on a Mac: Next's image module (sharp) gets its Linux build here, same version.
SHARP=$(node -p "require('$D/web/node_modules/sharp/package.json').version" 2>/dev/null || true)
if [ -n "$SHARP" ] && [ ! -d $D/web/node_modules/@img/sharp-linux-x64 ]; then
  # installed apart (the app's own package.json would make npm resolve the whole tree), then its Linux parts copied in
  S=$D/sharp-$SHARP
  [ -d $S/node_modules/@img/sharp-linux-x64 ] || { mkdir -p $S && (cd $S && npm install --no-audit --no-fund --no-package-lock "sharp@$SHARP" >/dev/null); }
  mkdir -p $D/web/node_modules/@img && cp -a $S/node_modules/@img/sharp-linux-x64 $S/node_modules/@img/sharp-libvips-linux-x64 $D/web/node_modules/@img/ \
    || echo "sharp $SHARP: Linux build not installed"
fi
chown -R qooeone:qooeone $D/data $D/tmp $D/home $D/web
chmod -R a+rX $APP

install -m 644 $APP/deploy/one/qooe-one.env /etc/qooe-one.env
for u in qooe-one-keys.service qooe-one-web.service qooe-one-idle.service qooe-one-idle.timer; do
  install -m 644 $APP/deploy/one/$u /etc/systemd/system/$u
done
chmod +x $APP/deploy/one/*.sh
systemctl daemon-reload
systemctl enable qooe-one-keys qooe-one-web qooe-one-idle.timer >/dev/null 2>&1
systemctl restart qooe-one-keys qooe-one-web
systemctl start qooe-one-idle.timer
for i in $(seq 1 40); do curl -fsS -o /dev/null http://127.0.0.1:3798/one 2>/dev/null && break; sleep 1; done
echo "web $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3798/one)"
