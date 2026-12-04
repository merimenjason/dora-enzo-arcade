# Skyline Guardians, districts round: asks Codex for every new painting (facades, landmark paintings, water, skies, trees,
# movers, the per-hero pack panels and the hero back repaints with bigger trim). Five Codex jobs run at once.
#   python3 art/skyline_districts_paint.py <src> <old-src> [name ...]
# <src> is a folder outside the repo where the PNGs land (<name>.png, with log-<name>.txt beside it); <old-src> is the
# first round's Codex folder (it holds dora-sk-back.png and the other hover-suit paintings the hero repaints start from).
# Existing game textures in public/art/skyline/ are passed with -i as the style reference, so the new ones match.
# A name that already has its PNG is skipped, so rerunning only fills the gaps; delete a PNG to have it painted again.
# Then art/skyline_districts_tex.py turns them into webp and art/blender/skyline_city.py builds the models.
import json, os, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); GAME = os.path.join(HERE, '..', 'public', 'art', 'skyline')
SRC, OLD = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]); ONLY = set(sys.argv[3:])
os.makedirs(SRC, exist_ok=True)
STYLE = " Style: painted storybook 3D-animation look like the attached reference textures, bright tropical daylight, rich clean colour, soft brushwork. No text, no letters, no numbers, no logos, no signs with writing, no watermark."
TILE = "Seamless tileable texture (the left edge continues into the right edge and the top into the bottom), flat front-on, evenly lit, no perspective: "
TOP = "Seamless tileable top-down texture (edges wrap), evenly lit: "
TR = " on a fully transparent background (real PNG alpha), nothing else in the frame."
FRONT = " Seen straight front-on, orthographic, no perspective, centred, filling the frame, on a plain flat light-grey background."
REF_TILE = ['ref-glass-a', 'ref-esplanade']   # style references for tiles
REF_PAINT = ['ref-hawker', 'ref-lotus']       # and for the one-off landmark paintings
J = []
def tile(n, p, refs=REF_TILE): J.append([n, refs, TILE + p + STYLE])
def top(n, p, refs=REF_TILE): J.append([n, refs, TOP + p + STYLE])
def paint(n, p, refs=REF_PAINT): J.append([n, refs, p + STYLE])

# --- facades: buildings with roofs and ledges come from the models; these are what their faces wear
tile('hdb', "one Singapore HDB public-housing flat block facade, four storeys by three bays: cream walls with a broad pastel-green band at each floor, white parapet ledges, square windows with grey frames and some open, a few bamboo laundry poles with colourful clothes sticking out, aircon units, small potted plants on the ledges.")
for n, c in (('shophouse-a', 'mint green with white trims and dark green timber shutters'), ('shophouse-b', 'salmon pink with cream trims and teal timber shutters'),
             ('shophouse-c', 'butter yellow with white trims and brown timber shutters'), ('shophouse-d', 'powder blue with white trims and maroon timber shutters')):
    paint(n, f"The front of ONE two-storey Peranakan shophouse in Singapore's Chinatown, painted {c}, filling the whole frame edge to edge with no sky and no neighbours: "
          "the upper floor has three tall French windows with timber louvred shutters, ornate plaster pilasters at both sides and a moulded cornice along the top; "
          "the ground floor is a shaded five-foot-way arcade with a rounded arch, patterned floor tiles and a blank coloured signboard over the shop door. "
          "Flat front-on elevation, orthographic, no perspective, so units can be placed side by side in a row.", REF_TILE)
