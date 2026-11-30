#!/bin/zsh
# Renders + validates every recorded tutorial without a fresh MP4, one at a time.
# Run under `caffeinate -i` so macOS idle sleep does not stall the render.
cd "$(dirname "$0")/.."
for f in recordings/*/screen.mp4; do
  id=$(basename "$(dirname "$f")")
  [[ "$id" == _* ]] && continue
  [[ -f "output/$id.mp4" && "output/$id.mp4" -nt "$f" ]] && continue
  echo "=== $id $(date +%H:%M)"
  node scripts/render.mjs "$id" 2>&1 | grep -E "Video final|^Error|Reintentando" || echo "RENDER-FAIL $id"
  node scripts/validate.mjs "$id" 2>&1 | grep -E "Estado|❌" || true
done
node scripts/manifest.mjs
echo RENDER-ALL-DONE
