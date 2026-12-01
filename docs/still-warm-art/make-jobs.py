"""Writes jobs.txt, one Codex painting per line: <id>|<size>|<reference images>|<prompt>. python3 make-jobs.py > jobs.txt"""
T = ("Hand-painted 2D game art that looks exactly like a WHITE-HOT GREYSCALE THERMAL INFRARED CAMERA image: brightness means temperature, "
     "pure neutral greys from black to white, hot skin glows white, cold things are near black, soft glowing gradients across rounded forms, "
     "fur painted as soft fuzzy strokes of warmth, no outlines, no ink lines, no visible-light shading, no shadows on the ground, no text, no letters, no numbers, no crosshair, no frame, no watermark. "
     "STRICTLY neutral grey, absolutely no colour tint. ")
G = "The background is one flat solid pure green (#00FF00) with nothing else on it: no glow on the green, no ground, no shadow, no grid lines. Nothing is green except that background. "
REF = "The attached picture shows the two chinchilla heroes: copy ONLY their faces, round chubby bodies, HUGE rounded ears and big bushy tails. They are chinchillas, not mice and not rabbits. IGNORE every accessory in it: no goggles, no helmet, no headphones, no scarf, no bandana, no jacket, no sweater, no bag. "
DORA = ("Dora is a chubby round anthropomorphic chinchilla seen as a thermal image: body and face glowing very bright near-white, the insides of the huge round ears and the eyes pure white, a small cold black nose, the big bushy tail mid grey with a darker tip. Her head is completely BARE: no hat, no cap, no goggles, nothing at all on her head. "
        "She wears only a short sleeveless keeper's utility vest, painted dark grey (cool cloth), with one round ice-pack patch, a clean BLACK disc about as wide as her muzzle, on the middle of the chest, and the same round black disc in the middle of the back. Bare feet, no gloves. ")
ENZO = ("Enzo is a chubby round anthropomorphic chinchilla seen as a thermal image: thicker cooler fur, so his body is mid grey (much dimmer than white), the insides of the huge round ears and the eyes light grey, a black nose, dark bushy tail. He wears a flat-brimmed keeper's peaked cap, very dark grey, between his ears, and a dark plain shirt. ")
def grid(c, r): return f"A sprite sheet: a strict {c} columns by {r} rows grid of {c*r} equal cells, one complete figure per cell, centred in its cell with wide empty green margins so nothing touches or crosses a cell edge, every figure the SAME size and scale, feet on the same line in its row, nothing cropped. "
V = "Seen in the high three-quarter top-down view of a classic role-playing game. "
jobs = []
def add(i, size, refs, p): jobs.append(f"{i}|{size}|{refs}|{p}")
add('dora1', 'landscape 1536x1024', 'ref-pair.png', T + REF + DORA + G + V + grid(6, 4) +
    "Dora is about 3 heads-of-ears tall, very compact and readable at 60 pixels. Row 1: walking TOWARD the viewer, a six-frame walk cycle (legs and arms alternate clearly). Row 2: walking to the RIGHT in side view, a six-frame walk cycle. Row 3: walking AWAY from the viewer, back view with the black disc on the back of the vest, a six-frame walk cycle. "
    "Row 4: (1) standing idle facing the viewer, (2) standing idle facing the viewer with eyes closed in a blink, (3) standing idle facing right, (4) standing idle facing right, eyes closed, (5) standing idle back view, (6) standing idle back view with ears drooped a little.")
add('dora2', 'landscape 1536x1024', 'ref-pair.png dora1.png', T + REF + "The second attached picture is Dora's finished sprite sheet: draw exactly the same character at the same scale. " + DORA + G + V + grid(6, 4) +
    "Row 1, coaxing an animal, side view facing right: (1) drops to a crouch, (2) holds out one paw low, (3) leans in with the paw out and ears forward, (4) beckons with the paw curled, (5) beckons with the paw open, smiling, (6) rises back up. "
    "Row 2, finding a hiding place empty, facing the viewer: (1) leans back startled, (2) ears flat, eyes shut, (3) puzzled, head tilted, (4) shrugs with both paws up, (5) shrugs lower, (6) straightens up. "
    "Row 3, joy, facing the viewer: (1) crouch before a jump, (2) jumping with both arms up, (3) top of the jump with a wide smile, (4) landing, (5) clapping paws apart, (6) clapping paws together. "
    "Row 4, sadness, facing the viewer: (1) shoulders sink, (2) head bowed, (3) wipes an eye, (4) yawns wide, (5) rubs eyes sleepily, (6) sits down tired.")