tile('glass-c', "a tall Singapore CBD tower facade of deep blue glass with thin gold-bronze vertical fins every few metres and a white horizontal ledge at every fifth floor, a few windows reflecting clouds.")
tile('glass-d', "a slender Singapore residential tower facade: dark green-tinted glass with white balcony ledges at every floor, potted plants and small sky gardens, regular grid.")
tile('colonial', "a grand white colonial granite building facade in Singapore like the Fullerton Hotel: tall Doric columns, deep shadowed windows with white frames, a moulded stone ledge between floors, warm cream-white stone with soft shadows.")
top('roof-tile', "rows of overlapping orange-terracotta clay roof tiles on a Singapore shophouse roof, gentle weathering, a little moss in places.")
paint('warehouse', "The front of a row of three restored two-storey riverside godown warehouses at Clarke Quay in Singapore, each painted a different bright colour (magenta, lime green, sunny yellow), with white window frames, timber shutters and blank coloured awnings over the ground floor, filling the frame edge to edge. Flat front-on elevation, orthographic, no perspective, no sky.", REF_TILE)
tile('canopy', "a translucent white ETFE fabric canopy like the umbrella canopies over Clarke Quay's streets: soft pillowed panels with thin silver ribs, a hint of pale sky blue showing through.")
tile('temple-red', "the facade of the Buddha Tooth Relic Temple in Singapore's Chinatown: deep red walls and columns, gold-edged dark latticework windows, tiers of grey-green glazed roof tile eaves with gold trim, Tang dynasty style.")
paint('gopuram', "The tall stepped tower gateway (gopuram) of the Sri Mariamman Temple in Singapore, front elevation: six tiers rising like a pyramid, every tier crowded with brightly painted Hindu deity statues in blue, pink, yellow, green and red, a wooden temple door at the bottom, white kalasam finials on the top." + FRONT)
tile('peoples-park', "the facade of People's Park Complex in Singapore: a brutalist slab block painted in bold horizontal bands of red, yellow and green with rows of small windows and balconies, a bit weathered.")
tile('pinnacle', "the Pinnacle@Duxton public-housing towers in Singapore: grey and white precast concrete facade with a regular grid of windows, recessed balconies, crisp modern lines, a sky-bridge ledge with greenery.")
top('hawker-roof', "the pitched orange-red metal roof of Maxwell Food Centre hawker centre seen from above: long sheets of corrugated roofing with a raised ventilation ridge, faint rust streaks.")
tile('stadium', "the silver dome roof of the National Stadium in Singapore: curving silver-white metal and translucent panels between thin steel ribs that run in parallel lines, some panels catching the sun.")
tile('indoor-stadium', "the roof of the Singapore Indoor Stadium: dark grey-blue metal panels with silver seams and a white edge band, stepped like a pagoda roof.")
tile('dome-glass', "the glass gridshell of the Flower Dome at Gardens by the Bay: pale blue-green glass panes in a diagonal diamond grid of white steel, flowers and trees faintly visible through the glass.")
tile('cloud-forest', "a vertical wall of lush cloud-forest plants as on the mountain inside the Cloud Forest dome at Gardens by the Bay: ferns, orchids, bromeliads, mosses and pitcher plants, dense green with pops of pink and orange, a little mist.")
paint('waterfall', "A tall narrow indoor waterfall pouring down from a mountain of plants inside a glass dome, white water in long streaks with mist at the bottom, fern edges at the sides, filling the frame top to bottom, seen straight on.", REF_TILE)
tile('bridge-iron', "a solid riveted cast-iron girder plate of Cavenagh Bridge in Singapore, painted warm white: rows of round rivets, flanged seams, a band of decorative cut-out quatrefoil lattice, a little weathering. Only painted iron fills the frame: no sky, no plants, no water, nothing seen through it.")
tile('stone', "smooth light grey-white sculpted stone like the surface of the Merlion statue's lion head and pedestal: soft polished cement-stone with faint trowel marks and gentle weathering streaks, no scales, no pattern.")
paint('merlion-face', "The face of the Merlion statue in Singapore seen from straight in front: a friendly lion head in pale white stone with a curly carved mane, round eyes and an open mouth with water about to pour out, filling a square frame." + FRONT)
tile('scales', "pale white sculpted stone fish scales in neat overlapping rows, like the fish body of the Merlion statue, soft shadows in each scale, a whole number of rows so the top edge meets the bottom edge.")
# --- water, skies, ground
top('water-bay', "calm Marina Bay water on a bright day: rich teal-turquoise with soft painted ripple bands, small white sparkle highlights and gentle darker troughs, no objects.", ['ref-water'])
top('water-river', "calm Singapore River water: green-jade with soft ripples, a few gentle reflections of warm light, small sparkles, no objects.", ['ref-water'])
top('grass', "a neatly mown tropical park lawn with slightly varied green tones, a few small flowers and soft shadows, no objects.", ['ref-plaza'])
top('road', "a section of a dark asphalt city road with a dashed white lane line along the middle, edges plain, slightly worn.", ['ref-plaza'])
paint('sky-golden', "Very wide 4:1 panoramic backdrop, golden hour over Singapore: warm peach and gold sky low down fading to soft blue higher up, big glowing cumulus clouds lit orange from the side, a faint hazy distant skyline along the bottom fifth fading to warm haze at the very bottom. No buildings in the foreground.", ['ref-sky'])
paint('sky-dusk', "Very wide 4:1 panoramic backdrop, blue hour after sunset over Singapore: deep indigo sky with violet and rose clouds near the horizon, the first stars high up, a faint hazy distant skyline with tiny warm lights along the bottom fifth. No buildings in the foreground.", ['ref-sky'])
# --- trees and movers
paint('raintree', "A dense clump of rain-tree leaves for a game tree canopy: many small bright-green and darker-green leaflets in rounded clusters, sunlit on top, filling a square," + TR, ['ref-supertree'])
paint('palm', "One single long green coconut palm frond seen from above, laid diagonally from the bottom-left corner to the top-right corner, with the leaflets spread on both sides," + TR, ['ref-supertree'])
tile('bark', "the grey-brown bark of a tropical rain tree trunk, soft vertical ridges and a few patches of pale lichen.")
tile('bumboat', "the side of a traditional Singapore River bumboat: varnished brown timber planks with a red and blue painted gunwale stripe, small round portholes, a white rubber fender rope along the top.")
tile('bus', "the side of a Singapore public bus, painted in purple and white with a long row of tinted windows above and plain panels below, black wheel arches, no lettering.")
tile('mrt', "the side of a Singapore MRT train car: white and silver body with a thick red and a thin purple stripe below the windows, long tinted windows and a double sliding door, no lettering.")
tile('car', "the side of a small Singapore taxi car body: bright blue paint with a white roof edge, dark tinted side windows, chrome door handles, no lettering.")
# --- hero fixes: the thruster pack panels, one per hero, with bold trim that reads from behind
tile('panel-dora', "hand-made hawker-teal (#1fa3a0) painted sheet-metal panels with thick seams and small round silver bolts at every corner, with a very wide bold bright orange (#ff8a1e) chevron stripe across the middle and orange edges all round, looks like a home-made gadget from a Singapore void-deck workshop.", ['ref-panel'])
tile('panel-enzo', "hand-made hawker-teal (#1fa3a0) painted sheet-metal panels with thick seams and small round silver bolts at every corner, with a very wide bold bright lime-green (#9be22d) chevron stripe across the middle and lime edges all round, looks like a home-made gadget from a Singapore void-deck workshop.", ['ref-panel'])
HERO = ("Edit the attached image: repaint only the hover-suit's trim on the back so it reads from far away. Change nothing else: exactly the same canvas, framing, pose, silhouette, outline, fur, ears, head, paws, tail, "
        "lighting and plain light-grey background. Make the two webbing straps over the shoulders twice as wide and a vivid saturated {c}, add a broad {c} band right across the upper back between the shoulder blades, "
        "make the belt's back panel {c}, and make the ankle and cuff trim wider and the same vivid {c}. Keep the hawker-teal and white panels elsewhere. Nothing on the head: no helmet, no goggles, no headphones, "
        "no bandana, no hat, no hair accessory. No glowing lights. Output the edited image only.")
