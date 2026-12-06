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

