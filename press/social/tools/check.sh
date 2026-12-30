#!/bin/bash
# Finds stray black frames, freezes, silence and wrong lengths in finished videos. tools/check.sh <week dir>
for f in "$1"/out/*.mp4; do
  b=$(ffmpeg -hide_banner -i "$f" -vf "scale=180:-1,blackdetect=d=0.03:pic_th=0.93,freezedetect=n=0.0005:d=0.7" -af "silencedetect=n=-45dB:d=0.6" -f null - 2>&1 | grep -oE "black_start:[0-9.]+ black_end:[0-9.]+|freeze_(start|duration): [0-9.]+|silence_(start|duration): [0-9.]+" | tr '\n' ' ')
  echo "$(basename "$f") $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f") $b"
done
