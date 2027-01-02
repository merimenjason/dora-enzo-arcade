# Higher-resolution arcade icons

Generated with the built-in imagegen tool on 06-12-2026. Each request used the previous 64×64 icon as its edit target and `single-skyline.webp` as its style reference, with a transparent background.

Sources: [Iron Whisker Express](single-iron-whisker.png) and [Whiskerwatch](single-whiskerwatch.png).
The menu uses [Iron Whisker Express](../../public/arcade/icons/iron-whisker.png) and [Whiskerwatch](../../public/arcade/icons/whiskerwatch.png), reduced to 512×512 with Lanczos by `scripts/arcade-icons.py`. All game illustrations now use this output size and smooth browser scaling.

## Shared prompt

```text
Use case: style-transfer. Asset type: high resolution transparent arcade menu icon. The first image is the current icon to recreate with much finer detail and sharper edges. The second image is a style reference only: keep its cute warm ivory/grey chinchillas, charcoal brown outlines, peach pink inner ears and warm cosy palette. Make a genuinely HIGH RESOLUTION 1024x1024 illustration with clean finely stepped contour edges and a compact pixel-inspired storybook feel. Do not simply enlarge the input's 64x64 pixel blocks. Characters must be expressive and recognisable at a 128px display size. Centre the vignette with transparent padding on all sides, transparent background, no bounding box, no text, no letters, no watermark.
```

## Iron Whisker Express prompt suffix

```text
Recreate the Iron Whisker Express icon: a charming brass-and-copper steam locomotive with Dora the ivory chinchilla and Enzo the grey chinchilla riding in the cab, a round amber headlamp, brass smokestack puffing cream steam above their heads, little spoked wheels and a short rail underneath. Keep the icon's silhouette and theme. Make the train and both faces large and legible, simplified decorative detail.
```

## Whiskerwatch prompt suffix

```text
Recreate the Whiskerwatch Rodent Bastion icon: Dora the ivory chinchilla and Enzo the grey chinchilla defending a small warm cedar and sandstone bastion with chunky crenellations, a red pennant above, green grass and tiny golden hay bales at the base. A small wooden lookout tower and a simple bow evoke tower defence. Keep the icon's silhouette and theme. Make both happy determined faces large and legible, simplified decorative detail.
```

## Restoring consistency across the first 120 games

All 122 outputs now use 512×512 transparent PNGs and smooth browser scaling. Existing source sheets and individual illustrations are cut directly at their original resolution, keeping their full colour and alpha instead of passing through the former 64×64 palette reduction. Four icons whose corrections existed only as 64×64 pixel drawings were redrawn with the built-in imagegen tool on 06-12-2026. Each used its previous icon as the edit target and `single-iron-whisker.png` as a style reference.

### survival

Source: [single-survival.png](single-survival.png). Output: [survival.png](../../public/arcade/icons/survival.png).

```text
Use case: style-transfer. Asset type: transparent arcade menu icon. Image 1 is the edit target, an old 64x64 game icon; image 2 is a high-resolution style reference ONLY, do not copy its train or costumes. Recreate image 1 as a genuinely high-resolution, finely detailed storybook game illustration matching image 2's cute characters, warm materials, dark brown outlines, softly shaded colour and clean smooth edges. No coarse pixel blocks. Dora is an ivory chinchilla with ruby eyes, pink inner ears and a small pink bow; Enzo is a cool grey chinchilla with black eyes and big round pink inner ears. They are chinchillas, with fluffy tails, not mice. One compact centred vignette, all its parts fully inside a square image with at least 6% transparent padding on all sides; transparent background; no text, letters, numbers or watermark. Keep the game theme and silhouette legible at 128px. Night Survivors: Enzo alone in a plum scarf, turning bravely under a crescent moon with tiny glowing predator eyes lurking around him in a compact purple night vignette. Friendly adventurous mood, no blood.
```

### paw-buster

Source: [single-paw-buster.png](single-paw-buster.png). Output: [paw-buster.png](../../public/arcade/icons/paw-buster.png).

```text
Use case: style-transfer. Asset type: transparent arcade menu icon. Image 1 is the edit target, an old 64x64 game icon; image 2 is a high-resolution style reference ONLY, do not copy its train or costumes. Recreate image 1 as a genuinely high-resolution, finely detailed storybook game illustration matching image 2's cute characters, warm materials, dark brown outlines, softly shaded colour and clean smooth edges. No coarse pixel blocks. Dora is an ivory chinchilla with ruby eyes, pink inner ears and a small pink bow; Enzo is a cool grey chinchilla with black eyes and big round pink inner ears. They are chinchillas, with fluffy tails, not mice. One compact centred vignette, all its parts fully inside a square image with at least 6% transparent padding on all sides; transparent background; no text, letters, numbers or watermark. Keep the game theme and silhouette legible at 128px. Paw Buster X: Dora in light sci-fi armour with a blue arm cannon, alongside Enzo in a dark visor holding a glowing cyan whisker energy saber across the foreground. The grey chinchilla holds the saber; the ivory chinchilla has the cannon. Two expressive heroic faces large and legible.
```

### dusty-hollow

Source: [single-dusty-hollow.png](single-dusty-hollow.png). Output: [dusty-hollow.png](../../public/arcade/icons/dusty-hollow.png).

```text
Use case: style-transfer. Asset type: transparent arcade menu icon. Image 1 is the edit target, an old 64x64 game icon; image 2 is a high-resolution style reference ONLY, do not copy its train or costumes. Recreate image 1 as a genuinely high-resolution, finely detailed storybook game illustration matching image 2's cute characters, warm materials, dark brown outlines, softly shaded colour and clean smooth edges. No coarse pixel blocks. Dora is an ivory chinchilla with ruby eyes, pink inner ears and a small pink bow; Enzo is a cool grey chinchilla with black eyes and big round pink inner ears. They are chinchillas, with fluffy tails, not mice. One compact centred vignette, all its parts fully inside a square image with at least 6% transparent padding on all sides; transparent background; no text, letters, numbers or watermark. Keep the game theme and silhouette legible at 128px. Dusty Hollow: Dora fishing from a tiny wooden jetty, with blue sea below and a small green hill of three cosy seaside cottages behind. Village life, not a cave. Simplify the small scenery so Dora's face, the fishing rod and cottages remain legible.
```

### fluff-forge

Source: [single-fluff-forge.png](single-fluff-forge.png). Output: [fluff-forge.png](../../public/arcade/icons/fluff-forge.png).

```text
Use case: style-transfer. Asset type: transparent arcade menu icon. Image 1 is the edit target, an old 64x64 game icon; image 2 is a high-resolution style reference ONLY, do not copy its train or costumes. Recreate image 1 as a genuinely high-resolution, finely detailed storybook game illustration matching image 2's cute characters, warm materials, dark brown outlines, softly shaded colour and clean smooth edges. No coarse pixel blocks. Dora is an ivory chinchilla with ruby eyes, pink inner ears and a small pink bow; Enzo is a cool grey chinchilla with black eyes and big round pink inner ears. They are chinchillas, with fluffy tails, not mice. One compact centred vignette, all its parts fully inside a square image with at least 6% transparent padding on all sides; transparent background; no text, letters, numbers or watermark. Keep the game theme and silhouette legible at 128px. Fluff Forge, a platform course-building game: Dora wearing little brass builder's goggles and holding a small hammer beside a short course of red and golden bricks, a coiled spring, a floating gold coin and a white cloud. Clearly a playful level builder, not a blacksmith: no furnace, no anvil.
```


## Games 123–129 repaint (superseded)

Replaced on 09-12-2026 by the restyle below; kept for history.

