# Packet U: page, HUD and sound (05-12-2026)

Files: `app/skyline/page.tsx`, `app/skyline/skyline.css`, `app/skyline/sound.ts`, `tests/e2e/skyline-chapters.mjs`.

## The gate

The chapter UI shows only when a chapter past the first is `ready`, which means it is in `LIVE`, or when a test turns it on. With `LIVE` empty, the start card, the C key (it still starts the story), chapter 1 and its results card are exactly as before. The one change everyone sees is the soft-edge line.

## What the page does now

- **Save.** The page reads `skyline-run-v2` with `parseSaveV2` and records every chapter, chapter 1 included, with `recordV2`.
  - Each write also writes `toV1(save)` to `skyline-run-v1`, so chapter 1 and older builds read the same as before.
  - `window.__skyline().save` stays v1-shaped (chapter 1's view). `story` is the v2 save.
- **Start card (chapters on).**
  - "Continue: Chapter c, Stage s" (Space) goes to the saved chapter and stage if that chapter is ready. After a win, the save points at the next chapter, so Continue starts that chapter's first stage. With nothing to continue, it reads "Play Chapter 1".
  - N starts the current chapter over.
  - "Chapters (C)" opens the list.
- **Chapter list.** Ten cards: 1 to 9, then "Chapter 10: coming soon" with "Order rescheduled. New ETA: soon lah!". Each card shows:
  - the number, name and district;
  - stars as `chapterStars` out of stages × 3 + 5;
  - one state: Open, Saved at Stage n, Cleared n× with the best time, "Locked: beat Chapter n-1 first", or Coming soon.

  Arrow keys or 1–9 pick a card, Enter or a click plays it, and Esc or C closes the list.
- **Starting a chapter.** Choosing a chapter starts a `ChapterGame`.
  - Stage 1 opens on a chapter card: the chapter, the district, Kaki's `open` order as a notification, the station, and "fly into the golden beacon". The same order also pops up as a HUD toast on the first tick.
  - A later stage (Continue) flies in with the usual "Fly into the golden beacon" pop, which is cleared once the stage card opens.
- **Stage card.**
  - "Chapter n · Stage i of N", then the name and the gold **New:** line (`idea`), the news, and the keys.
  - "Timed: m:ss", when the stage has a timer.
  - "Lent to you for the story: the shield, key K", when the stage lends a power.
  - The stage's `sky` is set here: `day` unless the stage names one.
- **HUD.**
  - The right box reads "Chapter n: name / Stage i of N: title". A timed stage adds "m:ss left", and the box turns red in the last 10 s.
  - `g.meters` show inside the goal box as bars. They read `v/max` when both are whole and max > 1, and a percentage otherwise. A warning meter goes red.
  - Kaki's toasts are a white delivery-app card with a CSS screen face. They stack on the right at 36 % height and last 5.2 s.
  - An `info` toast is an ordinary pop.
  - A lent power's tile carries a gold "Lent" badge and never says "train it". A `lend` event pops "Lent to you: the shield (K)".
- **Results (chapters 2+).**
  - "<District> is safe!", then Kaki's `done` line.
  - If the next chapter is ready: Kaki's `next` line and "On to Chapter n+1 (Space)", with "Fly it again (R)".
  - Otherwise: "Order rescheduled. New ETA: soon lah!", "Chapter n+1: coming soon. Kaki will be back.", and "Fly again (Space)".
  - With chapters on, chapter 1's results card adds `KAKI_ONE` the same way.
- **Soft edge.** `g.edgeWarn` shows as a red line at the top of the goal box, above the goal line, in every mode. The goal line itself is never replaced.
- **MRT (`ride` events, Free Flight).**
  - Landing on a station opens the "Ride the MRT" card in the middle of the screen: the station, its line and the visited stations.
  - ↑/↓ or 1–9 pick a station, Enter or a click rides there. Space or a move key takes off, which cancels the card.
  - With nothing else visited, the card says how to add a station.
  - The 3 s ride shows a carriage window drawn in CSS, ringed in the line's colour, with "Next station" and a progress bar.
  - On arriving: "Doors opening: X station" and the district banner.
- **Sounds** (WebAudio, in `sound.ts`):
  - Kaki's toast: a two-note ding. An `info` toast: a soft tick.
  - `lend`: a rising sparkle.
  - A meter turning red: a double beep, once per turn rather than every tick.
  - The MRT: a three-note door chime on `open`; door beeps and a 3 s whoosh on `go`; the chime and the doors on `arrive`.

## Test hooks (stable; the chapter packets can use them)

- `?mrt=1` gives Free Flight `mrt: true` (until packet I sets `MRT_ON`).
- `window.__skyline().playChapter(n, stage = 0)` starts chapter `n` from the registry at that stage, even when it is not in `LIVE`. The chapter must have stages. Stage 0 opens on the chapter card (`d.intro === 99`). Press Space to fly; the stage card is `d.intro === stage`.
- `window.__skyline().chapters([chapter, ...])` replaces chapters by `n` with a test's own `Chapter` objects (rules and all; set `ready: true`) and turns the chapter UI on.
- Read-only: `story` (the v2 save), `chapterOn`, `list`, `listSel` and `rideSel`.
- The selectors are `.sg-chcard[data-chapter=n]`, `.sg-new`, `.sg-chstage`, `.sg-timer`, `.sg-meter[data-meter=id]`, `.sg-kakis .sg-kaki`, `.sg-verbs span.lent[data-verb=v]`, `.sg-edge`, `.sg-mrt li button[data-station=id]` and `.sg-train`.

## The e2e (`tests/e2e/skyline-chapters.mjs`, 126 checks, muted)

The test first checks that, with nothing turned on, the start card is unchanged and C still starts the story. Then:

- **Edge.** The haze warning appears in chapter 1 and goes away inside the bay. It also appears in Free Flight.
- **MRT.** The card, ↑/↓, Enter, the ride and the arrival; a click ride; Space cancelling the card; the empty card.
- **Two fixture chapters**, injected with `chapters()`: chapter 2 with three stages over the river, chapter 3 with one stage over Chinatown. The test covers:
  - the list and its locked, coming-soon and Chapter 10 cards;
  - the opening card, Kaki's toasts and the "New:" line;
  - stars saved under key 200, and Continue at Chapter 2 Stage 2;
  - the timer, the red last 10 s, running out of time, and the retry;
  - the lent shield's tile, K raising it, and the shield staying worn after the stars come in;
  - a count meter turning red, and a fill meter;
  - the golden sky, the win, Kaki's "Rerouting", "On to Chapter 3", and chapter 3's "coming soon" end;
  - chapter 1 from the list, and `playChapter`.

Every card passes a 4.5:1 contrast check. The screenshots at 1280×720 were looked at.

## For other packets

- **S (scene).** `skyline-scene.ts` still treats a `ChapterGame` as chapter 1:
  - the beacon is drawn at `STAGES[g.stage].beacon` (line ~499), so in a chapter it shows at chapter 1's spot (the marker is right, from `goal()`). It should read `g.stageDef.beacon`;
  - the rings show at `g.stage === 0`, and the worker and hook at `g.stage === 3`;
  - the crane-mech shows at `g.stage === 4` when `g.boss` is set.
  
  Gate these on `!(g instanceof ChapterGame)`. Station canopies are not drawn yet with `?mrt=1`: the hero stands on an invisible pad.
- **P0 / I.** `ChapterGame.rewear` is private, and `wear()` (which `setSuit` calls on a Workshop change, or when a stage's stars come in) drops lent powers. The page works round this with its own `wearStory` (owned suit + `g.lent`). A public `rewear` would be cleaner.
- **I.** Turning on `LIVE` shows the chapter UI. Turning on `MRT_ON` makes the card live in Free Flight. Neither needs a change here. Kaki's face and the carriage window are CSS, not painted tiles: a Codex-painted carriage window could replace `.sg-window` later.
- **Free Flight engine.** During the ride a call's clock was seen still counting ("60 s left") in a screenshot. Check that `FreeFlight` holds calls during `ride`, as its comment says.
