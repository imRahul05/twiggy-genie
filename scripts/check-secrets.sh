#!/usr/bin/env bash
# Stops secrets from reaching git. Runs before each commit on the staged changes, and in CI on every file (--all).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
bad=0
say() { echo "BLOCKED: $1" >&2; bad=1; }

if [ "${1:-}" = "--all" ]; then
  files=$(git ls-files)
  added() { git grep -nIE -e "$1" -- . ':!scripts/check-secrets.sh' || true; }
  example=$(cat .env.example)
else
  files=$(git diff --cached --name-only --diff-filter=ACMR)
  added() { git diff --cached -U0 -- . ':!scripts/check-secrets.sh' | grep -E '^\+' | sed 's/^+//' | grep -E -e "$1" || true; }
  example=$(git show :.env.example 2>/dev/null || true)
fi

# 1. Files that hold secrets. Only .env.example may be committed.
while IFS= read -r f; do
  case "$(basename "$f")" in
    .env.example) ;;
    .env | .env.* | *.pem | *.p12 | id_rsa* | id_ed25519*) say "$f must not be committed" ;;
  esac
done <<< "$files"

# 2. .env.example shows names only.
filled=$(printf '%s\n' "$example" | grep -E '^[A-Z0-9_]*(KEY|KEY_ID|SECRET|TOKEN|PASSWORD|DATABASE_URL|DATABASE_URL_UNPOOLED)=.+' | cut -d= -f1 || true)
[ -z "$filled" ] || say ".env.example has a value for: $(echo $filled)"

# 3. Text that looks like a real key. Prints where it is, never the key.
keys='(^|[^A-Za-z0-9+/_-])(nvapi-[A-Za-z0-9_-]{20}|npg_[A-Za-z0-9]{10}|sk-[A-Za-z0-9_-]{20}|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30}|AIza[0-9A-Za-z_-]{30}|tg_[sk]_[A-Za-z0-9_-]{32})|-----BEGIN [A-Z ]*PRIVATE KEY'
hits=$(added "$keys")
[ -z "$hits" ] || say "text that looks like a real key, $(printf '%s\n' "$hits" | wc -l | tr -d ' ') line(s): $(printf '%s\n' "$hits" | cut -d: -f1,2 | cut -c1-60 | grep -vE "$keys" | paste -sd' ' -)"

[ "$bad" = 0 ] && echo "No secrets found." || exit 1
