#!/bin/zsh
cd "$(dirname "$0")/.."
while pgrep -f "scripts/final.sh" >/dev/null; do sleep 30; done
scripts/record-batch.sh NAV-01
scripts/render-all.sh
echo NAV01-DONE
