#!/bin/zsh
# colour.sh name...   four grey sides, coloured by Codex four at a time, then wrapped on
cd "$(dirname "$0")"
mkdir -p colour
for k in $@; do nice -n 15 blender -b -P views.py -- $k > /dev/null 2>&1; cd colour
for s in front back left right; do (nice -n 15 codex exec --skip-git-repo-check -s workspace-write -i $k-$s-grey.png -i ../paint/$k.jpg - < $k-$s.txt > $k-$s.log 2>&1) & done; wait; cd ..
for s in front back left right; do [ -f colour/$k-$s.png ] || echo "MISSING $k $s: $(tail -2 colour/$k-$s.log | cut -c1-200)"; done
nice -n 15 blender -b -P wrap.py -- $k 1024 2>&1 | grep -E "SIZE|Error|unseen"; done
