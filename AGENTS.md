## Documenting games

Every game in the arcade menu (`GAMES` in `app/page.tsx`) must be documented in `README.md` in the same shape as the existing ones. Adding, renaming, reordering or removing a game means updating, in the same change:

- the game count in the README's first sentence;
- the row in the README **Games** table (`| NN | Title | \`/route\` | Genre |`);
- a `### NN · Title (\`/route\`)` section under **Game guides** with **Play:**, **Controls:**, **Tests:** and **Docs:** paragraphs, in arcade-menu order;
- the other hardcoded counts listed in the README's **Adding a game** checklist.

`npm test` runs `tests/readme.mjs`, which fails when the README and `GAMES` disagree. Describe controls and numbers from the game's code or its `docs/` file, not from memory.

## Icons for new games

Every new game added to the arcade menu must ship with an icon matching the collection:

- Deliver a **512×512 transparent RGBA PNG** at `public/arcade/icons/<route-slug>.png`. Use the original high-resolution artwork or redraw it; enlarging a 64×64 icon does not restore detail.
- Keep the source in `art/arcade-icons/` and register it in `scripts/arcade-icons.py`, so rebuilding preserves the icon. Prefer a square source of at least 1024×1024 for new standalone illustrations. `HIGH_RES_SINGLES` accepts already padded standalone sources; `SINGLES` trims and centres individual artwork, and the sheet maps support collections.
- Match the warm colours, dark outlines and cute chinchillas. Dora is ivory with ruby eyes and pink inner ears; Enzo is grey with dark eyes and pink inner ears. Use a transparent background, leave room around ears, tails and effects, and avoid text. Reference artwork and prompts: [`art/arcade-icons/high-resolution-icons.md`](art/arcade-icons/high-resolution-icons.md).
- Add the route slug to `ICONS` in `app/arcade-icons.ts`. Keep `ICON_SIZE = 512`, full colour, smooth alpha and Lanczos resizing in the generator. All `.arcade-icon` images use smooth browser scaling; the surrounding pixel-art chrome remains separate.
- Rebuild with `python3 scripts/arcade-icons.py --preview`, review the diff, and inspect the new icon at both 128×128 and 64×64 in the menu. Verify the output is 512×512 RGBA with real transparency. Run `node tests/readme.mjs` and, with the dev server running, `node tests/e2e/arcade-navigation.mjs` to check registration, loading, scaling and fallback behaviour. Report any check that could not run.