add('enzo', 'landscape 1536x1024', 'ref-pair.png dora1.png', T + REF + "The second attached picture shows the scale and painting style of the other hero. " + ENZO + G + V + grid(4, 4) +
    "Every cell: Enzo sitting at the wheel of a small open keeper's electric buggy (like a golf cart with no roof, a low cargo bed with rails behind him, and one lamp on a short pole), seen from the side facing RIGHT. The buggy body is dark cold grey, the motor under the seat glows soft light grey, tyres slightly warm. The same buggy in the same place in every cell. "
    "Row 1: (1) driving, both paws on the wheel, (2) driving, wheels turned a little and the body bounced up, (3) driving, leaning forward, (4) driving, body bounced down. Row 2: (1) parked, idle, (2) parked, blinking eyes closed, (3) parked, ears twitching, looking at the viewer, (4) parked, stretching. "
    "Row 3: (1) raising one arm to wave, (2) waving high, (3) reaching up to swivel the lamp, (4) aiming the lamp forward with the lamp face glowing white. Row 4: (1) leaning back with arms open welcoming an animal aboard, (2) cheering with both arms up, (3) cheering, cap held up in the air and laughing, (4) sad, slumped over the wheel.")
ANIMALS = {
 'loris': ('a slow loris', 'small round woolly primate with huge round eyes glowing white, pale face with dark eye rings, dark back stripe, moves low on four limbs, no tail'),
 'civet': ('a common palm civet', 'long low cat-like body, masked face, three dark rows of spots on the back, long dark tail'),
 'mousedeer': ('a lesser mousedeer', 'tiny hornless deer with a round body, thin legs, big eyes, pale throat stripes, short tail'),
 'porcupine': ('a Malayan porcupine', 'stout body, warm bright face and paws, cold dark quills sweeping back with paler tips'),
 'otter': ('a small-clawed otter', 'sleek, long neck, round head, bright belly and throat, cool wet dark back, thick tapering tail'),
 'colugo': ('a colugo (Sunda flying lemur)', 'big-eyed, small head, wide skin membrane joining all four limbs and the tail like a cape, membrane mid grey, bright belly and face'),
 'fishingcat': ('a fishing cat', 'stocky wild cat, short ears, rows of dark spots, short thick tail, dark wet legs, bright face'),
 'pangolin': ('a Sunda pangolin', 'COLD animal: rows of overlapping scales painted near black with slightly lighter edges, long scaled tail, only the narrow face and belly are light grey'),
 'binturong': ('a binturong (bearcat)', 'shaggy heavy body, coarse dark fur, white whiskers, bright round face, tufted ears, long thick curling tail'),
 'cub': ('a clouded leopard cub', 'chubby big-pawed cub with large cloud-shaped dark blotches, very bright face and ears, long fluffy banded tail'),
}
for k, (n, d) in ANIMALS.items():
    walk = ("Row 1: gliding and hopping: (1) hopping along the ground, body low, (2) hopping, body stretched, (3) gliding with the membrane fully spread like a kite seen from above heading right, (4) gliding banked, membrane fully spread. " if k == 'colugo' else "Row 1: walking to the RIGHT in side view, a four-frame walk cycle with clearly alternating legs. ")
    last = ("Row 3: (1) curling up, half a ball, (2) a tight curled ball of scales, all cold and near black, (3) tight ball beginning to open, nose showing, (4) standing up on its hind legs, pleased." if k == 'pangolin' else "Row 3: (1) bolting to the right, stretched at full run, (2) bolting, legs gathered under, (3) curled up asleep and safe, (4) happy, sitting up with eyes closed in contentment.")
    add(k, 'landscape 1536x1024', 'dora1.png', T + f"The attached picture shows only the painting style of this game. Paint {n}: {d}. A wild animal on all fours, natural anatomy with a gentle, slightly rounded storybook charm, wearing nothing. As a thermal image: body light grey to white and warm, eyes and ears and belly white, nose black. " + G + V + grid(4, 3) +
        walk + "Row 2: (1) sitting alert facing the viewer, (2) the same sitting pose blinking, eyes closed, (3) hiding: crouched flat and peeking shyly at the viewer, only wide eyes bright, (4) creeping out to the right, low and curious. " + last)