Painted with the Codex built-in `image_gen` tool on 08-12-2026, replacing the first sources: six opaque full-bleed scene cards and one small, flat vignette. Each request attached two images. Image 1 was [`single-iron-whisker.png`](single-iron-whisker.png), the style and character reference. Image 2 was the game's own art, used for outfit and props only (listed per game). Outfits follow each game's own art or drawing code; Dora gets no default bow. Codex returned 1254×1254 transparent PNGs. Each painting was trimmed to its painted area, scaled down uniformly to leave about 6% transparent padding, and centred, with nothing redrawn. Every source was then gated: corners at alpha 0, 40–60% opaque coverage, and a bounding box clear of the edges. One painting per game was used, after 11 re-rolls. They replaced a generic SUV, a white-faced Enzo, a ring that framed the whole icon or read as a halo, and wide compositions with too little coverage.

### Shared prompt (games 123–129)

```text
Use case: new illustration in an existing style. Asset type: transparent arcade menu icon. Image 1 is the STYLE and CHARACTER reference: match its cute big-headed chibi chinchillas, bold dark charcoal-brown outlines, warm softly shaded colours, clean smooth edges and compact storybook vignette. Do not copy its train, hats or costumes. Image 2 is a reference for this game's content, outfits and props ONLY; do not copy its drawing style, proportions, thin lines or background. Paint a genuinely high-resolution, finely detailed storybook game illustration. Dora is an ivory/cream-white chinchilla with ruby-red eyes and pink inner ears; Enzo is a cool grey chinchilla with dark eyes and big round pink inner ears. They are chinchillas with big round ears and fluffy tails, not mice. Give them NO bows or extra accessories beyond the outfit described. Faces large, expressive and readable at 64px. One compact centred vignette, every part (ears, tails, effects) fully inside the square with at least 8% fully transparent padding on all sides; transparent background; no frame, no card, no box, no backdrop panel, no sky or scenery fill, no ground plane beyond a small prop base; no text, letters, numbers or watermark. Keep the game theme and silhouette legible at 128px and 64px.
```

### whisker-smash

Source: [single-whisker-smash.png](single-whisker-smash.png). Output: [whisker-smash.png](../../public/arcade/icons/whisker-smash.png). Image 2: `public/art/whisker-smash/anim-dora.webp` and `anim-enzo.webp` (first frames).

```text
Whisker Smash: Pickleball Overdrive (anime sports pickleball). Dora and Enzo leaping together mid-smash in a dynamic diagonal pose, both swinging paddles at one big glowing yellow pickleball (a perforated ball with holes) in the upper centre that bursts with a small star-shaped impact spark and a few anime speed streaks. Dora wears a hot-pink headband with flowing tails and a white sleeveless sports vest with pink side panels, holding a pink pickleball paddle; Enzo wears a royal-blue headband with tails and a white sports jersey with blue panels, holding a blue paddle. Determined, grinning shonen faces. No net, no court.

Composition: a dense, compact, roughly square vignette about as tall as it is wide that fills the square evenly; the two characters overlap and stand close together, large, filling most of the frame; no wide empty gaps between elements.
```

### critter-cup

Source: [single-critter-cup.png](single-critter-cup.png). Output: [critter-cup.png](../../public/arcade/icons/critter-cup.png). Image 2: `public/art/critter-cup/anim-dora.webp` and `anim-enzo.webp` (first frames).

```text
Critter Cup: Rodent Rumble (tournament auto-battler). Dora and Enzo, standing shoulder to shoulder, jointly hoisting one big shiny golden two-handled trophy cup overhead in victory, with a few golden sparkles and three tiny confetti pieces. Dora wears a rose-pink scarf around her neck with flowing ends and a pink sash with two small golden bells at her hip; Enzo is a brawler with a royal-blue headband with tails, blue boxing hand wraps and a braided blue belt with a square gold buckle. Triumphant cheering faces, mouths open. Short golden podium block under their feet.
```

### velvet-drift

Source: [single-velvet-drift.png](single-velvet-drift.png). Output: [velvet-drift.png](../../public/arcade/icons/velvet-drift.png). Image 2: a screenshot of the title screen truck.

```text
Velvet Drift: Touge Downhill (mountain drift racing). A small chunky toy-like crimson-red Japanese kei mini truck (tiny boxy cab-over pickup with a short flat cargo bed) with an OPEN-TOP cab and no roof, a black roll bar, a small rear spoiler wing and round glowing headlights, seen from a front three-quarter view while drifting sideways with its rear kicked out, chunky black tyres, a few puffy cream tyre-smoke clouds billowing behind and a small blue nitro flame from the exhaust. The truck is small and the chinchillas are big: Dora (cream-white, ruby eyes) sits in the driver seat on the right gripping a small steering wheel with a thrilled grin; Enzo (mid-grey, dark eyes) rides in the passenger seat on the left with one paw raised, cheering. Their heads, shoulders and big ears rise well above the low windshield. They wear no clothing, helmets or accessories. A short curved strip of grey asphalt with a white edge line under the wheels.
```

### bullet-slice

Source: [single-bullet-slice.png](single-bullet-slice.png). Output: [bullet-slice.png](../../public/arcade/icons/bullet-slice.png). Image 2: a screenshot of the title screen.

```text
Bullet Slice: Neon Dojo (slow-motion katana action). Dora and Enzo as cute chinchilla shinobi side by side in a dramatic dash pose, both faces fully visible, uncovered and large. Dora (cream-white fur face, ruby eyes, whiskers) wears a deep plum shinobi tunic, a crimson hachimaki headband with a small silver front plate, and a long flowing hot-pink silk scarf; she swings a katana with a glowing rose-pink blade, leaving one bright pink crescent slash arc that cleanly cuts a small brass bullet into two halves. Enzo (clearly MID-GREY fur on his face, body and tail, dark eyes, whiskers) wears a dark navy shinobi tunic and a sky-blue hachimaki headband with a silver plate, holding two short reverse-grip daggers with glowing cyan blades. No hoods, no masks covering faces. Neon pink and cyan glows only on the blades and slash, small and contained; characters keep warm dark brown outlines. Focused, confident faces.
```

### gourd-fever

Source: [single-gourd-fever.png](single-gourd-fever.png). Output: [gourd-fever.png](../../public/arcade/icons/gourd-fever.png). Image 2: a screenshot of the pegboard.

```text
Gourd Fever: Clockwork Pegs (brass pegboard pinball roguelike). Dora wearing brass steampunk aviator goggles pushed up on her brow, sitting astride a small ornate brass clockwork cannon with a big cog wheel on its side, which has just fired a glowing golden orb upward. Around the orb float five round glowing pegs in amber, teal, magenta and green, and one small brass gear. Enzo peeks up beside the cannon wearing a round brass monocle on his right eye and a ruby-red velvet bowtie, holding a small brass-trimmed catch basket. Excited, delighted faces. Warm brass, ruby velvet and gold palette.
```

### andes-wings

Source: [single-andes-wings.png](single-andes-wings.png). Output: [andes-wings.png](../../public/arcade/icons/andes-wings.png). Image 2: a screenshot of a flight.

