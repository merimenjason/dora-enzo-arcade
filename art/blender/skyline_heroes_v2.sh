#!/bin/zsh
# Skyline Guardians, districts round: builds dora-v2.glb and enzo-v2.glb into public/art/skyline/ (the game draws these; the
# first-round dora.glb and enzo.glb are retired): the back painting repainted with wide, vivid trim (orange for Dora, lime for Enzo) so the
# heroes tell apart from the chase camera, and the new leaning strafe (skyline_clips_v2.py).
#   zsh art/blender/skyline_heroes_v2.sh <src> <old-src>
# <src> is the districts' Codex folder (art/skyline_districts_paint.py paints <who>-sk2-back.png and
# notail-<who>-sk2-back.png there); <old-src> is the first round's folder with the Jong image-to-3D shapes
# (<who>-jg-mv.glb), views-<who>-sk.json and the prepared front, left and right paintings, which are reused as they are.
set -e
SRC=${1:?usage: skyline_heroes_v2.sh <src> <old-src>}; OLD=${2:?usage: skyline_heroes_v2.sh <src> <old-src>}
HERE=${0:A:h}; OUT=${0:A:h:h:h}/public/art/skyline; BL=${BLENDER:-blender}
for who in dora enzo; do
  python3 $HERE/painted_prep.py $SRC/$who-sk2-back.png $SRC/v-$who-sk2-back.png > $SRC/prep-$who-sk2.txt
  # the first round's views with the new back painting swapped in
  python3 -c "
import json, sys
v = json.load(open(sys.argv[1])); v['back'] = [sys.argv[2], json.load(open(sys.argv[3])), v['back'][2]]
json.dump(v, open(sys.argv[4], 'w'), indent=1)" $OLD/views-$who-sk.json $SRC/v-$who-sk2-back.png $SRC/prep-$who-sk2.txt $SRC/views-$who-sk2.json
  python3 $HERE/painted_cleanback.py $SRC/views-$who-sk2.json
  $BL -b -P $HERE/skyline_hero_v2.py -- --who $who --outfit skyline --fluff --out $SRC/old-$who-sk2.glb > $SRC/old-$who-sk2.log 2>&1
  $BL -b -P $HERE/painted_rig.py -- $OLD/$who-jg-mv.glb $SRC/old-$who-sk2.glb $SRC/views-$who-sk2.json $OUT/$who-v2.glb > $SRC/rig-$who-v2.log 2>&1
  rm -f $OUT/$who-v2-tex.png  # painted_rig.py leaves the baked texture beside the glb; the glb carries its own copy
  grep -E "WEIGHTS|^DONE" $SRC/rig-$who-v2.log
done
