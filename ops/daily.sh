#!/bin/zsh
# One run: crawl every source and the Claude web search, side by side (they do not depend on each other).
# Scheduled runs pass no args, so the search skips itself until its interval has passed;
# the app's "Find jobs" / "Run now" button passes --force.
set -u
cd "${0:A:h}/.."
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
