#!/bin/bash
# render-queue.sh <shots dir> <out dir> shot shot ... : full-quality renders one after another
T=$(cd "$(dirname "$0")" && pwd); D=$1; O=$2; shift 2
for s in "$@"; do mkdir -p "$O/$s"; node "$T/capture.mjs" "$D/$s.mjs" "$O/$s" && touch "$O/$s/done"; done
