#!/usr/bin/env bash
# StreamHub one-command setup for Linux (Debian/Ubuntu, Fedora, Arch).
# Usage: bash install.sh      (add --no-start to skip the launch prompt)
set -euo pipefail
cd "$(dirname "$0")"

ok()   { printf '\033[32m[OK]\033[0m %s\n' "$*"; }
info() { printf '[..] %s\n' "$*"; }
warn() { printf '\033[33m[!]\033[0m %s\n' "$*"; }
die()  { printf '\033[31m[X]\033[0m %s\n' "$*" >&2; exit 1; }

SUDO=""
[ "$(id -u)" -ne 0 ] && command -v sudo >/dev/null 2>&1 && SUDO="sudo"

pkg_install() {
  if command -v apt-get >/dev/null 2>&1; then $SUDO apt-get update -y && $SUDO apt-get install -y "$@"
  elif command -v dnf >/dev/null 2>&1; then $SUDO dnf install -y "$@"
  elif command -v pacman >/dev/null 2>&1; then $SUDO pacman -S --noconfirm "$@"
  else die "Unsupported package manager. Install $* manually."; fi
}

node_ok() {
  command -v node >/dev/null 2>&1 || return 1
  node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)'
}

if ! node_ok; then
  info "Node.js 22.13+ not found. Installing it with nvm (no root needed)."
  command -v curl >/dev/null 2>&1 || pkg_install curl
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  if [ ! -s "$NVM_DIR/nvm.sh" ]; then
    curl -fsSL -o /tmp/nvm-install.sh "https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh"
    bash /tmp/nvm-install.sh
  fi
  # shellcheck disable=SC1091
  . "$NVM_DIR/nvm.sh"
  nvm install 22
  nvm use 22
fi
node_ok || die "Node.js 22.13+ is still not available. Open a new terminal and run this again."
ok "Node.js $(node -v)"

command -v git >/dev/null 2>&1 || { info "Installing git"; pkg_install git; }
ok "git found"

info "Installing project packages..."
if [ -f package-lock.json ]; then npm ci; else npm install; fi

if [ ! -f node_modules/electron/dist/electron ]; then
  info "Downloading the Electron runtime..."
  node node_modules/electron/install.js
fi
ok "Electron ready"

if [ ! -f .env ] && [ -f .env.example ]; then
  cp .env.example .env
  ok "Created .env from .env.example (never commit it)"
fi

info "Running project checks..."
if npm run check; then ok "All checks passed"; else warn "Some checks failed; the app may still run."; fi

echo
echo "Setup finished. Start the app with: npm run dev"
echo "Note: StreamHub targets Windows 11. On Linux you can develop and test; the final installer is built on Windows."
[ "${1:-}" = "--no-start" ] && exit 0
read -r -p "Start StreamHub now? [y/N] " a
case "$a" in [yY]*) npm run dev ;; esac
