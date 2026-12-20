#!/usr/bin/env bash
# Idempotent VM setup for the API. Needs passwordless sudo.
set -euo pipefail

user="${1:-}"
cors="${2:-}"
unit_src="${3:-}"

if [ -z "${user}" ] || [ -z "${cors}" ] || [ -z "${unit_src}" ]; then
  echo "usage: bootstrap-api.sh <ssh-user> <cors-origin> <unit-file>"
  exit 1
fi

node_major=""
if command -v node >/dev/null 2>&1; then
  node_major="$(node -p "process.versions.node.split('.')[0]")"
fi

# Ubuntu's nodejs package can provide Node 22 without npm.
if [ "${node_major}" != "22" ] || ! command -v npm >/dev/null 2>&1; then
  sudo apt-get update
  sudo apt-get install -y ca-certificates curl
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "Node 22 and npm are required after bootstrap."
  exit 1
fi

sudo mkdir -p /opt/fb-army-editor/dist /opt/fb-army-editor/data /var/lib/fb-army-editor
sudo chown -R "${user}:${user}" /opt/fb-army-editor /var/lib/fb-army-editor

if [ ! -f /var/lib/fb-army-editor/armies.json ]; then
  printf '%s\n' '{"armies":[]}' > /var/lib/fb-army-editor/armies.json
fi

tmp_unit="$(mktemp)"
sed \
  -e "s/^User=.*/User=${user}/" \
  -e "s/^Group=.*/Group=${user}/" \
  -e "s|^Environment=CORS_ORIGIN=.*|Environment=CORS_ORIGIN=${cors}|" \
  "${unit_src}" > "${tmp_unit}"
sudo install -m 644 "${tmp_unit}" /etc/systemd/system/fb-api.service
rm -f "${tmp_unit}"

printf '%s\n' "${user} ALL=(root) NOPASSWD: /usr/bin/systemctl restart fb-api, /usr/bin/systemctl is-active fb-api" \
  | sudo tee /etc/sudoers.d/fb-api >/dev/null
sudo chmod 440 /etc/sudoers.d/fb-api
sudo visudo -cf /etc/sudoers.d/fb-api

sudo systemctl daemon-reload
sudo systemctl enable fb-api
