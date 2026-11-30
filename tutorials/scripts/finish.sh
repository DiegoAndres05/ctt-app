#!/bin/zsh
# Waits for a running batch (PID $1), re-records the corrected tutorials, then renders and
# validates every recorded tutorial one at a time, and rebuilds the manifest.
cd "$(dirname "$0")/.."
while kill -0 "$1" 2>/dev/null; do sleep 20; done
echo "=== RE-RECORD"
scripts/record-batch.sh $(sort -u logs/requeue.txt)
echo "=== RENDER"
for f in recordings/*/screen.mp4; do
  id=$(basename "$(dirname "$f")")
  [[ "$id" == _* || "$id" == "OP-01" ]] && continue
  [[ -f "output/$id.mp4" && "output/$id.mp4" -nt "$f" ]] && continue
  echo "=== $id"
  node scripts/render.mjs "$id" 2>&1 | grep -E "Video final|Error|rror:" || echo "RENDER-FAIL $id"
  node scripts/validate.mjs "$id" 2>&1 | grep -E "Estado|❌" || true
done
node scripts/manifest.mjs
echo FINISH-DONE
