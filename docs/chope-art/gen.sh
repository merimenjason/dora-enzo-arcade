#!/bin/zsh
# Paints one Chope! job with Codex: zsh gen.sh <prompts.txt> <paint-dir> <id>. A job in prompts.txt is
# "## id | refs (comma separated, from the paint dir) | style blocks" and the lines under it; the "## =name" blocks are shared text.
P=$1; D=$2; ID=$3; cd $D
[[ -f $D/$ID.png ]] && { echo "$ID exists"; exit 0; }
head=$(grep "^## $ID |" $P); refs=$(echo $head | cut -d'|' -f2 | tr -d ' '); styles=$(echo $head | cut -d'|' -f3)
body() { awk -v k="$1" '/^## /{on=($2==k)} on && !/^## /' $P }
args=(); for r in ${(s:,:)refs}; do args+=(-i $D/$r.png); done
{ echo "Use your built-in image generation tool to make exactly ONE image and copy the result unmodified to $D/$ID.png (do not draw it with code, do not edit it afterwards). Reply only 'done' or the exact error."; for s in ${(s: :)styles}; do body "=$s"; done; body $ID } | codex exec --skip-git-repo-check -s workspace-write -C $D $args -o $D/reply-$ID.txt - > $D/log-$ID.txt 2>&1
echo "$ID exit $? $(ls -la $D/$ID.png 2>&1 | awk '{print $5}') $(cat $D/reply-$ID.txt)"
