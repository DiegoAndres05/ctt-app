#!/bin/zsh
cd "$(dirname "$0")/.."
while kill -0 20375 2>/dev/null; do sleep 30; done
cp logs/requeue2.txt logs/requeue.txt
sed -i '' 's/ OP-07$//' scripts/finish.sh
scripts/finish.sh 0
