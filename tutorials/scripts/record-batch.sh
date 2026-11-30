#!/bin/zsh
# Narrate + record several tutorials sequentially (no render). Usage: scripts/record-batch.sh ID...
cd "$(dirname "$0")/.."
for id in "$@"; do
  echo "=== $id"
  node scripts/narrate.mjs "$id" > /dev/null && node scripts/record.mjs "$id" 2>&1 | grep -E "^s[0-9]+|Grabación|Verificado|Error|falló|setup" || echo "FAIL $id"
done
echo BATCH-DONE
