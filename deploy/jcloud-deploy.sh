#!/usr/bin/env bash
set -euo pipefail

: "${JCLOUD_HOST:?Set JCLOUD_HOST, for example s.jedutools.io}"
: "${JCLOUD_KEY:?Set JCLOUD_KEY to the local PEM path}"
: "${JCLOUD_KNOWN_HOSTS:?Set JCLOUD_KNOWN_HOSTS to a known_hosts file containing the server host key}"
JCLOUD_PORT="${JCLOUD_PORT:-22}"
JCLOUD_USER="${JCLOUD_USER:-ubuntu}"
TARGET="${JCLOUD_USER}@${JCLOUD_HOST}"
RELEASE="$(git rev-parse --short HEAD)-$(date +%Y%m%d%H%M%S)"
BASE="/var/www/refrigerator-helper"
RELEASE_PATH="$BASE/releases/$RELEASE"
ARCHIVE="$(mktemp)"
REMOTE_CONFIG="/tmp/refrigerator-helper-nginx.conf"
trap 'rm -f "$ARCHIVE"' EXIT

npm run build
tar -C dist -czf "$ARCHIVE" .

SSH_OPTIONS=(-i "$JCLOUD_KEY" -p "$JCLOUD_PORT" -o BatchMode=yes -o IdentitiesOnly=yes -o UserKnownHostsFile="$JCLOUD_KNOWN_HOSTS" -o StrictHostKeyChecking=yes)
SCP_OPTIONS=(-i "$JCLOUD_KEY" -P "$JCLOUD_PORT" -o BatchMode=yes -o IdentitiesOnly=yes -o UserKnownHostsFile="$JCLOUD_KNOWN_HOSTS" -o StrictHostKeyChecking=yes)

ssh "${SSH_OPTIONS[@]}" "$TARGET" "sudo install -d '$RELEASE_PATH'"
ssh "${SSH_OPTIONS[@]}" "$TARGET" "sudo tar -xzf - -C '$RELEASE_PATH' && sudo chmod -R a+rX '$RELEASE_PATH' && sudo ln -sfn '$RELEASE_PATH' '$BASE/current.next' && sudo mv -Tf '$BASE/current.next' '$BASE/current'" < "$ARCHIVE"
scp "${SCP_OPTIONS[@]}" deploy/nginx.conf "$TARGET:$REMOTE_CONFIG"
ssh "${SSH_OPTIONS[@]}" "$TARGET" "sudo install -m 644 '$REMOTE_CONFIG' /etc/nginx/sites-available/refrigerator-helper && sudo ln -sfn /etc/nginx/sites-available/refrigerator-helper /etc/nginx/sites-enabled/refrigerator-helper && sudo rm -f /etc/nginx/sites-enabled/default && sudo nginx -t && sudo systemctl reload nginx && sudo rm -f '$REMOTE_CONFIG'"

printf 'Deployed release %s to %s\n' "$RELEASE" "$TARGET"
