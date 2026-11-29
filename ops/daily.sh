#!/usr/bin/env bash
# One run: crawl every source and the Claude web search, side by side (they do not depend on each other).
# Scheduled runs pass no args and stop at once unless one is due (scripts/due.mts);
# the app's "Find jobs" / "Run now" button passes --force.
set -u
cd "$(dirname "$0")/.."
# Scheduled runs (no --force) only go ahead when the schedule says one is due.
if [[ "${1:-}" != "--force" ]]; then
  npm run --silent due
  [[ $? -eq 3 ]] && exit 0 # a crash of the check itself still lets the run go ahead
fi
mkdir -p data/logs
echo $$ > data/run.pid
trap 'rm -f data/run.pid' EXIT
rm -f data/progress-*.json # the board shows this run's progress only
{
  echo "=== $(date '+%F %T') $*"
  npm run --silent crawl &
  npm run --silent search -- "$@" &
  wait
} >> "data/logs/$(date +%Y-%m).log" 2>&1
