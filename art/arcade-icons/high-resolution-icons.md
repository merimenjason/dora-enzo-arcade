# Games 121 and 122: higher-resolution arcade icons

Generated with the built-in imagegen tool on 06-12-2026. Each request used the previous 64×64 icon as its edit target and `single-skyline.webp` as its style reference, with a transparent background.

Sources: [Iron Whisker Express](single-iron-whisker.png) and [Whiskerwatch](single-whiskerwatch.png).
The menu uses [Iron Whisker Express](../../public/arcade/icons/iron-whisker.png) and [Whiskerwatch](../../public/arcade/icons/whiskerwatch.png), reduced to 512×512 with Lanczos by `scripts/arcade-icons.py`. Keep their alpha edges and smooth browser scaling; the other icons keep their 64×64 pixel-art rendering.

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