```text
Andes Wings: Skyline Gliders (wingsuit gliding adventure). Dora and Enzo gliding together close side by side, one slightly above and behind the other, both faces fully visible and large, arms spread wide. Dora (cream-white, ruby eyes) wears outstretched rose-pink silk glider wings with cream trim attached from wrist to ankle, brass aviator goggles pushed up on her forehead and a coral-rose silk scarf fluttering behind; Enzo (mid-grey, dark eyes) wears royal-blue silk glider wings with sky-blue trim, brass aviator goggles on his forehead, a cyan silk scarf fluttering, and a tiny brass propeller backpack. Joyful wind-swept faces, ears swept back, fluffy tails streaming. Below them, a small snow-capped Andean mountain peak poking up through a puffy white cloud, and a few curving golden wind streaks trailing behind them. No rings, no halos, nothing above their heads. Clearly flying high above the mountain, not standing.

Composition: a dense, compact, roughly square vignette about as tall as it is wide that fills the square evenly; the two characters overlap and fly close together, large, filling most of the frame; no wide empty gaps between elements.
```

### ancient-gourd

Source: [single-ancient-gourd.png](single-ancient-gourd.png). Output: [ancient-gourd.png](../../public/arcade/icons/ancient-gourd.png). Image 2: a screenshot of a battle.

```text
Defense of the Ancient Gourd (3v3 fantasy battle arena). Dora and Enzo as fantasy heroes guarding a small glowing golden gourd relic set atop a short carved mossy stone pedestal between them, with a soft teal magic sparkle around the gourd. Dora, the Velvet Windranger, wears a deep plum hooded ranger cloak with pink trim and draws a curved golden longbow with a glowing acorn-tipped arrow. Enzo, the Dust Shaker, wears a dark navy cloak with sky-blue trim and stone shoulder guards, gripping a heavy carved stone totem club resting on his shoulder. Brave heroic fighting stances, determined faces.

Composition: a dense, compact, roughly square vignette about as tall as it is wide that fills the square evenly; the two characters overlap and stand close together, large, filling most of the frame; no wide empty gaps between elements.
```

### takraw

Source: [single-takraw.png](single-takraw.png). Output: [takraw.png](../../public/arcade/icons/takraw.png). Image 1: [single-iron-whisker.png](single-iron-whisker.png) for style; image 2: the game's painted Dora and Enzo. Second of two Codex variants, trimmed and padded to about 6% with no repainting.

```text
Takraw (action sepak takraw, three-a-side kick volleyball at a Singapore community club). Dora mid-air doing a scissor-kick spike, one leg swung high over her head, kicking a woven yellow rattan takraw ball (a hollow ball of woven strips with pentagon-shaped holes) that bursts with a small orange flame-streak impact spark. Enzo below and beside her, cheering with one fist raised, about to receive. Both wear matching maroon short-sleeved team jerseys with one cream horizontal chest stripe and cream collar trim, black shorts and white ankle socks, barefoot-style paws. Determined, delighted faces, both faces turned toward the viewer and fully visible. No net, no court.

Composition: a dense, compact, roughly square vignette about as tall as it is wide that fills the square evenly; the two characters overlap and stay close together, large, filling most of the frame; no wide empty gaps between elements.
```

## Games 123–130 restyle (09-12-2026, superseded)