for who, c in (('dora', 'bright orange (#ff8a1e)'), ('enzo', 'bright lime-green (#9be22d)')):
    J.append([f'{who}-sk2-back', [f'old-{who}-sk-back'], HERO.format(c=c)])
    J.append([f'notail-{who}-sk2-back', [f'old-notail-{who}-sk-back'], HERO.format(c=c)])

# the references: game textures from the repo (webp, turned into PNG) and the first round's hero paintings
for n in ('glass-a', 'esplanade', 'hawker', 'lotus', 'water', 'plaza', 'sky', 'supertree', 'panel'):
    p = os.path.join(SRC, f'ref-{n}.png')
    if not os.path.exists(p): Image.open(os.path.join(GAME, n + '.webp')).convert('RGB').save(p)
for who in ('dora', 'enzo'):
    for n in (f'{who}-sk-back', f'notail-{who}-sk-back'):
        p = os.path.join(SRC, f'old-{n}.png')
        if not os.path.exists(p): shutil.copy(os.path.join(OLD, n + '.png'), p)
json.dump(J, open(os.path.join(SRC, 'jobs-districts.json'), 'w'), indent=0)

def go(j):
    name, refs, prompt = j
    for _ in range(2):
        if os.path.exists(os.path.join(SRC, name + '.png')): break
        c = ['codex', 'exec', '--skip-git-repo-check', '-C', SRC, '-s', 'workspace-write', '-o', os.path.join(SRC, f'last-{name}.txt'),
             f"Generate ONE image with your image generation tool and save it in this folder as {name}.png. Do not commit or push anything and do not touch any git repository. "
             f"Do not edit or post-process the image with code; save exactly what the image tool produced. {prompt}"]
        for r in refs: c += ['-i', os.path.join(SRC, r + '.png')]
        try: subprocess.run(c, stdin=subprocess.DEVNULL, stdout=open(os.path.join(SRC, f'log-{name}.txt'), 'w'), stderr=subprocess.STDOUT, timeout=900)
        except subprocess.TimeoutExpired: pass
    print(name, os.path.exists(os.path.join(SRC, name + '.png')), flush=True)
todo = sorted((j for j in J if not ONLY or j[0] in ONLY), key=lambda j: 'sk2' not in j[0])  # the hero repaints first: the rig waits on them
with ThreadPoolExecutor(5) as ex: list(ex.map(go, todo))