P = "The attached picture shows only the painting style and how bright a warm body is; everything here is COLDER than that: dark greys between 8 and 45 percent white, with soft readable lighter rims so each solid shape stands out from a dark grey ground at about 25 percent. "
add('props1', 'landscape 1536x1024', 'dora1.png', T + P + G + V + grid(4, 3) +
    "Objects of a rainforest zoo at night, each a solid cold shape: (1) a dense round clump of rainforest hedge, big leaves, (2) another dense clump with fern fronds, (3) a third dense clump with palm leaves, (4) a mossy boulder pile. "
    "(5) a fallen hollow log lying sideways with its open round end facing the viewer, (6) a low thick leafy bush with a dark gap underneath, (7) a concrete storm-drain mouth with a half-round opening, (8) a wooden feed crate on its side, open front. "
    "(9) an earth burrow mound with a dark hole, (10) a thatched feeding hut with a dark doorway, (11) a rainforest tree with thick trunk, buttress roots and a compact round crown, seen whole, (12) a different tall tree with a straight trunk and a small flat crown.")
add('props2', 'landscape 1536x1024', 'dora1.png', T + P + G + V + grid(4, 3) +
    "Objects of a rainforest zoo at night: (1) a straight section of low wooden keeper's fence seen from the front, filling the cell width, (2) a big stone gatepost with a small lamp on top, (3) a parked visitors' tram car seen from the side, cold and dark but with its engine compartment at one end glowing nearly white-hot, (4) a lamp post whose lamp head glows white and whose pole is dark. "
    "(5) a steaming compost heap, the middle glowing light grey to white and the edges dark, (6) a round generator box with a glowing vent, (7) a round smooth boulder that held the day's heat, evenly light grey (70 percent), (8) another such smooth sun-warmed boulder, a little flatter, light grey. "
    "(9) a termite mound, dark, (10) a wooden signboard with no writing, dark, (11) a wooden bench, dark, (12) a clump of tall reeds, dark.")
add('fx', 'landscape 1536x1024', 'dora1.png', T + "Small effects for this game. " + G + grid(4, 3) +
    "(1) to (4): a puff of COLD air bursting, four frames from a small tight black and dark-grey curl to a wide wispy thin dark cloud. (5) to (8): a little wisp of WARM breath rising, four frames, from a small white curl to a wide faint pale wisp. (9) a splash of rain on the ground, dark grey crown. (10) a soft pale heart shape of warm air. (11) a slim slanted streak of rain, dark grey. (12) a plain five-pointed star glowing white, soft edges.")
