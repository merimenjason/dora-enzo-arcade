#!/bin/zsh
# Paints one Still Warm job with Codex: zsh gen.sh <id>, with ART_DIR set to the folder of paintings (ref-pair.png from
# docs/bellspire-art/ must be there). Jobs come from make-jobs.py; each prompt is sent on stdin.
H=${0:A:h}; D=${ART_DIR:-$PWD}; cd $D
IFS='|' read -r id size refs prompt <<< "$(python3 $H/make-jobs.py | grep "^$1|")"
[[ -z $id ]] && { echo "no job $1"; exit 1; }
[[ -f $D/$id.png ]] && { echo "$id exists"; exit 0; }
r=(); for f in ${=refs}; do r+=(-i $D/$f); done
print -r -- "Generate ONE image with your built-in image generation tool, then copy it unmodified to $id.png ($size) in this folder. Do not draw it with code, do not edit it afterwards, write no other files and touch no git repository. $prompt" | codex exec --skip-git-repo-check -s workspace-write -C $D $r -o $D/last-$id.txt - > $D/log-$id.txt 2>&1
echo "$id exit $? $(ls -la $D/$id.png 2>&1 | awk '{print $5}')"