The cabinet/emoji fallback is for missing or failed assets, not the finished artwork for a newly released menu game. The complete game checklist is in [`README.md#adding-a-game`](README.md#adding-a-game).

### Icon style (game 123 onwards)

Icons for game 123 (Whisker Smash) and every later game must match the **house style of games 1 to 120**, so a new icon sits among the old ones unnoticed. Iron Whisker Express and Whiskerwatch (121 and 122) are busier and gold-heavy, and are **not** style references.

- **References (mandatory).** Pass [`public/arcade/icons/pips.png`](public/arcade/icons/pips.png) and [`public/arcade/icons/market.png`](public/arcade/icons/market.png) directly to the image generator as style references, plus the game's previous icon for its theme only.
- **Style.** Very round, soft, chunky chibi chinchillas shaped like plump fluffy blobs: big round heads, huge pale-pink inner ears, small dot eyes, rosy cheeks, thick tails. A thick soft dark-brown outline, gentle pastel colours, soft simple shading and low detail. Painted 2D with smooth edges; no pixel art, flat vector or 3D.
- **Composition.** A wide, compact, close-up vignette: the two chinchillas are the biggest thing in it, with one simple chunky prop. No gold trim or filigree, glows, sparkles, speed lines, dramatic action poses or anime proportions. Transparent padding; no text, interface or background scene.
- **Characters.** Dora is ivory-white with ruby eyes; Enzo is soft grey with dark eyes. Clothing is minimal: name the one item each wears, and say nothing else goes on their heads.
- **Delivery.** Keep the high-resolution source in `art/arcade-icons/` and generate the 512×512 transparent PNG with the existing pipeline (`scripts/arcade-icons.py`).
- **Review.** Compare every result beside icons from games 1 to 120 (for example Pips, Market, Dust Bath and Clocktower) at the menu's 128×128 size. Revise any icon that stands out before you continue.
- **Prompt.** Use the **Shared prompt (house style)** in [`art/arcade-icons/high-resolution-icons.md`](art/arcade-icons/high-resolution-icons.md) word for word, followed by the game's own paragraph; do not write a one-off style description.
- **Painter.** Codex's image tool matches the house style best. Another painter (for example the Antigravity CLI, the fallback when Codex is out of credit) tends to paint thinner outlines and flatter colour, so its icon must still pass the automatic check and the 128×128 review below, or be repainted with Codex later.
- **Trim and pad.** Trim every painting to its painted area and centre it with 6% transparent padding before it goes in `art/arcade-icons/`; never use a painting as delivered.
- **Automatic check.** `npm test` runs `tests/icon-style.mjs`, which measures every icon from game 123 on against games 1 to 120: the share of dark outline pixels, how much of the square it fills, and the vignette's width-to-height ratio. An icon that fails will stand out in the menu; repaint it rather than loosen the check.

The prompts used are in [`art/arcade-icons/high-resolution-icons.md`](art/arcade-icons/high-resolution-icons.md).

## Changelog

Every user-visible change (new games or features, gameplay or balance changes, fixes, deployment or tooling changes) gets an entry in `CHANGELOG.md` in the same commit. Add it under today's date heading (`## DD-MM-YYYY`, newest first; create the heading if missing; Markdown files in this repo write dates as dd-mm-yyyy) in the **Added**, **Changed**, **Fixed** or **Documentation** subsection. Write for players, naming the game in bold, and fold several commits for one feature into one entry. Internal refactors and test-only changes don't need an entry.

<!-- graft:start -->
## Graft — repo context graph

This repo is indexed in `graft/`: small linked markdown nodes that explain each
system and carry exact file:line spans, kept in sync with the code through git.

For ANY task here — understanding how something works, finding where code lives,
or scoping a change — get context from the graph before grepping or opening
source files. Re-ask freely (it's cheap) and reuse literal identifiers you
already have (symbol, error string, file name) as the query. New to this repo?
Run `graft map` first — a token-budgeted orientation (dir clusters, hubs,
hotspots), no LLM, no key.

- Run `graft ask "<your question>" --source` → ranked nodes with the relevant
  code spans inlined (each hit's ≤8-line crux by default; `--full` for whole
  definitions when the crux isn't enough). Match the tool to the task shape:
  for understanding or editing, the top node IS the answer — cite its
  `covers:` file:line spans and edit straight from `--source`. For
  exhaustive tasks ("every occurrence / every caller of this pattern"), ranked
  results are top-N, not complete — run `graft grep "<literal>"` instead
  (exhaustive over indexed files, grouped by enclosing symbol), falling back
  to raw `grep -rn` only for unindexed files.
- `graft skeleton <file>` → every definition's signature + span, ~10× cheaper
  than reading the file; use it to skim an API surface.
- `graft callers <symbol>` gives precomputed, exact edges — who calls this.
  Add `--direction out` for what it calls, or `--depth N` to walk
  transitively for the full blast radius. For structural questions, skip
  ranking and use this directly.
- Or browse: `graft/INDEX.md` lists every node; follow the links.
- Monorepos and folders of multiple repos rank fairly across sub-projects —
  hits carry `[scope/]` labels naming which one they're from. Narrow with
  `graft ask "<task>" --in <scope>/` once you know where you're working.

If a returned span is truncated ("+N more lines"), open the file at that exact
range before finalizing. Only open source files when a node genuinely lacks a
needed detail, and then at the exact file:line the node points to — never
re-read whole files.

After big code changes, refresh the graph with `graft build` (deterministic,
no API key, $0).
<!-- graft:end -->
