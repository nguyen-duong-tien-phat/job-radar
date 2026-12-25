#!/usr/bin/env bash
# What launchd calls for a scheduled run; the run itself is scripts/run.mts.
cd "$(dirname "$0")/.." && exec npx tsx scripts/run.mts "$@"
