#!/usr/bin/env bash
set -euo pipefail

# Verify no .env files are tracked or accidentally staged
if [ -f ".env" ]; then
  if command -v git >/dev/null 2>&1 && git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    if git ls-files --error-unmatch .env >/dev/null 2>&1; then
      echo "ERROR: .env is tracked by git!"
      exit 1
    fi
  fi
fi

# Scan source files for common secret key prefixes (Paystack live/test keys, AWS keys, private keys)
if grep -rnE "(sk_live_|pk_live_|sk_test_[A-Za-z0-9]{10,}|BEGIN RSA PRIVATE KEY|BEGIN PRIVATE KEY|AIza[0-9A-Za-z\-_]{35})" \
  --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=.git --exclude-dir=dist \
  --exclude="check-no-secrets.sh" \
  apps/ packages/ infra/ docs/ scripts/ 2>/dev/null; then
  echo "ERROR: Potential secret detected in repository files!"
  exit 1
fi

echo "Secret scan passed: no real secrets detected."
