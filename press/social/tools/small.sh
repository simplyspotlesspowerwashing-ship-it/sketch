#!/bin/bash
# Copies under the Drive connector's limit. tools/small.sh <week dir> <out dir>
mkdir -p "$2"; for f in "$1"/out/*.mp4; do [ $(stat -c %s "$f") -lt 6800000 ] && continue; n=$(basename "$f" .mp4); [ -f "$2/$n.mp4" ] && continue
d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f"); b=$(python3 -c "print(int(6.3e6*8/$d/1000-200))")
ffmpeg -y -loglevel error -i "$f" -c:v libx264 -preset medium -b:v ${b}k -pass 1 -passlogfile "$2/$n" -an -f null /dev/null; ffmpeg -y -loglevel error -i "$f" -c:v libx264 -preset medium -b:v ${b}k -pass 2 -passlogfile "$2/$n" -c:a copy -movflags +faststart "$2/$n.mp4"; done; rm -f "$2"/*.log*