GR = ("seen from STRAIGHT ABOVE (a flat ground texture map, no perspective, no horizon, no sky, no trees or objects standing up, no animals, no footprints, no text). Low contrast and DARK: nearly everything between 14 and 34 percent white so that bright footprints and animals will stand out on it. Painted detail: leaf litter, roots, moss, soil, all softly mottled like a thermal image of cool ground at night. Full bleed, fills the whole picture. ")
GROUNDS = {
 1: 'a quiet forest path clearing: mostly smooth packed earth with fallen leaves towards the edges, gently winding lighter path areas',
 2: 'a wide old crossroads of trodden earth paths between mossy ground and fallen leaves',
 3: 'rain-wet ground: dark glossy mud with small puddle shapes and wet leaves',
 4: 'a service yard: paved concrete slabs, joints and cracks, weeds in the cracks, some gravel',
 5: 'a riverside bank: pebbles, sand ripples, wet grass and flat stones',
 6: 'the floor of a tall rainforest: big spreading roots, deep leaf litter, ferns seen from above',
 7: 'soft sandy forest soil beside water: sand, moss and small stones',
 8: 'a dry slope of cracked clay and gravel with sparse tufts of dry grass',
 9: 'a garden terrace of mossy brick paving and tree roots breaking through',
 10: 'a wild hillside of rock slabs, tall grass tufts and leaf litter',
}
for i, d in GROUNDS.items(): add(f'ground{i}', 'landscape 1536x1024', '', T + "A game background: " + d + ", " + GR)
add('tiles', 'landscape 1536x1024', '', T + "Four ground textures " + "seen from straight above, arranged as a strict 2 by 2 grid of four equal rectangles that fill the whole picture with no gaps: top left, dark cold flowing stream water with gentle ripple lines (5 to 20 percent white); top right, a covered boardwalk of wooden planks, planks running left to right, slightly warmer (30 to 42 percent white); bottom left, ground that has kept the day's heat, warm cracked clay and gravel (58 to 68 percent white, even); bottom right, a narrow smooth asphalt service road, dark and even (18 to 26 percent white). Each is an even texture that can be cropped anywhere.")
SCENE = T + REF + DORA + ENZO
add('title', 'landscape 1536x1024', 'ref-pair.png dora1.png enzo.png', SCENE + "A wide title illustration, full bleed: a pitch-cold rainforest at night in the Night Safari. IMPORTANT COMPOSITION: all figures are SMALL and sit in the middle horizontal band, between 28 and 62 percent of the picture's height. The top quarter is plain near-black forest, and the bottom 38 percent is plain near-black ground with nothing on it. In that middle band from left to right: at the left a dark hollow log with two huge round white eyes of a hidden slow loris looking out; a line of glowing paw prints running along the ground from the log to the right, each brighter nearer the log; in the centre Dora, whole figure, crouching and glowing bright, facing left with one paw held out low toward the prints, her face fully visible; at the right, dimmer, Enzo sitting in his small open keeper's buggy (no roof), wearing his cap.")
add('win', 'landscape 1536x1024', 'ref-pair.png dora1.png enzo.png', SCENE + "A wide illustration, full bleed: Dora and Enzo riding home together in the small open keeper's buggy along a dark rainforest track, Dora standing in the back with both arms up in joy and Enzo at the wheel laughing, wearing his cap. A bundle of warm sleeping animals' round shapes glows softly in the cargo bed. Composition: heroes in the RIGHT half, the left half plain dark forest.")
add('lose', 'landscape 1536x1024', 'ref-pair.png dora1.png enzo.png', SCENE + "A wide illustration, full bleed, at dawn: the whole ground and sky have warmed to an even mid grey so everything is washed out and low in contrast; Dora sits on the step of the parked keeper's buggy, ears drooping, yawning; Enzo beside her in his cap pats her shoulder. The trail of paw prints on the ground has faded almost to nothing. Composition: heroes in the RIGHT half, left half plain.")
add('howto', 'landscape 1536x1024', 'dora1.png', T + "A game picture, full bleed: dark cold ground seen from a high angle; a curving trail of nine animal paw prints crosses the whole picture from bottom left to top right, the first print almost gone and barely lighter than the dark ground, each next print warmer and brighter, the last ones pure glowing white beside a dark hollow log with two huge bright eyes inside. Nothing else.")
C = "A full-colour plate for a zoo keeper's album: rich natural daylight, painted in lush opaque gouache with visible brush marks, warm early-morning sun and fresh greens. No text, no letters, no frame, no border. The chinchilla heroes do not appear. "
AL = {
 'loris': 'a Sunda slow loris clinging to a mossy branch, honey-brown fur and enormous amber eyes, morning light through leaves',
 'civet': 'a common palm civet resting on a mango branch among orange fruit, grizzled grey coat, dark mask',
 'mousedeer': 'a lesser mousedeer drinking at a puddle, russet coat and white throat stripes, rain drops shining on ferns',
 'porcupine': 'a Malayan porcupine nosing a fallen rambutan, black and white quills raised in the sun',
 'otter': 'three small-clawed otters in a heap on a river rock, wet brown fur, one holding a pebble',
 'colugo': 'a colugo gliding across a sunlit forest gap, mottled grey-green membrane spread wide',
 'fishingcat': 'a fishing cat crouched over a clear green stream, olive-grey spotted coat, one paw in the water',
 'pangolin': 'a Sunda pangolin walking on a clay bank, warm bronze overlapping scales shining',
 'binturong': 'a binturong lounging along a thick bough, shaggy black fur with silver tips and white whiskers',
 'cub': 'a clouded leopard cub tumbling on a warm rock, golden coat with dark cloud blotches, blue-grey eyes',
}
for k, d in AL.items(): add(f'album-{k}', 'landscape 1536x1024', '', C + f"The picture: {d}. The animal is large and central, natural anatomy, wearing nothing, full of life.")
add('icon', 'square 1024x1024', 'ref-pair.png dora1.png', T + REF + DORA + G + "One single emblem, centred with a margin: Dora's head and shoulders seen from the front, smiling, glowing white, the black round disc on her vest, with one big bright animal paw print glowing beside her chin. Bold simple shapes, readable at 64 pixels, hard clean edge against the green.")
if __name__ == '__main__': print('\n'.join(jobs))
