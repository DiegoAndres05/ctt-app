#!/bin/zsh
# Final round: wait for the running render (PID $1), re-record the corrected tutorials,
# then render/validate everything still missing (twice, to retry transient failures).
cd "$(dirname "$0")/.."
while kill -0 "$1" 2>/dev/null; do sleep 30; done
echo "=== RE-RECORD $(date +%H:%M)"
scripts/record-batch.sh CFG-01 COM-03 NAV-01 ADM-02
for round in 1 2; do
  echo "=== RENDER ROUND $round $(date +%H:%M)"
  scripts/render-all.sh
done
echo FINAL-DONE
