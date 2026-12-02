#!/usr/bin/env bash
# Read-only sync check between this copy and GitHub (origin). Changes nothing.
# Run at the start and at the end of every session, on every machine.
# Exit codes: 0 in sync, 1 needs action (behind/ahead/dirty), 2 stop and ask (diverged or no network).
cd "$(dirname "$0")/.." || exit 2

if ! git fetch -q origin 2>/dev/null; then
  echo "[STOP] Cannot reach GitHub, so sync state is unknown. Do not assume. Ask the user."
  exit 2
fi

branch=$(git rev-parse --abbrev-ref HEAD)
behind=$(git rev-list --count HEAD..origin/main)
ahead=$(git rev-list --count origin/main..HEAD)
dirty=$(git status --porcelain | wc -l | tr -d ' ')

echo "Branch:        $branch"
echo "Local commit:  $(git rev-parse --short HEAD)"
echo "GitHub main:   $(git rev-parse --short origin/main)"
echo "Behind GitHub: $behind commit(s)"
echo "Ahead of it:   $ahead commit(s)"
echo "Uncommitted:   $dirty file(s)"
echo

if [ "$behind" -gt 0 ] && [ "$ahead" -gt 0 ]; then
  echo "[STOP] Diverged: both sides have new commits. Do not pull or push. Ask the user."
  exit 2
fi
status=0
[ "$behind" -gt 0 ] && { echo "[ACTION] Behind GitHub: run 'git pull --ff-only' before working."; status=1; }
[ "$ahead" -gt 0 ] && { echo "[ACTION] Ahead of GitHub: push before the other side starts."; status=1; }
[ "$dirty" -gt 0 ] && { echo "[ACTION] Uncommitted changes exist: commit them or tell the user."; status=1; }
[ "$status" -eq 0 ] && echo "[OK] In sync with GitHub main (comparison is with origin/main; branch is $branch)."
exit $status