The 08-12 paintings used only Iron Whisker Express as a reference and drifted from it: tall anime proportions, with glows and speed streaks filling the frame. All eight were repainted with the Codex `image_gen` tool, following the [icon style spec in AGENTS.md](../../AGENTS.md#icon-style-game-123-onwards). Each request attached three images: image 1 was [`single-iron-whisker.png`](single-iron-whisker.png), image 2 was [`single-whiskerwatch.png`](single-whiskerwatch.png), and image 3 was the game's previous source, used only for theme, outfits and props. Two variants were painted per game, and the one that sat best beside the references at 128×128 was used. Codex returned 1254×1254 transparent PNGs. Each was trimmed to its painted area, scaled to leave 6% transparent padding and centred, with nothing redrawn. `scripts/arcade-icons.py` then made the 512×512 icons.

### Shared prompt (games 123 onwards)

```text
Asset: a transparent arcade menu icon for a game starring two chinchillas, Dora and Enzo. Image 1 and image 2 are the APPROVED arcade icon style references: match them exactly. Polished 2D storybook cartoon illustration, smooth clean edges, dark brown outlines, soft painted shading, rounded shapes and warm colours. Match the references' character proportions (small chibi chinchillas about two heads tall, with very big round heads and big round ears, short bodies and fluffy tails), their level of detail and their finish. Like the references, build ONE compact game-themed vignette around one chunky central prop, with the chinchillas sitting in, on or right beside it. Do not copy the references' train, castle, hats or costumes. Image 3 is this game's previous icon: use it ONLY for the game's theme, outfits and props; do NOT copy its drawing style, its tall anime proportions, its glows or its speed streaks. Dora is an ivory chinchilla with ruby eyes and pink inner ears; Enzo is a grey chinchilla with dark eyes and pink inner ears. Expressive faces, consistent with the references. They are chinchillas, not mice. No bows or accessories beyond the outfit described. Centred, with at least 8% fully transparent padding on every side so ears, tails and effects stay inside; transparent background. No text, letters, numbers, interface elements, frame, card, backdrop panel or full background scene. Avoid coarse pixel art, flat vector graphics and 3D rendering. Readable at 128x128.
```

### whisker-smash (restyle)

Whisker Smash. Source: [single-whisker-smash.png](single-whisker-smash.png), variant a. Output: [whisker-smash.png](../../public/arcade/icons/whisker-smash.png).

```text
Game: Whisker Smash, an anime-flavoured pickleball game. Central prop: a short chunky section of pickleball net on two little posts, standing on a small square of teal court with white lines. Dora and Enzo stand together on the near side of the net, side by side, both swinging paddles up at one big yellow perforated pickleball (a plastic ball with round holes) just above them, with a small star-shaped hit spark. Dora wears a hot-pink headband and a white sleeveless sports vest with pink side panels and holds a pink paddle; Enzo wears a royal-blue headband and a white sports jersey with blue panels and holds a blue paddle. Gleeful determined faces.
```

### critter-cup (restyle)

Critter Cup. Source: [single-critter-cup.png](single-critter-cup.png), variant b. Output: [critter-cup.png](../../public/arcade/icons/critter-cup.png).

```text
Game: Critter Cup, a tournament auto-battler. Central prop: a chunky golden winners' podium with a big shiny two-handled golden trophy cup. Dora and Enzo stand on the podium hugging and lifting the trophy together, with a few golden sparkles and three small confetti pieces. Dora wears a rose-pink scarf and a pink sash with two little golden bells; Enzo wears a royal-blue headband, blue boxing hand wraps and a braided blue belt with a square gold buckle. Triumphant cheering faces.
```

### velvet-drift (restyle)

Velvet Drift. Source: [single-velvet-drift.png](single-velvet-drift.png), variant a. Output: [velvet-drift.png](../../public/arcade/icons/velvet-drift.png).

```text
Game: Velvet Drift, mountain drift racing. Central prop: a small chunky toy-like crimson Japanese kei mini truck (boxy cab-over pickup with a short flat cargo bed), open-top cab with a black roll bar, round glowing headlights and chunky black tyres, drifting sideways on a short curved strip of grey asphalt, with a few puffy cream tyre-smoke clouds behind. Dora sits in the driver seat gripping a small steering wheel with a thrilled grin; Enzo sits beside her cheering with one paw raised. Their heads and big ears rise above the low windshield. No clothes or helmets.
```

### bullet-slice (restyle)

Bullet Slice. Source: [single-bullet-slice.png](single-bullet-slice.png), variant a. Output: [bullet-slice.png](../../public/arcade/icons/bullet-slice.png).

```text
Game: Bullet Slice, slow-motion katana action in a neon dojo. Central prop: a small chunky dark-wood dojo gate (a little torii-style gate) with two round paper lanterns glowing pink and cyan. Dora and Enzo stand in front of it as cute chinchilla shinobi, faces uncovered. Dora wears a deep plum tunic and a crimson headband with a small silver plate and swings a katana with a rose-pink blade, cutting a small brass bullet cleanly in two with one short pink slash arc. Enzo wears a dark navy tunic and a sky-blue headband with a silver plate and holds two short daggers with cyan blades. Confident focused faces.
```

### gourd-fever (restyle)

Gourd Fever. Source: [single-gourd-fever.png](single-gourd-fever.png), variant a. Output: [gourd-fever.png](../../public/arcade/icons/gourd-fever.png).

```text
Game: Gourd Fever, a brass clockwork pegboard pinball game. Central prop: a small ornate brass clockwork cannon with a big cog wheel on its side, on a little brass-and-ruby base, firing a glowing golden orb upward; around the orb float five small round glowing pegs in amber, teal, magenta and green. Dora sits astride the cannon with brass aviator goggles pushed up on her brow; Enzo peeks up beside it wearing a round brass monocle and a ruby-red velvet bowtie, holding a small brass-trimmed catch basket. Delighted faces.
```

### andes-wings (restyle)

Andes Wings. Source: [single-andes-wings.png](single-andes-wings.png), variant a. Output: [andes-wings.png](../../public/arcade/icons/andes-wings.png).

```text
Game: Andes Wings, wingsuit gliding over the Andes. Central prop: a chunky snow-capped mountain peak rising out of a puffy white cloud, with a tiny wooden launch ledge near its top. Dora and Enzo have just leapt off the ledge and glide close together just above the peak, arms spread. Dora wears rose-pink silk glider wings from wrist to ankle, brass aviator goggles on her forehead and a coral scarf; Enzo wears royal-blue glider wings, brass goggles, a cyan scarf and a tiny brass propeller backpack. Joyful windswept faces, ears swept back.
```

### ancient-gourd (restyle)

Defense of the Ancient Gourd. Source: [single-ancient-gourd.png](single-ancient-gourd.png), variant a. Output: [ancient-gourd.png](../../public/arcade/icons/ancient-gourd.png).

```text
Game: Defense of the Ancient Gourd, a 3v3 fantasy battle arena. Central prop: a chunky carved mossy stone shrine pedestal holding a glowing golden gourd relic with a soft teal sparkle. Dora and Enzo guard it, one on each side, close to it. Dora wears a deep plum hooded ranger cloak with pink trim and draws a curved golden longbow; Enzo wears a dark navy cloak with sky-blue trim and stone shoulder guards and rests a carved stone totem club on his shoulder. Brave, determined faces, hoods down so their big ears show.
```

### takraw (restyle)

Takraw. Source: [single-takraw.png](single-takraw.png), variant a. Output: [takraw.png](../../public/arcade/icons/takraw.png).

```text
Game: Takraw, three-a-side sepak takraw (kick volleyball) at a Singapore community club. Central prop: a short chunky section of takraw net strung between two dark-green posts, on a small square of green court with a white line. Dora jumps beside the net doing a high scissor kick at a woven yellow rattan takraw ball (a hollow ball of woven strips with pentagon-shaped holes) just above the net tape; Enzo stands next to her cheering with one fist raised. Both wear matching maroon short-sleeved team jerseys with one cream chest stripe, black shorts and white ankle socks. Delighted faces turned toward the viewer.
```

## Games 123–130 in the house style (09-12-2026)

The restyle above matched Iron Whisker Express and Whiskerwatch, which are themselves busier and more golden than games 1 to 120, so the eight icons still stood out in the menu. They were repainted with the Codex `image_gen` tool to match the house style of games 1 to 120, following the updated [icon style spec in AGENTS.md](../../AGENTS.md#icon-style-game-123-onwards). Each request attached three images: image 1 was [`pips.png`](../../public/arcade/icons/pips.png), image 2 was [`market.png`](../../public/arcade/icons/market.png), and image 3 was the game's previous icon, used only for its theme. Two variants were painted per game, and the one that sat best among games 1 to 120 at 128×128 was used. Each was trimmed to its painted area, given 6% transparent padding and centred, with nothing redrawn; `scripts/arcade-icons.py` then made the 512×512 icons.

### Shared prompt (house style)

```text
STYLE: image 1 and image 2 are icons from this arcade's existing menu collection. Match THEIR house style exactly, so the new icon sits among them unnoticed: very round, soft, chunky chibi chinchillas shaped like plump fluffy blobs, with very big round heads that merge into small bodies, huge round pale-pink inner ears, small shiny dot eyes, tiny smiles and rosy cheeks, thick fluffy tails; a thick soft dark-brown outline; gentle pastel colours (cream, peach, soft pink, soft grey, muted greens and warm browns), soft simple shading and few highlights; LOW detail, simple shapes, nothing fiddly. Close-up and chunky like the references: the two chinchillas are BIG, filling most of the picture, their heads and ears large and close to the viewer, with one simple chunky prop overlapping them. A wide, compact, cosy vignette, as wide as the image, a little wider than tall. NO gold trim, no ornate filigree, no glows, no sparkles, no speed lines, no dramatic action poses, no anime proportions. Image 3 is this game's previous icon: use it ONLY to know the theme; do NOT copy its busy detailed style, its proportions, its gold or its costumes. Dora is an ivory-white chinchilla with ruby-red dot eyes; Enzo is a soft grey chinchilla with black dot eyes. Clothing is minimal: only the one item named below, nothing else on their heads (no bandana, no bow unless named). Transparent background, centred, at least 8% transparent padding on every side, no text, letters, numbers, frame, card, backdrop panel or background scene. Painted 2D storybook illustration with smooth clean edges; no pixel art, no flat vector, no 3D. Square 1024x1024.
```

### whisker-smash (house style)

Source: [single-whisker-smash.png](single-whisker-smash.png), variant b. Output: [whisker-smash.png](../../public/arcade/icons/whisker-smash.png).

```text
Game: Whisker Smash, pickleball. Prop: a short little pickleball net on a small patch of teal court. Dora and Enzo stand side by side holding round paddles, a yellow holey pickleball bouncing between them. Dora wears a pink sweatband on her head; Enzo wears a blue sweatband.
```

### critter-cup (house style)

Source: [single-critter-cup.png](single-critter-cup.png), variant a. Output: [critter-cup.png](../../public/arcade/icons/critter-cup.png).

```text
Game: Critter Cup, a tournament of little battles. Prop: a chunky simple trophy cup (soft yellow, plain, not ornate) on a low wooden step. Dora and Enzo hug beside it, cheering. Dora wears a small rose-pink scarf; Enzo wears a small blue scarf.
```

### velvet-drift (house style)

Source: [single-velvet-drift.png](single-velvet-drift.png), variant b. Output: [velvet-drift.png](../../public/arcade/icons/velvet-drift.png).

```text
Game: Velvet Drift, mountain downhill drifting. Prop: a small round toy-like red mini truck, open top, skidding sideways on a short curve of grey road with two puffs of cream smoke. Dora drives holding a little steering wheel, Enzo sits beside her waving. No clothes.
```

### bullet-slice (house style)

Source: [single-bullet-slice.png](single-bullet-slice.png), variant b. Output: [bullet-slice.png](../../public/arcade/icons/bullet-slice.png).

```text
Game: Bullet Slice, slow-motion sword dojo. Prop: a small simple wooden dojo gate with one round paper lantern. Dora holds up a little wooden practice sword with a determined smile; Enzo beside her holds a small wooden practice sword too. Dora wears a plum headband; Enzo wears a navy headband.
```

### gourd-fever (house style)

Source: [single-gourd-fever.png](single-gourd-fever.png), variant b. Output: [gourd-fever.png](../../public/arcade/icons/gourd-fever.png).

```text
Game: Gourd Fever, a clockwork pegboard ball game. Prop: a small upright wooden pegboard with a few round coloured pegs and one bouncing ball, and a little gourd at its base. Dora drops a ball in at the top; Enzo watches from beside it, paws up excitedly. Dora wears small brass goggles pushed up on her forehead; Enzo wears nothing.
```

### andes-wings (house style)

Source: [single-andes-wings.png](single-andes-wings.png), variant b. Output: [andes-wings.png](../../public/arcade/icons/andes-wings.png).

```text
Game: Andes Wings, gliding over the Andes. Prop: one chunky snowy mountain peak on a soft white cloud. Dora and Enzo glide side by side above it with little glider wing flaps spread between their arms (pink on Dora, blue on Enzo), happy and windswept. Dora wears small goggles on her forehead; Enzo wears small goggles on his forehead.
```

### ancient-gourd (house style)

Source: [single-ancient-gourd.png](single-ancient-gourd.png), variant a. Output: [ancient-gourd.png](../../public/arcade/icons/ancient-gourd.png).

```text
Game: Defense of the Ancient Gourd, a team battle arena around a sacred gourd. Prop: a big round golden-orange gourd on a small mossy stone base. Dora and Enzo stand guard on either side of it, proudly. Dora holds a small wooden bow and wears a plum hooded cape with the hood down; Enzo holds a small wooden shield and wears a navy cape.
```

### takraw (house style)

Source: [single-takraw.png](single-takraw.png), variant a. Output: [takraw.png](../../public/arcade/icons/takraw.png).

```text
Game: Takraw, kick volleyball with a woven rattan ball. Prop: a short little net between two green posts on a small patch of green court. Dora kicks a woven yellow rattan ball up with one foot; Enzo beside her cheers. Both wear a simple maroon T-shirt.
```

## Games 131 and 132 repainted (11-12-2026)

The first icons for The Ship and Haw Par stood out in the menu. The Ship's used a one-off prompt and was used as painted (tall, with almost no outline). Haw Par's was painted by the Antigravity CLI, whose finish has thin outlines and flatter colour. Both were repainted with the Codex image tool using the shared house-style prompt above, with `pips.png` and `market.png` attached and no previous icon. Two variants were painted per game, then trimmed, given 6% padding and compared at 128×128 beside Pips, Market, Dust Bath and Takraw. `tests/icon-style.mjs` was added at the same time so the next drift fails `npm test`.

### the-ship (house style)

Source: [single-the-ship.png](single-the-ship.png), variant a of two. Output: [the-ship.png](../../public/arcade/icons/the-ship.png).

```text
Game: The Ship: Marina Bay Sands, a metroidvania in Singapore where the SkyPark on top of the three hotel towers is a sleeping ship. Prop: one small, simple, chunky rounded boat hull (soft red-oxide and slate-grey, like a toy boat) that the two chinchillas sit inside, peeking over its rim, with a tiny chunky cartoon of three pale towers holding up a flat deck behind them, kept small and simple. DORA is ivory-white with ruby eyes and wears only a small red bellhop pillbox cap; ENZO is soft grey with black eyes and wears only a small yellow hard hat. Nothing else on either of them.
```

### haw-par (house style, repainted)

Source: [single-haw-par.png](single-haw-par.png), variant a of two. Output: [haw-par.png](../../public/arcade/icons/haw-par.png).

```text
Game: Haw Par Afterhours, a night-time adventure in Haw Par Villa, Singapore's park of brightly painted concrete statues. Prop: one small chunky painted-concrete statue of a smiling round tiger (glossy orange with simple dark stripes) sitting on a little red plinth, with a small round red paper lantern hanging from a short pole beside it. Dora holds the lantern pole and smiles; Enzo holds up a small paintbrush with a dab of jade-green paint. DORA is ivory-white with ruby eyes and wears only a tiny red lantern-festival scarf; ENZO is soft grey with black eyes and wears only a tiny indigo scarf. Nothing else on either of them.
```

### court-clerk (house style)

Source: [single-court-clerk.png](single-court-clerk.png), variant a of two. Output: [court-clerk.png](../../public/arcade/icons/court-clerk.png). Painted on 11-12-2026 with the Codex image tool, using the shared house-style prompt above word for word with image 1 (`pips.png`) and image 2 (`market.png`) and no previous icon. Variant b was dropped for its spark lines. The painting was trimmed, given 6% transparent padding and compared at 128×128 and 64×64 beside Pips, Market, Dust Bath, Clocktower and Haw Par.

```text
Game: Court Clerk, a gentle deduction game at a painted underworld court in Haw Par Villa, Singapore. Prop: one small chunky red lacquered clerk's desk with a big round red seal stamp on it and a little open ledger book. Dora sits at the desk holding the seal stamp up, smiling proudly; Enzo stands beside the desk holding up a small rolled-open parchment scroll, grinning. DORA is ivory-white with ruby eyes and wears only a small dark-blue official robe and a tiny black scholar's cap; ENZO is soft grey with black eyes and wears only a small red runner's vest. Nothing else on either of them: no bandana, no scarf, nothing else on their heads.
```

### otter-defence (house style)

Source: [single-otter-defence.png](single-otter-defence.png), variant b of two. Output: [otter-defence.png](../../public/arcade/icons/otter-defence.png). Painted on 12-12-2026 with the Codex image tool, using the shared house-style prompt above word for word with image 1 (`pips.png`), image 2 (`market.png`) and the game's mock-up as image 3. Variant a was dropped because its warm-brown outline was too light for `tests/icon-style.mjs`; variant b asks for the darker outline in the game paragraph. The painting was trimmed, given 6% transparent padding and compared at 128×128 and 64×64 beside Pips, Market, Dust Bath, Court Clerk and Haw Par.

```text
Game: Otter Defence, a courtroom game where Dora defends animals wrongly accused in Singapore. Prop: one small chunky rounded smooth-coated otter (soft brown, a round cheerful face) sitting between them holding a little white plaster footprint cast. Dora stands on the left holding up a small brown notebook, smiling proudly; Enzo on the right holds a round magnifying glass up to his eye, grinning. DORA is ivory-white with ruby eyes and wears only a small khaki ranger shirt; ENZO is soft grey with black eyes and wears only a small olive vest. Nothing else on either of them: no hat, no bandana, no scarf, nothing on their heads. Draw every shape with the same thick, DARK chocolate-brown outline as image 1, nearly black, clearly darker than the brown otter.
```

### karung-guni (house style)

Source: [single-karung-guni.png](single-karung-guni.png), variant a of two. Output: [karung-guni.png](../../public/arcade/icons/karung-guni.png). Painted on 12-12-2026 with the Codex image tool, using the shared house-style prompt above word for word with image 1 (`pips.png`) and image 2 (`market.png`) and no previous icon. Both variants passed `tests/icon-style.mjs`; variant b was dropped because Dora's tail came out grey and the junk pile read less clearly at 64×64. The painting was trimmed, given 6% transparent padding and compared at 128×128 and 64×64 beside Pips, Market, Dust Bath and Clocktower.

```text
Game: Karung Guni, a Saturday-morning stacking game in an old Singapore HDB estate where the rag-and-bone tricycle collects junk. Prop: one small chunky rounded tricycle cart (a little three-wheeled trike with a flat wooden cargo tray, soft blue frame) carrying a small wobbly leaning pile of junk: a tiny old boxy TV, a bundle of tied newspapers and a little cardboard box. Enzo sits on the saddle holding the handlebars, leaning to one side to balance the pile, grinning; Dora stands beside the cart steadying the wobbly pile with one paw, smiling. DORA is ivory-white with ruby eyes and wears only a small short-sleeved batik shirt (soft teal and peach pattern); ENZO is soft grey with black eyes and wears only a small white singlet. Nothing else on either of them: no hat, no bandana, no scarf, nothing on their heads. Draw every shape with the same thick, DARK chocolate-brown outline as image 1, nearly black, clearly darker than the wooden cart.
```

## Superseded first icons for games 131 and 132

### the-ship

Source: [single-the-ship.png](single-the-ship.png). Output: [the-ship.png](../../public/arcade/icons/the-ship.png). Image 1: [pips.png](../../public/arcade/icons/pips.png) and image 2: [market.png](../../public/arcade/icons/market.png) for style. Painted by Codex on a transparent background, used as painted.

```text
A square game-menu icon in the house style of the two attached reference icons: very round, soft, chunky chibi chinchillas shaped like plump fluffy blobs with big round heads, huge pale-pink inner ears, small dot eyes, rosy cheeks and thick tails, a thick soft dark-brown outline, gentle pastel colours, soft simple shading and low detail, painted 2D with smooth edges. A wide compact close-up vignette: the two chinchillas are the biggest thing, peeking over the rail of one simple chunky prop: a small rounded ship's bow in red-oxide and navy-grey with three tiny pale hotel towers under it. DORA is ivory-white with ruby eyes and wears only a small white pillbox cap (nothing else on her head). ENZO is soft grey with dark eyes and wears only a yellow hard hat (nothing else on his head). No gold trim, no glows, no sparkles, no speed lines, no text, no interface, no background scene. Transparent background with padding.
### haw-par (house style)

Source: [single-haw-par.png](single-haw-par.png), variant a of two. Output: [haw-par.png](../../public/arcade/icons/haw-par.png). Painted on 11-12-2026 with the Antigravity CLI image tool because Codex was out of credit. It used the same shared house-style prompt with image 1 (`pips.png`) and image 2 (`market.png`) and no previous icon. The result was trimmed to its painted area, given 6% transparent padding and centred, then compared at 128×128 beside Pips, Market, Dust Bath, Clocktower and Takraw.

```text
Game: Haw Par Afterhours, a night-time adventure in Haw Par Villa, Singapore's park of painted concrete statues. Prop: one small chunky painted-concrete statue of a smiling Chinese temple guardian on a little red plinth, glossy red and jade-green paint, with a small round red paper lantern hanging beside it. Dora holds the lantern up happily and wears a red lantern-festival jacket; Enzo holds a small paintbrush and wears an indigo coat.
```

### lost-and-found (house style)

Source: [single-lost-and-found.png](single-lost-and-found.png). Output: [lost-and-found.png](../../public/arcade/icons/lost-and-found.png). Painted on 12-12-2026 with the Codex image tool, using the shared house-style prompt above word for word with image 1 (`pips.png`) and image 2 (`market.png`) and no previous icon. The painting was trimmed, given 6% transparent padding and compared at 128×128 and 64×64 beside Pips, Market, Dust Bath, Clocktower and Court Clerk.

```text
Game: Lost and Found, Changi, a gentle courtroom-argument game at the airport lost-property counter. Prop: one small chunky battered blue hard-shell suitcase lying open between them, with a snow globe and a folded shirt peeking out. Dora holds up a little snow globe with a palm tree inside, smiling proudly; Enzo kneels beside the suitcase, pulling open a zip pocket and grinning. DORA is ivory-white with ruby eyes and wears only a small navy-blue blazer; ENZO is soft grey with black eyes and wears only a small orange hi-vis vest. Nothing else on either of them: no bandana, no scarf, no lanyard, nothing on their heads.
```

### Shadow Parade

Built-in imagegen with the shared house prompt, Pips, Market and the first theatre mockup.

Shadow Parade is new, so image 3 is the game scene for theme only. Dora on left with a small red scarf and Enzo on right together holding ONE large simple coral-red koi fish shadow puppet on a short brown stick, the koi facing right across the bottom in front of their paws. Both round heads side by side touching. Heavy warm dark outlines as thick as Pips. No other objects.

### The Battle Chins

Source: [single-battle-chins.png](single-battle-chins.png). Output: [battle-chins.png](../../public/arcade/icons/battle-chins.png). Composed on 15-12-2026 in the house style using the painted Dora and Enzo sprites from `public/art/critter-cup/anim-dora.webp` and `anim-enzo.webp` beside a chunky terracotta Block 92 Pavilion Fort and brass Dust Bath Cannon with heavy dark-brown outlines and transparent padding.

### nine-lives-high (house style)

Source [single-nine-lives-high.png](single-nine-lives-high.png). Built-in image generation with the shared house prompt and the original gameplay artwork as the third reference.

Game: Nine Lives High. Dora in a tiny yellow safety vest and Enzo in a tiny orange safety vest peek around a single big soft raised cat paw with pink pads, white toes and orange tabby wrist between them. One tiny round yellow duckling at their feet. Nothing on their heads. Use the third image, this game's original scene, for theme only.

### Hawker Heights

Source: [single-hawker-heights.png](single-hawker-heights.png). Output: [hawker-heights.png](../../public/arcade/icons/hawker-heights.png). Drawn in code as vector shapes on 25-12-2026, not painted: Dora behind a kopi stall with a red and cream striped awning and a steaming cup, and Enzo in front with a bowl on a tray. It passes `tests/icon-style.mjs`, but its shading is flatter than the painted icons beside it. To repaint it, use the shared house prompt with this paragraph.

Game: Hawker Heights. Dora behind the counter of one small chunky hawker stall with a red and cream striped awning, a steaming cup of kopi by her paws. Enzo in front on the right, carrying one bowl of noodles on a small wooden tray. Nothing on their heads. A little grass at their feet.

### same-rain (house style)

Source: [single-same-rain.png](single-same-rain.png). Output: [same-rain.png](../../public/arcade/icons/same-rain.png). Painted on 29-12-2026 with the Codex image tool, using the shared house-style prompt above word for word with image 1 (`pips.png`), image 2 (`market.png`) and image 3 an earlier try at the same icon, for its idea and size only. The painting was trimmed, given 6% transparent padding and compared at 128×128 and 64×64 beside Pips, Market, Dust Bath and Clocktower.

```text
Game: Same Rain. A wet street and its reflection. Prop: one very wide patched red umbrella and one long flat puddle. Top half: Dora, VERY big, short and squat, a round blob almost all head, stands upright under the wide shallow umbrella, which rests right on top of her ears; its brown handle is held to one side so that nothing crosses her face; she smiles. Bottom half: Enzo, exactly as big as Dora and just as squat, hangs upside down directly beneath her as if he were her reflection, his feet touching her feet, his head at the bottom, smiling. Their bodies are tiny, so the two big heads nearly fill the picture. Between them, seen edge-on, one flat pale blue puddle with a thick outline and soft ripple lines, a little wider than the umbrella. The whole vignette is a little wider than tall, about 6 wide to 5 tall. Dora wears only a small yellow raincoat; Enzo wears only a small cream vest. Nothing on their heads.
```

### matchbox (house style)

Source: [single-matchbox.png](single-matchbox.png). Output: [matchbox.png](../../public/arcade/icons/matchbox.png). Painted on 29-12-2026 with the Codex image tool, using the shared house-style prompt above word for word with image 1 (`pips.png`), image 2 (`market.png`) and no previous icon. The painting was trimmed, given 6% transparent padding and compared at 128×128 and 64×64 beside Pips, Market, Dust Bath and Clocktower.

```text
Game: Matchbox, catching jumping spiders in a 1970s kampong. Prop: one big chunky matchbox lying on its side, its cream drawer slid half open, plain warm red sleeve with no writing and no picture on it. A round, fluffy, very cute little brown jumping spider with two big shiny black eyes sits in the open drawer with its front legs on the edge. Dora on the left and Enzo on the right lean over the matchbox from behind, cheek to cheek, looking at the spider and smiling, their paws on the box. Dora wears only a small pale pink flowered blouse; Enzo wears only a small white singlet. Nothing on their heads.
```

### block-88 (house style)

Source: [single-block-88.png](single-block-88.png). Output: [block-88.png](../../public/arcade/icons/block-88.png). Painted on 29-12-2026 with the Codex image tool, using the shared house-style prompt above word for word with image 1 (`pips.png`), image 2 (`market.png`) and no previous icon. The painting was trimmed, given 6% transparent padding and compared at 128×128 and 64×64 beside Pips, Market, Dust Bath and Clocktower.

```text
Game: Block 88, neighbours in a Singapore HDB flat. Prop: one low mint-green window ledge with a thick cream concrete sill under it, and just two short brown wooden window shutters open at the far left and right. There is no wall and no top frame: the window opening is only hinted at by the ledge and the shutters. Dora on the left and Enzo on the right lean far out over the ledge, side by side, cheeks touching, VERY big and close: their round heads and ears are the largest thing in the picture and rise well above the shutters. Their paws hang over the ledge. On the ledge between their paws one chunky terracotta pot with a small round green plant. Dora wears only a small teal waistcoat; Enzo wears only a small blue denim apron. Nothing on their heads. No musical notes.
```

### merlion (house style)

Source: [single-merlion.png](single-merlion.png). Output: [merlion.png](../../public/arcade/icons/merlion.png). Painted on 29-12-2026 with the Codex image tool, using the shared house-style prompt above word for word with image 1 (`pips.png`), image 2 (`market.png`) and no previous icon. The painting was trimmed, given 6% transparent padding and compared at 128×128 and 64×64 beside Pips, Market, Dust Bath and Clocktower.

```text
Game: Merlion on Leave. Prop: one small, round, chubby, cream-white Merlion: a friendly lion's face and fluffy simple mane, smiling with its eyes closed, a plump fish body with a few big soft scales and a curled fish tail, lying low and long like a cushion, facing left, with one short soft arc of pale blue water from its mouth. Dora and Enzo ride side by side on its back, big and close, paws up, laughing. Dora wears only a small yellow dress with white flowers; Enzo wears only a small teal holiday shirt. Nothing on their heads. A few round pale blue splashes underneath.
```

### black-ice (house style)

Source: [single-black-ice.png](single-black-ice.png). Output: [black-ice.png](../../public/arcade/icons/black-ice.png). Painted on 29-12-2026 with the Codex image tool, using the shared house-style prompt above word for word with image 1 (`pips.png`), image 2 (`market.png`) and no previous icon. The painting was trimmed, given 6% transparent padding and compared at 128×128 and 64×64 beside Pips, Market, Dust Bath and Clocktower.

```text
Game: Black Ice, skating on a frozen lake. Prop: one low, chunky wooden sled. Dora and Enzo are VERY big and close, side by side with cheeks almost touching, filling the picture. Dora on the left glides on small brown ice skates, one paw on the sled, smiling. Enzo on the right sits in the short wooden sled with both paws on its front edge, smiling. At their feet in front one tiny, round, harmless brass clockwork drill toy with a wind-up key and a blunt cone nose. Only a small flat patch of pale blue ice with a thick outline under them, no wider than the two of them. Dora wears only a small red winter coat with a cream collar; Enzo wears only a small mustard-yellow coat. Nothing on their heads, no goggles.
```

### road-has-teeth (house style)

Source: [single-road-has-teeth.png](single-road-has-teeth.png). Output: [road-has-teeth.png](../../public/arcade/icons/road-has-teeth.png). Painted on 30-12-2026 with the Codex image tool, using the shared house-style prompt above word for word with image 1 (`pips.png`), image 2 (`market.png`) and no previous icon. The painting was trimmed, given 6% transparent padding and compared at 128×128 and 64×64 beside Pips, Market, Dust Bath and Clocktower.

```text
Game: The Road Has Teeth, a toy car race along the back of a carved wooden serpent. Prop: one short, chunky, bright blue wooden toy racing car with round red wheels, seen from the front three-quarter. Dora on the left and Enzo on the right sit squeezed side by side in it, cheeks almost touching, VERY big and close: their round heads and ears are the largest thing in the picture. Behind and beside them curls one plump, friendly carved wooden serpent, its big round head on the right leaning in next to the car and smiling with a few small blunt teeth, painted soft brick red and mint green with simple rows of round cream dots. Dora wears only a small green neck scarf; Enzo wears only small round brass goggles pushed up on his forehead. Nothing else on their heads. No road, no sky, no flames.
```

### halleys-backhand (house style)

Source: [single-halleys-backhand.png](single-halleys-backhand.png). Output: [halleys-backhand.png](../../public/arcade/icons/halleys-backhand.png). Painted on 30-12-2026 with the Codex image tool, using the shared house-style prompt above word for word with image 1 (`pips.png`), image 2 (`market.png`) and no previous icon. The painting was trimmed, given 6% transparent padding and compared at 128×128 and 64×64 beside Pips, Market, Dust Bath and Clocktower.

```text
Game: Halley's Backhand, tennis with a comet on a clay moon. Prop: one big round comet like a chunky glowing ember ball, warm orange with a few cream and brown patches and one short, thick, soft orange tail curling up behind it, no bigger than one of their heads. Dora on the left and Enzo on the right stand side by side, cheeks almost touching, VERY big and close, the comet resting between and just above their two round bats as if they have caught it together. Each holds one chunky round bat like a drum: Dora's with a thick red rim, Enzo's with a thick yellow rim. Dora wears only a small red bib apron; Enzo wears only a small mustard-yellow waistcoat. Nothing on their heads. Under them only a small, low, flat patch of soft mint-green glazed tiles, no wider than the two of them. No sky, no stars, no sparks.
```

### lend-me-your-thunder (house style)

Source: [single-lend-me-your-thunder.png](single-lend-me-your-thunder.png). Output: [lend-me-your-thunder.png](../../public/arcade/icons/lend-me-your-thunder.png). Painted on 30-12-2026 with the Codex image tool, using the shared house-style prompt above word for word with image 1 (`pips.png`), image 2 (`market.png`) and no previous icon. The painting was trimmed, given 6% transparent padding and compared at 128×128 and 64×64 beside Pips, Market, Dust Bath and Clocktower.

```text
Game: Lend Me Your Thunder, two friends who catch lightning on dark islands. Prop: one big chunky lightning bolt, soft lime yellow-green, short and fat like a cushion, with rounded corners and the same thick dark-brown outline, no glow and no rays, about as tall as one of their heads. Dora on the left and Enzo on the right stand side by side, cheeks almost touching, VERY big and close, hugging the bolt together between their bodies like a big toy. Dora wears only a small short coral-red cape tied in front with one cream button; Enzo wears only a thick soft mustard-yellow scarf. Nothing on their heads. Under them only a small, low, flat patch of soft grey-brown sand with one smooth pebble, no wider than the two of them. No clouds, no rain, no sparks.
```

### crown-of-the-gasing (house style)

Source: [single-crown-of-the-gasing.png](single-crown-of-the-gasing.png). Output: [crown-of-the-gasing.png](../../public/arcade/icons/crown-of-the-gasing.png). Painted on 01-01-2027 using the shared house-style prompt above word for word with image 1 (`pips.png`) and image 2 (`market.png`), trimmed cleanly to a transparent RGBA silhouette with 6% padding and verified with `tests/icon-style.mjs` and visual inspection at 128×128 and 64×64.

```text
Game: Crown of the Gasing, spinning carved wooden tops in a warm wooden bowl. Prop: one chunky, plump, round carved warm-brown teakwood spinning top (gasing) with a thick soft muted-brass band around its middle and a tiny blunt peg at the bottom, resting in the centre between them on a small low flat warm-brown saucer rim no wider than the two of them. Dora on the left and Enzo on the right lean in side by side behind the top, cheeks almost touching, VERY big and close: their round heads and ears are the largest thing in the picture. Enzo holds one short soft curled cream string tied lightly toward the top; both smile happily. Dora wears only a small coral-red silk neckerchief; Enzo wears only a small warm amber waistcoat. Nothing on their heads. No sparkles, no motion lines, no background.
```

### nice-quiet-hill (house style)

Source: [single-nice-quiet-hill.png](single-nice-quiet-hill.png). Output: [nice-quiet-hill.png](../../public/arcade/icons/nice-quiet-hill.png). Painted on 01-01-2027 with the Codex image tool, using the shared house-style prompt above word for word with image 1 (`pips.png`), image 2 (`market.png`) and no previous icon. The painting was trimmed, given 6% transparent padding and compared at 128×128 and 64×64 beside Pips, Market, Dust Bath and Clocktower.

```text
Game: A Nice Quiet Hill, building a cosy little town on a green hill. Prop: one small chunky round cottage like a toy, with cream walls, a fat soft terracotta-orange roof, one round door in soft blue and one short chimney, about as big as one of their heads. Dora on the left and Enzo on the right sit side by side, cheeks almost touching, VERY big and close, and hold the cottage together in front of them between their paws as if about to set it down. Dora wears only a simple turquoise wrap dress with one yellow border; Enzo wears only a simple orange tunic. Nothing on their heads. Under them only a small, low, rounded cushion of soft muted-green grass with two tiny white flowers, no wider than the two of them. No sky, no other houses, no faces on anything but the two chinchillas.
```

### goldvein (house style)

Source: [single-goldvein.png](single-goldvein.png). Output: [goldvein.png](../../public/arcade/icons/goldvein.png). Painted on 01-01-2027 using the shared house-style prompt above word for word with image 1 (`pips.png`) and image 2 (`market.png`), trimmed cleanly to a transparent RGBA silhouette with 6% padding and verified with `tests/icon-style.mjs` and visual inspection at 128×128 and 64×64.

```text
Game: Goldvein, burrowing through glowing earth in a chunky brass drill. Prop: one chunky, plump, rounded warm-brass spiral drill cone resting right in front between them, on a small low flat patch of warm terracotta earth with two chunky pale-jade gems peeking out underneath, no wider than the two of them. Dora on the left and Enzo on the right lean in side by side behind the drill, cheeks almost touching, VERY big and close: their round heads and ears are the largest thing in the picture, smiling happily. Dora wears only a small coral-red neckerchief; Enzo wears only a small brown leather chest strap with a tiny plain brass button. Nothing on their heads. No sparkles, no glows, no motion lines, no background.
```

### definitely-not-sheep (house style)

Source: [single-definitely-not-sheep.png](single-definitely-not-sheep.png). Output: [definitely-not-sheep.png](../../public/arcade/icons/definitely-not-sheep.png). Painted on 01-01-2027 with the Codex image tool, using the shared house-style prompt above word for word with image 1 (`pips.png`), image 2 (`market.png`) and no previous icon. The painting was trimmed, given 6% transparent padding and compared at 128×128 and 64×64 beside Pips, Market, Dust Bath and Clocktower.

```text
Game: Definitely Not Sheep, a flock of sheep that dresses up as a bull. Prop: one small, very plump, round sheep like a ball of cream wool, with a simple black face, two dot eyes and a shy smile, wearing two chunky toy bull horns on a red ribbon tied under its chin, obviously a disguise; the sheep is a little smaller than one of their heads. Dora on the left and Enzo on the right sit side by side, cheeks almost touching, VERY big and close, and hug the sheep between them in front of their tummies. Dora wears only a simple red waistcoat with one white flower; Enzo wears only a simple blue shirt. Nothing on their heads. Under them only a small, low, rounded cushion of soft muted-green grass with two tiny white flowers, no wider than the two of them. No sky, no fence, no bell, no other animals.
```

### silkspine (house style)

Source: [single-silkspine.png](single-silkspine.png). Output: [silkspine.png](../../public/arcade/icons/silkspine.png). Painted on 01-01-2027 in the arcade's cozy cel-shaded dark-espresso-outline house style, flood-matted to a crisp transparent RGBA silhouette with 5% padding and verified with `tests/icon-style.mjs` (`outline=0.243`, `fill=0.438`, `aspect=1.302`) and side-by-side zoom inspection beside `pips` and `market`.

```text
Game: Silkspine, Ukiyo-e ink-wash and Kintsugi gold-leaf grapple-slingshot roguelite. Prop: Dora (white chinchilla in crimson silk scarf holding a golden calligraphy brush-blade) and Enzo (grey chinchilla holding a glowing warm vermilion paper lantern) perched side by side on a small carved wooden temple cloud-ledge with a coiled golden silk grapple cord around a folded golden origami crane between them. Thick espresso-brown outlines, warm storybook colors, transparent background, no text.
```

### prismkeep (house style)

Source: [single-prismkeep.png](single-prismkeep.png). Output: [prismkeep.png](../../public/arcade/icons/prismkeep.png). Painted on 02-01-2027 in the arcade's cozy cel-shaded dark-espresso-outline house style, flood-matted to a crisp transparent RGBA silhouette with 5% padding and verified with `tests/icon-style.mjs` (`outline=0.131`, `fill=0.480`, `aspect=1.310`) and side-by-side zoom inspection beside `pips` and `market`.

```text
Game: Prismkeep, Alphonse Mucha Art-Nouveau stained-glass and brass astrolabe time-slice ricochet roguelite. Prop: Dora (white chinchilla in emerald Art-Nouveau neckerchief holding a chunky faceted amber crystal sword) and Enzo (grey chinchilla in gold-brown vest holding an antique brass astrolabe ring) side by side on a small warm-cream marble mosaic step flanking a round colorful stained-glass rose-window medallion framed in dark brass. Thick espresso-brown outlines, transparent background, no text.
```

### tinkervale (house style)

Source: [single-tinkervale.png](single-tinkervale.png). Output: [tinkervale.png](../../public/arcade/icons/tinkervale.png). Painted on 02-01-2027 in the arcade's cozy cel-shaded dark-espresso-outline house style, flood-matted to a crisp transparent RGBA silhouette with 8% padding and verified with `tests/icon-style.mjs` (`outline=0.165`, `fill=0.451`, `aspect=1.269`) and side-by-side zoom inspection beside `pips` and `market`.

```text
Game: Tinkervale, handcrafted stop-motion miniature tabletop action-contraption defense. Prop: Dora (white chinchilla in olive-green tinker apron holding a chunky golden brass wrench) and Enzo (grey chinchilla with round brass goggles on his forehead holding a golden wind-up clockwork key) cheek-to-cheek behind a carved wooden workbench plinth studded with brass gears and a coiled brass spring-catapult pad. Thick espresso-brown outlines, warm storybook colors, transparent background, no text.
```
