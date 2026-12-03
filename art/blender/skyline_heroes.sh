#!/bin/zsh
# Skyline Guardians: builds the painted Dora and Enzo into public/art/skyline/.
#   zsh art/blender/skyline_heroes.sh <src>
# <src> holds the Jong image-to-3D shapes (dora-jg-mv.glb, enzo-jg-mv.glb), the Codex hover-suit paintings prepared with
# painted_prep.py and views-<who>-sk.json (see art/blender/README.md, "Skyline Guardians"). The ball-built models give the
# bones and the sk-* clips (art/blender/skyline_clips.py); painted_rig.py fits them to the painted shape.
set -e
SRC=${1:?usage: skyline_heroes.sh <src>}; HERE=${0:A:h}; OUT=${0:A:h:h:h}/public/art/skyline; BL=${BLENDER:-blender}
mkdir -p $OUT
for who in dora enzo; do
  $BL -b -P $HERE/chinchilla.py -- --who $who --outfit skyline --fluff --out $SRC/old-$who-sk.glb > $SRC/old-$who.log 2>&1
  $BL -b -P $HERE/painted_rig.py -- $SRC/$who-jg-mv.glb $SRC/old-$who-sk.glb $SRC/views-$who-sk.json $OUT/$who.glb > $SRC/rig-$who.log 2>&1
  rm -f $OUT/$who-tex.png  # painted_rig.py leaves the baked texture beside the glb; the glb carries its own copy
  grep -E "WEIGHTS|^DONE" $SRC/rig-$who.log
done
