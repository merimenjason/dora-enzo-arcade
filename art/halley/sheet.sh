#!/bin/zsh
# sheet.sh name...   fit each and lay its poses in a row
cd "$(dirname "$0")"
for k in $@; do nice -n 10 blender -b -P rigfit.py -- rig/$k.json 2>&1 | grep -E "PIECE|WEIGHTS|BONES|SIZE|Error|error|Traceback|File|Warning: Bone" | head -20
python3 - $k <<'PY'
import json,sys
from PIL import Image
F=json.load(open(f'rig/{sys.argv[1]}-poses.json')); W=Image.new('RGB',(480*4,480*((len(F)+3)//4)))
for i,f in enumerate(F): W.paste(Image.open(f).convert('RGB'),(i%4*480,i//4*480))
W.save(f'rig/{sys.argv[1]}-sheet.jpg',quality=88)
PY
done
