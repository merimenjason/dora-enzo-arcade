# Takraw

Built 09-12-2026. Route `/takraw`, game 130. Action sepak takraw, three a side, at Toa Payoh CC under the floodlights, seen from behind our baseline like a tennis broadcast. Keyboard or gamepad, for desktop.

Ported from a plain-HTML prototype (one `game.js`, `data.js`, `style.css` and `img/`). The engine is that prototype's simulation moved line for line into a closure, with `Math.random` replaced by a seeded mulberry32. Every timing, number and piece of AI is unchanged. Two later additions (09-12-2026: the extra poses and the stats sheet) only pick pictures and count events, never draw from the random stream; the point logs for three seeds a club still match the port's byte for byte. A differential run is described under **Tests**: one shared random stream drove the prototype in Chromium and the port in Node, and both gave identical point logs for all seven clubs.

## Rules

- Each side has three players and up to three touches: receive, set, then spike or kick over. We control one of Dora (spiker, at the net), Enzo (setter) and the chosen teammate (back), and control passes to whoever the ball is coming to.
- **No timing.** Takraw is a reaction game: when a ball is coming to us, a white ring marks where it lands. A player standing in the ring when it arrives plays it by themselves (`arrive` in the engine). Changed on 09-12-2026; before that, a gold ring shrank onto the white one and every kick was a timed Space press.
  - Reach (the white ring) is 0.66 m, 0.72 m with assist, plus 0.1 m and 0.15 m a knee-guard level on digs.
  - The middle of the ring is the perfect spot (`PERF_R`, 0.2 m; 0.24 m with assist, 0.04 m more a tape level, bigger on digs with knee guards or Mochi). It fills gold while the player stands in it, and a touch there is perfect.
  - Outside the ring is a miss, named "Just outside the ring" (within 0.9 m of it) or "Too far from the ring".
  - In the last 0.35 s (`PLANT`), a player already in the ring plants their feet: the arrows aim and no longer move them.
  - Under the set (a spike ring), once the spiker is in the ring the arrows never take them further from its middle: they can still step in toward the gold, but an arrow held to aim or for the soft drop leaves them where they stand (changed 12-12-2026; before, holding ↓ before Space ran Dora backward out of her ring). This changed the casual bot's point logs and helps it a little against the Geckos: 9 wins in 12 seeds against season one's (7 before) and 22 in 40 against season two's (19 before); the other clubs are unchanged within noise.
  - The ring is drawn in true perspective, its outer edge exactly at the reach and its stroke inside it, so what looks in is in (before 12-12-2026 the drawn ellipse was about a quarter deeper than the zone). The gold middle is pale gold until the player stands in it, then bright gold.
  - Who plays the ball follows its path: the nearest of our three takes their serve and their spike or soft drop (the dig), Dora blocks, and after the first touch Enzo sets and Dora spikes, unless one of them took that first touch, when the other sets and the one who touched it spikes (so after Enzo's dig, Dora sets and Enzo spikes). Our serve is always the teammate's.
  - The **YOU** tag names the controlled player and their job (`YOU · Enzo · dig`: serve, receive, dig, set, spike or block, from `marks().job`) and sits under their feet with a red ring round them, never over the head where the ball comes down. When control passes it moves with the ring at once, with a short pop (changed 13-12-2026: it used to glide for a quarter of a second, so the new name could show beside the old player). If another of our players stands over that spot, as Tupai does behind Dora at the net, it moves beside her feet and points at them. Between touches it stays, dimmed and without the job, on the last one. The help line says it: *You play whoever the ball is coming to: the YOU tag names them and their job*.
- **Space** is for three things only:
  - **The spike call.** While Enzo's set is in the air, press Space at any time; the arrow held then, or tapped within 0.35 s either side of the press (`AIM_LATCH`), aims (← or → for a corner, ↓ for a soft drop, ↑ deep). Every screen words it the same way (`HINT` in `lib/takraw-data.ts`): "hold ← or → as you press Space to spike", "hold ↓ as you press Space to spike", and for the set "tap ↑ as the ball reaches your setter for a high set, ↓ for a quick set"; the help line, the drills, Uncle Lim, the coach's challenges and the daily goals all use those. Once Dora is in the ring after the call, her feet stay put. Without a call she plays a safe kick over, a free ball for the rivals.
  - **The block**, below.
  - **The toss.** On our serve, Space tosses and the serve plays itself, aimed like the spike: by the arrow held or tapped with the press, else the one held as it lands. The call "Your serve: press Space to toss · hold ← or → to aim" stays up until the toss. If nobody presses for 4 s, Enzo tosses anyway and the serve is a soft lob (a free ball), called "Too slow: a soft lob. Press Space sooner next serve". A serve is perfect 55% of the time with Tupai and 35% with anyone else.
- On our set (the second touch), tap ↑ as the ball reaches your setter for a **high set**, ↓ for a **quick set**: the arrow counts if it is pressed once the setter's feet are planted, held or already let go (the first six sets of a match prompt it on screen as "Dora sets: tap ↑ high · ↓ quick", naming the setter, until the touch); nothing pressed, or an arrow held from running in, is the normal set. `SETS` holds the numbers: the time to Dora's spike (1.05 s normal, 1.45 s high, 0.75 s quick), the ball's peak, and multipliers on the blockers' read (high 1.25, quick 0.45), their stuff (quick 0.8) and their dig odds against the spike (high 0.8). The first set of each match puts the choice in the ticker. Only an arrow pressed after the feet plant counts, so a casual bot that just plays (holding arrows only to run) picks the normal set every time. (With the timed kick it picked a non-normal set 5 times in about 1,690 sets.) Bots that always set high or always quick both still beat the first six clubs: quick set did best against the Macaques and Pangolins (21–6.9 and 21–4.9, against 21–9.3 and 21–9.0 with the normal set) and worst against the Otters and Mousedeer; high set did best against the Pangolins (21–7.0) and was worse elsewhere for a bot that never needs the extra time.
- **Gamepad**: any standard-mapping pad. `padCodes` in the engine turns it into keys: the left stick (past half-way) or the D-pad are the arrows, A is Space, B is Back and Start is Esc. The page polls it every frame and sends each change through the keyboard's own handlers, so aiming, the spike call, soft drops and set choice work the same way. On a menu, dialogue, result or pause screen, the stick moves the focus between buttons, A presses the focused one and B presses Back, Skip or Menu. Quick match opens on the first club, with the court choice one step up.
- When the rivals set up a spike, a red lane lights up. Move Dora into it and press Space once the lane by the net turns gold to block (the first three lanes of a match, and every drill lane, say so in the call while the lane is up, "Spike coming: into the red lane, Space on the gold"; the net end of the lane is drawn again over the players, see-through, with SPACE on it while a block counts, and a red arrow on the floor points from Dora to a lane she is outside): it turns gold 0.5 s before the kick (`BLOCK_EARLY`), and a press from then until 0.15 s after it (0.19 s with assist) counts, so it is a reaction, not a timed press. Dora must be within 0.4 m of the lane (wider with Kopi or Ah Boon); the press lunges her up to 0.25 m toward it. Some clubs fake the lane or switch it late, and a fake is called out ("A fake! Wait for the lane to move").
- Each perfect kick fills the Sepak meter. A full meter (5) turns Dora's next spike into the Gunting scissor kick, which is far harder to return.
- A match goes to 21. The team that scores serves, you must win by two, and the cap is 25. We serve first: Enzo tosses when you press Space and the back player serves.
- Coins:
  - 2 for each of our points;
  - a win adds 10 in a quick match, 25 in the story's first season or 35 in season two;
  - a loss adds 5.

## Modes

- **Night league** (story): seven clubs, one a week. Each week opens when the one before is beaten. There is dialogue before the match (the twist is on its last line) and after a win or loss, and beating the Bangkok Tokay Geckos the first time plays the finale.
  - Monitors: a wall at the net.
  - Otters: two hitters.
  - Macaques: fake lanes.
  - Hornbills: steep serves and headers.
  - Mousedeer: late lane switches.
  - Pangolins: dig everything.
  - Geckos: the final.

  **Season two** opens once the Geckos are beaten, and the league screen then shows it first. The same seven clubs come back one a week, sharper, each mixing tricks season one already taught; no new rules. `SEASON2` in `lib/takraw-data.ts` builds them from `CLUBS` with an id ending in `2`, so wins and bests are kept apart, and `chapterOpen` walks one ladder over both seasons (`ALL_CLUBS`). Old saves load unchanged.
  - Monitors: the wall, and now they dig the corners too.
  - Otters: two hitters and fake lanes.
  - Macaques: more fakes, and the lane can switch again.
  - Hornbills: steep serves, and either bird can head it.
  - Mousedeer: faster, with more soft drops.
  - Pangolins: dig everything and wall the middle.
  - Geckos: the rematch, with stickier blocks, more fakes and fewer errors.

  Two season-two weeks are played away, and each away court changes one thing for both sides (`VENUES` and `VENUE_OF` in `lib/takraw-data.ts`). The week's intro, the scorebug (`Away · …`) and the first ticker line name the court.
  - Week 3, the Macaques, at the **Blk 92 void deck, in the rain**: every flight is 10% shorter (`flight: .9`), ours and theirs, so the ball drops faster. A wet shine lies on the court and rain falls over the scene, drawn from the clock (no dice).
  - Week 5, the Mousedeer, in the **Bartley Secondary school hall, with a low roof**: no arc bulges more than `ROOF` (2.2 m) above the straight line between its ends, so ↑ plays a normal set with the call "Low roof: no high sets", and their lobs and steep serves come in flatter (a steep serve shows its ring at once, instead of 0.8 s before it lands).

  The Hornbills (steep serves and a high-set challenge) and the Geckos rematch stay at home, and both away challenges remain reachable: over 12 seeds the casual bot met the void deck's 26 perfect touches in 3 wins and the hall's 3 Gunting kicks in 1 (the good bot, 11 and 5). Quick match has a court choice (home, void deck or hall) above the club list; Rematch keeps the court. The court picked has a thick gold frame, a gold fill and a tick in its corner; the one under the pointer only gets a lighter border (13-12-2026: the two looked alike). The court paintings (Codex) are overlays: they are transparent over the court and the floor beside it, so the lines `proj` was measured from are still court.jpg's own pixels (overlay alpha over the court is at most 9 of 255).
- **Training with Cikgu Salleh**: seven drills of two or three passes each (receive, run to it, spike, aim, set and soft drop, block, serve). Finishing all seven by playing them pays 15 coins once. Skipping gives nothing. A new save's menu starts on Training.
  - Even drill 1's ring lands a step (0.9 to 1.1 m) to Enzo's side, so standing still never passes it.
  - Drill 5, **set and soft drop** (added 12-12-2026): Tupai passes to Enzo, the coach asks for a high set, then a quick one, and the player taps it as the ball reaches Enzo; then, as Dora under the set, holds ↓ as they press Space. A wrong set or a full spike says what to press.
  - The aim and serve drills keep the same corner until it is hit, and the serve drill waits for Space (it never serves itself and counts a miss). The YOU tag is on the drill's player from the drill's first frame.
  - Esc pauses a drill (it used to do nothing after a match had ended, because the match's end flag was left set). The end-of-training card explains the Sepak meter.
- **Quick match**: any club, at any time. Once the cup opens it also lists the three cup clubs and the stadium court. A quick match is always one game to 21, at the stadium too.
- **Daily rally**: one fixed match a day, the same for everyone, first to 11; one paid go and a streak. See **Daily rally** below.
- **Toa Payoh Open**: an endless league against clubs already beaten, once the national cup is won. See **The Toa Payoh Open** below.
- **Doubles**: Dora and Enzo against two, one match or a four-round cup, once the national cup is won. See **Doubles** below.

## Daily rally

Added 11-12-2026. The second button on the Takraw menu (**Daily rally**), under the night league. The engine already replays a match exactly from a seed, so the Singapore date picks one match a day and seeds its dice: everyone gets the same club, court, goal and opening serves. The rest follows the player's own play, since every touch, call and block draws the next dice. Day picking, dates and the streak are in `lib/takraw-daily.ts` (pure, no DOM, no clock of its own); the card and the result are in `app/takraw/daily.tsx` and `daily.css`.

- **The day** is the date in Singapore time (UTC+8 all year): it rolls over at SG midnight, 16:00 UTC, wherever the player is. `sgDate` is `new Date(ms + 8 h).toISOString()`'s date, so the machine's own time zone never matters (the suite runs under two).
- **Today's match** comes from the date alone, not from the save, so it is the same for everyone and can't change during the day (picking from the clubs a player has opened would make it a different match for each player):
  - **Club**: Monday to Saturday play the six clubs from the Monitors to the Pangolins, each once a week in a fresh order per week (`bag`, a Fisher–Yates shuffle seeded from the week). Sunday is the **Sunday final**: the Geckos, the hardest club, one day in seven. All seven are season-one clubs, open from a fresh save: a game to 11 is short enough that a new player still wins most dailies, and the card shows the club's twist. A first draft drew each pick from one hash of the date; over a year that left the Mousedeer on 39 days and the Monitors on 71, and one December had no home court in 30 days. The bags give every club 51 to 53 days a year.
  - **Court**: home, the void deck in the rain or the school hall with a low roof, each once in every block of three days (`VENUES` as in season two and Quick match: the void deck's faster ball, the hall's flatter balls and no high sets).
  - **Goal**: one of nine coach's-challenge kinds, each once in every block of nine days, scaled for a game to 11 (`DAILY_GOALS`): 2 soft drops, a stuff block, win by 7, 3 aces, a Gunting, a 14-touch rally (both sides' touches count), 12 perfect touches, 3 quick sets, 3 high sets. In the hall the high-set goal (impossible there) gives way to the next in the bag. The numbers were set so the casual bot meets each goal it can play in about a third to two thirds of its wins; it never plays soft drops or set choices, so those three are for the player.
  - **Seed**: a hash of the date (FNV-1a with murmur3's finaliser) seeds the match's mulberry32. Starting a daily reseeds the engine's dice and restarts its clock at 0 (`startMatch(…, daily)`), so a daily plays the same after any other match on the page as on a fresh engine.
  - The lists are frozen (`DAILY_CLUBS`, `DAILY_VENUES`, `DAILY_GOALS`), not `ALL_CLUBS` or `VENUES`, so later content never moves a day that is already set; the suite pins four days.
  - **Teammate**: not picked. The player's own teammate and kit play, since teammates are trained and swapped in the side panel, and forcing one would undo that. The dice are the same for everyone; the team is your own.
- **A game to 11**, win by two, capped at 13 (`DAILY_TARGET`, `DAILY_CAP`). Uncle Lim calls "Ten all" at 10–10 and match point from 10. Only the daily changes the target: every other mode still plays to 21 and 25, and its bot point logs are byte-identical (checked over 441 casual, good and idle matches, both seasons, every court and the sunback mix, before and after).
- **One paid go a day.** The day's first go pays 2 coins a point (as always), +8 for a win or +3 for a loss (`DAILY_WIN`, `DAILY_LOSS`), and +5 for the goal (`DAILY_GOAL`). The goal pays win or lose (a win-by goal needs the win), so a hard day still pays for trying something. After the paid go, the day's match can be played again as often as you like for **practice**: no coins at all, not even for points, and the day's result and streak don't change. Practice still counts towards **the day's best** (`top`, shown on the card).
- **What burns the go**: it counts from the first serve. Leaving from the pause menu, or closing or reloading the page mid-match, books it as **left**, a loss (the points already scored keep their coins). The card says so before you start, and the pause screen says so again on the button (*Leave (counts as a loss)*). The go is marked `started` in the save as it begins; `parseSave` books a `started` day with no result as left, so closing the page can't dodge a loss. Leaving practice costs nothing. Without this, a player could quit every losing go and replay the same dice until a win.
- **Midnight**: a match in progress at midnight belongs to the day it started (the page passes the day in at the start, and the engine books that date). The next day's go is then open as soon as it ends. The card, the menu line and the result re-read the time every second, so midnight rolls over with no reload, and the result offers *Play the new daily* once the day has turned.
- **Streak**: consecutive days with a daily win. A win extends it if the last win was the day before, else starts it at 1; a loss, a left go or a missed day ends it. Practice never counts. Stored as a number with the date of its last win (`streak`, `last`), so it outlasts the 60 days of results kept (`KEEP_DAYS`); a streak is still alive today if the last win was today or yesterday. The best streak is kept too.
- **The 7-day row**: the last seven days, ending today: won (green, ✓), lost (red, ✗; a left go shows as lost), missed (–), today not played yet (a dashed ?), and, before a player's first daily, nothing (·), so a new player isn't shown six missed days.
- **The result can't be skipped by accident**: its buttons wake 1.2 s after it appears, so a Space still pressed from the match doesn't start a practice go over the result of the day's one paid go. Leaving a daily (paid or practice) goes back to the daily card, not the menu, so the card shows what it cost.
- **Wording**: the paid go is called *today's go* and *one go for coins* (a blind first-timer read "one paid go" as a go that costs something), the record is *Best streak*, and the practice result labels the share line *Your go today* so it isn't read as the practice score.
- **Share line**: after the paid go, the card and the result show a line like `Takraw daily 14-12-2026 · Macaques · won 11–1 · goal ✓ · streak 1` with a Copy button. If the clipboard is refused, Copy selects the line and says to press Ctrl+C.

Coins, tuned against the economy above so a daily helps but doesn't pay faster than the league: over 56 days from 14-12-2026 the casual bot earned 30.9 coins a paid go, 13.4 a minute of play, against 15.0 a minute for the same bot in season one's weeks 1 to 6 (2 a point and 25 a win). `tests/takraw-bot.mjs --daily` enforces it. A daily is a small daily top-up, about half a league win.

Screens: the menu entry shows today's club, court and goal, or the result and the time to the next one. The card shows the day, the captain's portrait (`cap-*.jpg`), the club and its twist, the court and what it changes, the goal, what the go pays and what burns it (or the day's result once played), the streak and best, the 7-day row, the share line once played, and the countdown to SG midnight beside the buttons, which stay in view at the foot of the card. The scorebug's top line reads *Daily rally · 14-12-2026* (*Daily practice · 14-12-2026* on a practice go), and a Goal row counts progress like the coach's challenge row. Uncle Lim names the day's goal in the ticker after the twist, and cheers when it is met. The result shows the score, the goal (done, or how far), the coins and what they were for, the streak and row, the share line, the countdown, and *Practise again* (or *Play the new daily* after midnight) and Menu. No new art: the card reuses the captains' portraits and the court paintings.

Bot numbers, `node tests/takraw-bot.mjs --daily`, 56 days from 14-12-2026, fresh save unless noted (minutes are play only; with replays on, about three quarters of points add a replay of up to 6 s, so a daily takes about 3 to 3.5 minutes):

| Profile | Won | Score | Minutes | Goal met | Coins a go | Coins a minute |
|---|---|---|---|---|---|---|
| Casual | 51/56 | 10.7–4.7 | 2.31 | 22/56 | 30.9 | 13.4 |
| Good | 56/56 | 11.0–1.9 | 1.98 | 27/56 | 32.4 | 16.4 |
| Casual, mid kit | 56/56 | 11.0–2.5 | 1.95 | 25/56 | 32.2 | 16.5 |
| Idle | 0/56 | 1.1–11.0 | 1.65 | 5/56 | 5.7 | 3.5 |

The casual bot lost 3 of 8 Sunday finals and one each against the Macaques and the Hornbills, and won every other day. An idle player can still meet a 14-touch rally or 12 perfect touches now and then, since touches play themselves and both sides' touches count in a rally.

## Season three: the national cup

Added 11-12-2026. Win season two and Toa Payoh CC is picked for the national inter-constituency cup at the **Singapore Indoor Stadium**, live on TV. It opens once the season-two Geckos are beaten (`cupOpen()`, `P.beaten.gecko2`). That first win plays the invitation (`CUP_INVITE`): Cikgu Salleh reads the letter, and Tukae, the old Geckos captain, asks to join. The league screen then shows the cup first, above seasons two and one, and the menu points at the next round. The page header names the cup's format in a cup match and its intro (*best of three sets, each to 11*), and both formats on the league screen; the intro shows the stadium behind the dialogue. No save fields were added: the cup clubs join `ALL_CLUBS`, so their wins, stars and bests load and save like any week's, and older saves load unchanged.

**Three rounds, knockout**: the quarter-final, the semi-final and the final, each against a new club (`CUP` in `lib/takraw-data.ts`). A lost round is played again, as a lost week is; nobody is knocked out. Each club mixes tricks the league already taught, with no new club rules (`tests/takraw.mjs` checks that every key of their `p` is one season one used). Each has intro, win and lose lines, a twist and a coach's challenge:

- **Quarter-final, Pasir Ris Wild Boars** (captain Taring): a wall down the middle like the Monitors, and two hitters like the Otters, hard and straight, but no fakes. Challenge: stuff 6 of their spikes.
- **Semi-final, MacRitchie Colugos** (captain Kubung): steep serves like the Hornbills, a lane that drifts late like the Mousedeer's (`retarget`), and soft drops (0.4). They dig almost everything (0.985). Challenge: win in straight sets.
- **Final, Changi Herons** (captain Bangau): two hitters, fakes (0.38), the fastest spikes in the game (0.372 s), almost no errors (0.01) and long legs that dig nearly everything (0.99). Challenge: a rally of 20 touches.

The places and animals are real, and none repeats a league club's: wild boars roam around Pasir Ris and Pulau Ubin, colugos glide in the MacRitchie forest, and grey herons fish along the Changi coast. All three play at the stadium (`VENUE_OF`). A cup club heads every third touch, and a cup club's steep serve is kicked every other point, so every pose of theirs shows; neither draws from the dice.

**Best of three sets, the one new thing.** A cup match is best of three sets (`BO3` in the engine). Each set is first to **11**, win by two, and 13 wins it outright. This is the same rule as the game to 21, which caps at 25.

The pitch said sets to 15, capped at 17. On the bots, a best of three to 15 took 1.9 to 2 times as long as a game to 21 against the same club, far over the 1.3 target. To 11 it takes 1.1 to 1.3 times as long (table below), so sets are to 11.

- **Serving**: the scorer serves as always. The first serve of each set alternates: us, them, us.
- **The break**: between sets the engine holds a 3.2 s break (`G.brk`, timed on the engine clock, so the bots replay it exactly). The court shows a banner with *Set 1 to Toa Payoh*, the set's score, the sets so far and who serves next. The crowd stands for a set we won. No serve or point happens during the break.
- **Counting**: the stats sheet, the challenges and the bests count over the whole match. The bests' winning margin is total points over every set.
- **Telling the player**: Cikgu Salleh explains sets on the last line of the quarter-final intro. At the first set point of each cup match, Uncle Lim reminds once what a set is. After that he calls *Set point!*, *Match point!* (when the side that could win the point already has a set) and *Ten all! Must win by two, up to 13* (`SET_CALL`).
- **Determinism**: the flag `G.bo3` is set only for story matches against the cup clubs, and nothing behind it draws from the dice. So the bot logs of seasons one and two and of quick matches are byte-identical, checked against the 448 recorded matches of the golden run before and after.

**The stadium** (`VENUES.stadium`) is a painted overlay (Codex) over court.jpg, like the void deck and the hall. It uses the void deck overlay's own alpha mask, so it is transparent over the court and `proj` still measures court.jpg's lines. The painting has a packed stand of animal fans, a ribbon of LED boards, TV cameras on both sides and empty courtside seats.

- **Play**: the venue changes nothing (`flight: 1`, no low roof).
- **The neighbours**: the portable stand is not drawn here. The six neighbours sit courtside instead, three by each camera, on the floor beside the far end and clear of the rivals' court (`SPOTS_STADIUM` in the scene). They keep their usual moods.
- **The TV feel**: at the stadium the scorebug becomes a broadcast bug: a red-to-gold title bar, a navy body, gold boxes for sets won beside each score, short names (Toa Payoh, Wild Boars) so they never cut, and a *Set 1 of 3 · to 11* row that labels the *Sets* and *Pts* columns. A red *Live* bug sits top right, and each replay opens with a red, gold and navy wipe.

**Tukae joins** as a sixth teammate once the cup opens (`MATES`, `MATE_OPENS`). Before then he is locked in `setMate`, `trainMate`, `parseSave` and the Teammate tab, which shows him greyed out with *Joins Toa Payoh for the national cup: win season two*. Like the other teammates he is painted from behind, in the Toa Payoh home kit, with all 15 poses and a shop portrait. His perk is **the captain's calm**: in the rally after the rivals score, every perfect spot is 20% bigger, plus 8% a training level (no dice; `G.lostLast`). He trains like the others (30/60/90).

**Coins**:

- A cup win pays 50 (`WIN_BONUS`; season one pays 25, season two 35).
- A cup challenge pays 25 the first time (`CH_BONUS`; 15 and 20 before).
- Every point still pays 2.

Winning the final the first time plays the cup finale (`finale-cup.jpg`: the team lifts the cup as the stadium stands). Then the game goes on: replay any round, or play the cup clubs in Quick match.

## Season four: the ASEAN club invitational

Added 12-12-2026. In season two the Geckos' captain promised: *Next season, we come to Toa Payoh with the whole of Bangkok.* Season four keeps that promise. Win the cup final (the Herons) and an invitation arrives (`ASEAN_INVITE`): the ASEAN club invitational, four clubs from four cities. Toa Payoh CC hosts the first two weeks, then travels. It opens once the Herons are beaten (`aseanOpen()`, `P.beaten.heron`). The league screen then lists season four first, and the menu points at the next week.

**Four weeks, ending in a final** (`ASEAN` in `lib/takraw-data.ts`). Every rival is an animal native to its city or region, with a painted captain, a twist and a coach's challenge. Like the cup, the clubs mix tricks the league already taught, with no new club rules. A lost week is played again. The games are back to one game to 21: the sets were the cup's one new thing, and this season has its own.

| Week | Club | Captain | Court | How they play | Coach's challenge |
|---|---|---|---|---|---|
| 1 | **Bohol Tarsiers** (Philippine tarsier) | Mamag | home | huge eyes, tiny bodies: a short block (it never reads a perfect spike) and soft drops | 5 kuda serves |
| 2 | **Kuala Lumpur Tigers** (Malayan tiger) | Pak Belang | home | two hitters, hard and fast | 4 stuff blocks |
| 3 | **Kuching Orangutans** (Bornean orangutan) | Tuai | away, a kampung hall in Kuching: low roof | long arms: they read and stuff almost every spike; quick sets beat them | 4 quick sets |
| Final | **Bangkok Siamese** (Siamese cat) | Wichien | away, Nimibutr Stadium, Bangkok | everything at once: two hitters, fakes, a lane that drifts, steep serves | win by 5 |

The Kuching hall reuses the school hall's rule (low roof: no high sets, flatter lobs). The Bangkok arena plays like home, with the packed crowd painted in and the six neighbours courtside, as at the Singapore Indoor Stadium.

**The kuda serve, the one new thing.** The kuda (horse) serve is sepak takraw's power serve: the server swings the leg up and over and strikes the ball high, fast and flat. Our serve already starts with Space (Enzo tosses, the teammate at the back serves by himself). From season four, **press Space a second time while the serve ring is gold**: the ring turns gold 0.7 s before the teammate kicks and stays gold until the kick. Then the serve is a kuda: always perfect, faster (0.74 s instead of 0.85) and flatter, so the rivals receive it less well (their odds ×0.85 on top of a perfect serve's). It has its own pose for every teammate (painted from behind, the leg kicked up over the head), the spike's sound and trail, a little shake, its own replay (*Kuda ace*), the crowd on its feet for a kuda ace, and rows on the stats sheet. A kuda ace gets Uncle Lim's three kuda lines (`CALL.kuda`), each with its clip.

- **Pressed too early** (before the gold): *Too early for the kuda: a normal serve*. That serve stays a normal one, so mashing Space does nothing.
- **Not pressed**: a normal serve, exactly as before.
- **The soft lob** (no toss for 4.5 s) cannot be a kuda.
- One key, one timing, no momentum; the window is wide on purpose. Nothing about it draws from the dice, so seasons one to three, quick matches and the daily replay byte for byte.

It is introduced on its own: after the invitation, Cikgu Salleh's coach card explains the kuda and offers **the kuda drill** (three kuda serves, from the league screen or that card; it stands alone, after the seven drills, with no Skip). In any match, once the kuda is open, the ticker says it again at our first serve until the player has served one kuda in a match (`kuda` in the save). The help bar shows *Space again on the gold ring: the kuda serve* only once it is open. It is open in every match mode once the Herons are beaten, as the sunback is once the Geckos are.

**Coins**: a season-four win pays 60 (`WIN_BONUS[4]`), a challenge 30 the first time (`CH_BONUS[4]`). The kuda drill pays nothing; Training stays seven drills.

**Saves**: still `takraw-save-1`. Two optional fields, `kuda` (served one in a match) and `kudaDrill` (finished the drill), default to false, so older saves load unchanged; the new clubs join `ALL_CLUBS`, so their wins, stars and bests save like any week's.

**Story**: each week has intro, win and lose lines. The final win plays the season-four finale (`finale-asean.jpg`: the team lifts the invitational trophy in Bangkok, the Siamese captain shakes Cikgu Salleh's hand).

## Season five: the island tour

Added 13-12-2026. Win the invitational final (the Siamese) and a letter arrives (`ISLAND_INVITE`): a charity tour of Singapore's outer islands, island to island by bumboat. Wichien, the Siamese captain who told Toa Payoh to *come back next year*, comes back that week and joins the team. The tour opens once the Siamese are beaten (`islandsOpen()`, `P.beaten.siamese`). The league screen then lists season five first, and the menu points at the next week.

**Four weeks, ending in a final** (`ISLANDS` in `lib/takraw-data.ts`). Every rival is an animal found on its island, with a painted captain, a twist and a coach's challenge. The clubs mix tricks the league already taught, with no new club rules. Every week is away, one game to 21, and a lost week is played again.

| Week | Club | Captain | Court | How they play | Coach's challenge |
|---|---|---|---|---|---|
| 1 | **Pulau Ubin Junglefowl** (red junglefowl) | Jago | the kampong court, Pulau Ubin | two hitters, fast spikes into the gaps | 3 dive saves |
| 2 | **Kusu Island Hawksbill Turtles** (hawksbill turtle) | Sisik | the temple courtyard, Kusu Island | read your spikes, dig almost anything, drop it short over the block, some fakes | 7 Gunting kicks (their long rallies fill the meter) |
| 3 | **Pulau Tekong Leopard Cats** (leopard cat) | Batu | the camp sports hall, Pulau Tekong: low roof | fakes, a lane that drifts late, soft drops | 4 stuff blocks |
| Final | **Sentosa Peacocks** (Indian peafowl) | Merak | the beach court, Siloso Beach, Sentosa | everything at once: two hitters, fakes, a drifting lane, steep serves, headers | win by 4 |

The Tekong hall reuses the school hall's rule (low roof: no high sets, flatter lobs). Ubin, Kusu and Sentosa play like home. Each court has its painted overlay (`venue-<id>.webp`) and two lines of Uncle Lim's colour, and each club two lines of club talk, all recorded.

**The dive save, the one new thing.** Some spikes land where nobody can run in time. When a rival spike's landing spot is further from our receiver than they can run before it lands (allowing a 0.2 s reaction, `DIVE.react`, and no dice), a **dashed white ring** shows there, round the usual one. **Press Space while it is lit blue**: it lights 0.14 s before the ball lands (`DIVE.pre`) and stays lit until 0.2 s after (`DIVE.post`), so a player who presses as the ball falls still gets there. The receiver dives (a long, low glide to the ring, with its own pose), and the ball comes up weak: 55% of the time (`DIVE.up`) to Dora or Enzo as a receive, so the rally goes on as normal, and otherwise over the net as a free ball the rivals always dig. A dive is never a winner; it only keeps the point alive.

- **Pressed before it lights, in a match**: ignored, so a late press for the block never costs the dive; Space on the light still dives.
- **Pressed before it lights, in the drill** (which has no block): *Too early to dive*, the ring turns grey and that spike can no longer be dived, and the try ends *Too early: wait for the ring to light up blue*. A press after the light ends it *Too late: press Space as soon as the ring lights up blue*, and no press *Out of reach*, so each miss says which it was.
- **Not pressed**: the spike lands, exactly as before.
- The **diving pads** widen the window: each level lights the ring 0.05 s sooner (`DIVE.pad`).

It has a dive pose for Dora, Enzo (in every kit look) and every teammate, a SPACE label just beyond the lit ring, its own replay (*Dive save* or *Dive save, then the point*), Uncle Lim's three dive calls for a point won after a dive (`CALL.dive`; each says *the point*, since 13-12-2026's *Full stretch! And the point!* replaced *Full stretch, and Toa Payoh win it!*, which sounded like the match: its clip is spliced from two recorded ones, *Full stretch!* from `r-dive-1` and *And the point!* from `dive-0`) and three mid-rally lines (`RALLY_CALL.dive`), each with its clip, and a row on the stats sheet. It is open in every match mode once the Siamese are beaten. Dice are drawn only after a dive, so with no dive pressed (and in every earlier season, before it opens) a match plays byte for byte as before.

It is introduced on its own: after the invitation, Cikgu Salleh's coach card explains the dive and offers **the dive drill** (three saves of spikes to a back corner, from the league screen or that card; it stands alone, after the kuda drill, with no Skip). In any match, the ticker explains it at the first dive ring until the player has made one dive save in a match (`dive` in the save). The help bar shows *Space as the ring lights up blue: the dive save* only once it is open.

**Wichien joins** as the seventh teammate (`MATES`, `MATE_OPENS.wichien`), painted from behind in the home kit with every pose, the kuda and the dive, and his own shop painting. His perk, *the Thai eye*: he reads their blockers for Dora, so while he is on court their block guess on our spikes is ×0.8, and each training level takes 0.04 more off (×0.68 at level 3, ×0.6 at level 5). When it counts, Uncle Lim's ticker says so for about three seconds as the spike passes the block (unless a challenge or timeout line is up): *Wichien read their block! The blocker went the wrong way for Dora.* That is when the one draw for the guess falls between his read and theirs without him, so a blocker who would have read the spike did not; it draws nothing more, so replays are unchanged. He speaks in the invitation and the island weeks, with the Siamese captain's portrait.

**The diving pads** (`pads` in `UPGRADES`; 60/100/150 coins) open with the tour: each level lights the dive ring 0.05 s sooner. Before the invitational is won the shop shows them greyed, with *Opens when you win the ASEAN invitational*.

**Coins**: a season-five win pays 70 (`WIN_BONUS[5]`), a challenge 35 the first time (`CH_BONUS[5]`). The dive drill pays nothing; Training stays seven drills.

**Saves**: still `takraw-save-1`. Three optional fields: `dive` (made one in a match) and `diveDrill` (finished the drill) default to false, `pads` to 0, so older saves load unchanged. Reset clears them. The new clubs join `ALL_CLUBS`, so their wins, stars and bests save like any week's.

**Story**: each week has intro, win and lose lines, with Tukae and Wichien on the bench. The final win plays the season-five finale (`finale-islands.jpg`: the team, Tukae and Wichien lift the trophy on the floodlit beach court at Sentosa).

**Tuning** (`tests/takraw-bot.mjs --season5 --kit=mid`: the mid kit, a human's reaction delay, the kuda and the dive on). Week by week the clubs get harder, and the final should take a casual player a few tries:

| Week | Casual, diving | Casual, never diving | Good | Idle | Casual dive saves a match |
|---|---|---|---|---|---|
| Junglefowl (Ubin) | 8/8, 21.0–8.1 | 7/8, 20.9–12.3 | 8/8 | 0/8, at most 4 points | 3.3 |
| Hawksbill Turtles (Kusu) | 7/8, 20.9–12.3 | 7/8, 21.1–15.1 | 8/8 | 0/8 | 2.8 |
| Leopard Cats (Tekong) | 7/8, 20.1–13.5 | 5/8, 17.6–15.3 | 8/8 | 0/8 | 3.8 |
| Peacocks (Sentosa) | 4/8, 18.6–19.9 | 4/8, 16.9–20.3 | 8/8 | 0/8 | 5.8 |

Eight seeds each; over 40 seeds the casual bot wins the final 25 times (the season-four final: 24). Diving is worth most against the clubs that spike into the gaps (Ubin, Tekong). The club numbers are in `ISLANDS`; the Turtles lost an early middle wall (they barely lost a point with it) and the Peacocks got their difficulty from reading and stuffing more, not faster spikes, since faster spikes only made more blue rings. The challenges were set from the same runs: the casual bot meets each in a third to two thirds of its wins (Kusu's 7 Gunting kicks in 10 of 15).

`npm test` runs `--quick --season5 --kit=mid` (each week winnable by the casual bot except the final, and the good bot winning) and `--quick --season5 --idle` (a player who presses nothing loses every week).

## Season six: the World Cup at Kallang

Added 13-12-2026. Win the island final (the Peacocks) and the federation calls (`WORLD_INVITE`): Singapore is hosting the ISTAF World Cup, and Toa Payoh CC plays for the host. Batu, the Pulau Tekong captain who knew the fakes, joins the team that week. The World Cup opens once the Peacocks are beaten (`worldOpen()`, `P.beaten.peacock`). The league screen then lists season six first, and the menu points at the next week.

**Three group weeks and a final** (`WORLD` in `lib/takraw-data.ts`). Every rival is a national side, an animal of its country, with a painted captain, a twist and a coach's challenge. The clubs only mix tricks the league already taught; the one club number that is new, `power`, is how often their spikes come off a *single* block (see below). Every week is one game to 21 at home in Singapore, and a lost week is played again.

| Week | Club | Captain | Court | How they play | Coach's challenge |
|---|---|---|---|---|---|
| Group 1 | **Tokyo Tanuki** (tanuki) | Daikichi | the sports hall, Our Tampines Hub | fakes, and soft drops tipped over the block | stuff 5 spikes with the double block |
| Group 2 | **Imphal Red Pandas** (red panda) | Khamba | Our Tampines Hub | two hitters, fast spikes into the gaps | 6 aces |
| Group 3 | **Seoul Water Deer** (water deer) | Haneul | Our Tampines Hub | read your spikes, dig almost anything, a lane that drifts late, some fakes | a rally of 16 touches |
| Final | **Yangon Sun Bears** (sun bear) | Thura | OCBC Arena, Sports Hub, Kallang | everything at once: two hitters, fakes, a drifting lane, steep serves | stuff 5 spikes at the net |

Both halls play like home. Each has its painted overlay (`venue-tampines.webp`, `venue-ocbc.webp`) and two lines of Uncle Lim's colour, and each club two lines of club talk, all recorded. The talk card and the scorebug say *World Cup* instead of *Away*.

**The double block, the one new thing.** The world sides spike hard: against them a single block stuffs the ball only 15% of the time (`power: .15`, in place of the league's 50%), and otherwise the spike comes off the blocker's feet as if unblocked. **Hold ↑ as you press Space to block** and Dora and the teammate on court go up together, side by side at the net (the teammate snaps beside Dora). The red lane is drawn twice as wide, labelled *↑ + SPACE*:

- **Reach**: the single block's reach again, plus at most 0.8 m more (`DBLOCK.wide`); Dora need not be exactly in the lane.
- **Timing**: the wide lane turns gold later, 0.3 s before the spike (`DBLOCK.read`; the single block's lane is gold from 0.5 s). Pressed before the gold, their hitter sees the wall and tips it over the top: *Too early: they saw the wall and tipped it over*, and they score.
- **A soft drop** (Uncle Lim calls *Soft drop coming: no double block*) always falls behind a double block and scores; a single block still plays it as before.
- **In reach and on time**: the ball is stuffed straight back 50% of the time (`DBLOCK.stuff`), and each level of the grip gloves adds 8% (`DBLOCK.glove`, 74% at level 3). Otherwise it is *Touched it!* and comes back up on our side for a dig, so the rally goes on.
- **Out of reach**: the spike lands, with nobody at the back.

It has a `dblock` pose for every teammate, painted by Codex (the six earlier teammates and Tukae with the season's art, Wichien and Batu over their own ready and block poses), a *Double block* replay, Uncle Lim's three point calls (`CALL.dblock`) and three mid-rally lines (`RALLY_CALL.dblock`), each with its clip, and a row on the stats sheet. It is open in every match mode once the Peacocks are beaten. With ↑ not held, or before it opens, Space blocks exactly as before, so every earlier season plays byte for byte the same.

It is introduced on its own: after the invitation, Cikgu Salleh's coach card explains it and offers **the double-block drill** (three double blocks, from the league screen or that card; it stands alone, after the dive drill, with no Skip, and a single block or going up before the gold does not count). In a match, the ticker explains it once at the first spike until the player has made a double block in a match (`dblock` in the save). The help bar shows *Hold ↑ as you press Space: the double block* only once it is open.

**Batu joins** as the eighth teammate (`MATES`, `MATE_OPENS.batu`), painted from behind in the home kit with every pose, the kuda, the dive and the double block, and his own shop painting. His perk, *night eyes*: he sees their fakes coming, so a faked lane switches and a drifting lane drifts 0.1 s sooner (0.02 s more a training level, 0.2 s at level 5), giving Dora longer to get across. He speaks in the invitation and the World Cup weeks, with the Leopard Cats captain's portrait.

**The grip gloves** (`gloves` in `UPGRADES`; 70/110/160 coins) open with the World Cup: each level stuffs 8% more double blocks. Before the island tour is won the shop shows them greyed, with *Opens when you win the island tour*.

**Coins**: a season-six win pays 80 (`WIN_BONUS[6]`), a challenge 40 the first time (`CH_BONUS[6]`). The double-block drill pays nothing; Training stays seven drills.

**Saves**: still `takraw-save-1`. Three optional fields: `dblock` (made one in a match) and `dblockDrill` (finished the drill) default to false, `gloves` to 0, so older saves load unchanged. Reset clears them. The new clubs join `ALL_CLUBS`, so their wins, stars and bests save like any week's.

**Story**: each week has intro, win and lose lines, with Batu, Wichien and Tukae on the bench. The final win plays the season-six finale (`finale-kallang.jpg`: Dora, Enzo and the team lift the globe trophy under the OCBC Arena lights, with Tukae, and Cikgu Salleh shakes hands with the Sun Bears' captain).

**Tuning** (`tests/takraw-bot.mjs --season6 --kit=mid`: the mid kit, a human's reaction delay, the kuda and the dive on, and the bot double blocking a human's 0–0.1 s after the gold, never on a called soft drop). Week by week the clubs get harder, and the final should take a casual player a few tries:

| Week | Casual, double blocking | Casual, never double blocking | Casual, double blocking drops too | Good | Idle |
|---|---|---|---|---|---|
| Tanuki | 7/8, 20.3–11.3 | 5/8, 19.3–13.9 | 7/8, 21.1–16.5 | 8/8 | 0/8, at most 2 points |
| Red Pandas | 8/8, 21.0–11.9 | 7/8, 20.9–16.6 | 6/8, 20.3–13.1 | 8/8 | 0/8 |
| Water Deer | 8/8, 21.4–15.9 | 6/8, 18.9–16.1 | 6/8, 20.8–18.0 | 8/8 | 0/8 |
| Sun Bears | 4/8, 18.5–16.8 | 6/8, 20.4–15.6 | 4/8, 16.9–18.1 | 8/8 | 0/8 |

Eight seeds each. Over 40 seeds the casual bot wins the final 27 times double blocking and 30 never double blocking (the season-five final: 25), so in the final the double block is a wash for a casual player: it stuffs more (37 stuffs in 8 matches against 12) but each early or mistimed one is a point. The group weeks are where it pays most, and a player who double blocks the soft drops too gives about 28 points a week away. The Sun Bears were made harder after the first runs (fewer errors, more drops, faster spikes) when the casual bot won the final 32 times in 40. The challenges were set from the same runs: the casual bot meets each in about half its wins (the final's in 2 of 4).

`npm test` runs `--quick --season6 --kit=mid` (each week winnable by the casual bot except the final, and the good bot winning) and `--quick --season6 --idle` (a player who presses nothing loses every week).

## Season seven: the King's Cup, Thailand

Added 13-12-2026. Win the World Cup final (the Sun Bears) and a letter with a royal seal arrives (`KINGS_INVITE`): the King's Cup, the oldest world championship in takraw, invites the world champions to Thailand. Haneul, the Seoul captain, asks to join, and Cikgu Salleh brings one new thing, the timeout. It opens once the Sun Bears are beaten (`kingsOpen()`, `P.beaten.sunbear`). The league screen then lists season seven first, and the menu points at the next week. A save that had already won the World Cup before season seven existed sees the invitation and the timeout card on its first visit to the league (`kingsTold` in the save keeps it to once).

**Three weeks and a final** (`KINGS` in `lib/takraw-data.ts`). The clubs only mix tricks the earlier seasons taught; no club number is new.

| Week | Club | Captain | Court | How they play | Coach's challenge |
|---|---|---|---|---|---|
| Week 1 | **Bremen Hedgehogs** (hedgehog) | Henning | Nimibutr Stadium, Bangkok | read your spikes better as the match goes on, dig almost anything | a rally of 16 touches |
| Week 2 | **Kathmandu Snow Leopards** (snow leopard) | Tenzing | Nimibutr Stadium | two hitters, fakes | stuff 4 spikes at the net |
| Week 3 | **Tehran Persian Leopards** (Persian leopard) | Dariush | Nimibutr Stadium | steep serves, headers, a lane that drifts late | win with 30 perfect touches |
| Final | **Chiang Mai Elephants** (elephant) | Phlai Kham | the 700th Anniversary Stadium, Chiang Mai | everything at once: two hitters, fakes, a drifting lane, steep serves | win by 4 or more |

The weeks reuse the Bangkok hall from season four (its colour line no longer says it is the invitational final); the final has its own painted overlay (`venue-chiangmai.webp`, paper lanterns over the stands) and two lines of Uncle Lim's colour, and each club two lines of club talk, all recorded. The talk card and the scorebug say *King's Cup*. In the World Cup and the King's Cup Toa Payoh plays for Singapore, so a story win there ends *Game, set and match to Singapore!* (its own clip, `won-1`); everywhere else it is still Toa Payoh.

**The timeout, the one new thing.** Once a match, press **T** (or the **Timeout** button at the top right, or Y on a gamepad) and Cikgu Salleh calls everyone over (`TIMEOUT` in `lib/takraw-game.ts`). For the next 3 points (`TIMEOUT.rallies`, plus one a level of the clipboard):

- every perfect spot is 30% bigger (`TIMEOUT.perf`, on top of everything else in `perfR`);
- their blockers read our spikes 40% less well (`TIMEOUT.read`), and what they had learnt about which spike Dora uses (`learn`) starts over.

It can be called while the ball is in play or between points, but not while paused or in the break between cup sets; a second press does nothing. The button counts down the rallies left and then says *Timeout used*; a new match brings a new timeout. Uncle Lim calls it (`RALLY_CALL.timeout`), the coach's huddle line shows on the ticker (`TIMEOUT_TALK`, taken in turn), the first point it wins gets its own call (`CALL.timeout`), and the ticker says when it is over. It opens in every match mode once the Sun Bears are beaten, never in the drills. No dice are drawn for it, so a match where it is not called plays exactly as before.

It is introduced by Cikgu Salleh's coach card after the invitation (`TIMEOUT_CARD`, also on a **The timeout** button in the league). It has no drill: in a match, until the player has called one (`timeout` in the save), the ticker teaches it once we fall two points behind or after 12 points. The help bar shows the T line only once it is open.

**Haneul joins** as the ninth teammate (`MATES`, `MATE_OPENS.haneul`), the Seoul captain from season six, painted from behind in the home kit with every pose, the kuda, the dive and the double block, and his own shop painting; he speaks with the Water Deer captain's portrait. His perk, *counts every step*: the player you control runs 6% faster with him on court, 2% more a training level (16% at level 5).

**The coach's clipboard** (`clipboard` in `UPGRADES`; 90/140/200 coins) opens with the King's Cup: each level makes the timeout last one rally more. Before the World Cup is won the shop shows it greyed, with *Opens when you win the World Cup*.

**Coins**: a season-seven win pays 90 (`WIN_BONUS[7]`), a challenge 45 the first time (`CH_BONUS[7]`).

**Saves**: still `takraw-save-1`. Three optional fields: `timeout` (called one in a match) and `kingsTold` (the invitation shown) default to false, `clipboard` to 0, so older saves load unchanged. Reset clears them.

**Story**: each week has intro, win and lose lines, with Haneul, Batu, Wichien and Tukae on the bench, and each intro names what its challenge asks for. The final win plays the season-seven finale (`finale-kingscup.jpg`: Dora and Enzo lift the golden King's Cup under the lanterns, Haneul cheering beside them, the coach with his clipboard and the Elephants' captain applauding).

**Tuning** (`tests/takraw-bot.mjs --season7 --kit=mid`: as season six, with the bot calling its timeout the first time it is three points behind, or at 12–12 or later when not ahead). The Elephants were first given the Monitors' wall down the middle, but a bot spiking into the corners won the final 8 times in 8, so the wall was dropped and they were made faster and sharper instead:

| Week | Casual, with the timeout | Casual, no timeout | Casual with Haneul | Good | Idle |
|---|---|---|---|---|---|
| Hedgehogs | 8/8, 21.0–8.9 | 8/8, 21.0–8.9 | 7/8 | 8/8 | 0/8 |
| Snow Leopards | 6/8, 19.4–12.5 | 8/8, 21.0–11.5 | 8/8 | 8/8 | 0/8 |
| Persian Leopards | 7/8, 20.9–11.5 | 7/8, 20.1–11.8 | 6/8 | 8/8 | 0/8 |
| Elephants | 6/8, 20.1–16.8 | 6/8, 20.4–17.4 | 4/8 | 8/8 | 0/8 |

Eight seeds each, so a single result moves the rate by an eighth: the timeout changes which points come, and over eight matches it is about even for a casual player who calls it late, with the most to give in a close final.

`npm test` runs `--quick --season7 --kit=mid` (each week winnable by the casual bot except the final, and the good bot winning) and `--quick --season7 --idle` (a player who presses nothing loses every week).

## Season eight: the SEA Games, Singapore

Added 13-12-2026. Win the King's Cup final (the Elephants) and a letter from Sport Singapore arrives (`SEA_INVITE`): Singapore is hosting the SEA Games and wants the King's Cup champions to play the regu for Singapore. Henning, the Bremen captain, asks to join, and Cikgu Salleh brings one new thing, the feint. It opens once the Elephants are beaten (`seaOpen()`, `P.beaten.elephant`). The league screen then lists season eight first, and the menu points at the next week. A save that had already won the King's Cup before season eight existed sees the call-up and the feint card on its first visit to the league (`seaTold` in the save keeps it to once).

**Three group weeks and a final** (`SEA` in `lib/takraw-data.ts`). The clubs mix tricks the earlier seasons taught; the only new club flag is `commit`, the greedy blocker that makes the feint pay, and their stuff chance (`stuff`) climbs week by week (.5, .7, .8, .99).

| Week | Club | Captain | Court | How they play | Coach's challenge |
|---|---|---|---|---|---|
| Group week 1 | **Hanoi Saola** (saola) | Minh | Hall 6, Singapore Expo | eager blockers, some fakes | play 4 feints |
| Group week 2 | **Jakarta Komodos** (Komodo dragon) | Bima | Singapore Expo | steep serves, dig nearly anything | a rally of 16 touches |
| Group week 3 | **Vientiane Douc Langurs** (douc langur) | Khamla | Singapore Expo | two hitters, fakes, a lane that drifts late | stuff 3 spikes with the double block |
| Final | **Kelantan Seladang** (gaur) | Awang | the National Stadium | everything at once: two hitters, fakes, a drifting lane, steep serves, power spikes | win by 3 or more |

Every SEA Games club blocks early (`commit`). The group weeks play in a new Expo hall (`venue-expo.webp`) and the final on a court in the middle of the National Stadium with the roof closed (`venue-national.webp`), each with two lines of Uncle Lim's colour, and each club two lines of club talk, all recorded. The talk card and the scorebug say *SEA Games*, and a story win there ends *Game, set and match to Singapore!*.

**The feint, the one new thing** (`FEINT` in `lib/takraw-game.ts`). Against the SEA Games clubs, once Dora's spike is called and 0.5 s before her kick (`FEINT.lead`, plus 0.08 s a level of the Oakleys, `FEINT.glass`), their front blocker nearest the lane she is shaped for commits: he lunges there and jumps (`commit`, no dice). The lane is the arrow held with Space, else one held then; with none it is the middle. A pulsing cyan band shows over his lane on their side of the net, with the arrow that beats him (→, ← or *← or →* for the middle). While he is up, a **fresh** tap of the other arrow (← or →, or A or D) switches the spike to that lane:

- the spike goes to the new lane, 15% slower (`FEINT.slow`), and their diggers get a quarter of their missing dig chance back (`FEINT.dig`), so a feint is a softer spike into an empty lane;
- a committed blocker who is not feinted stuffs the spike for their point every time he reaches it (no 50% come-back as with other blocks), so spiking straight into him is the one thing not to do;
- a tap before he commits only aims (*Too early*); after the window closes, 0.04 s before the kick (`FEINT.close`), it is a normal spike (*Too late*). The same lane, a held ↓ (the soft drop), the sunback and the Gunting (a full Sepak meter) don't feint.

Uncle Lim calls it (`RALLY_CALL.feint`, `CALL.feint` for the point), *Feint!* shows over the court, and a point won by a feint gets its own slow-motion replay. It is introduced by Cikgu Salleh's coach card after the call-up (`FEINT_CARD`, also on a **The feint** button in the league) and its drill (`FEINT_DRILL`, **Feint drill**: Enzo sets, the blocker commits, feint three; *Again* replays it; `feintDrill` in the save). In a match, until the player has played one (`feint` in the save), the ticker teaches it the first time their blocker commits. The help bar shows the feint line once the King's Cup is won. The older clubs never commit, so no earlier match changes; no dice are drawn for the feint, so a SEA Games match where no arrow is tapped plays exactly as it would without it.

**Henning joins** as the tenth teammate (`MATES`, `MATE_OPENS.henning`), the Bremen captain from season seven, painted from behind in the home kit with every pose, the kuda, the dive, the double block and the feint, and his own shop painting; he speaks with the Hedgehogs captain's portrait. His perk, *the notebook*: with him on court their spikes aim at the gaps in our court only 75% as often (`notebook()`), 3% less a training level (54% at level 7).

**The Oakley sports glasses** (`oakley` in `UPGRADES`; 100/150/210 coins) open with the SEA Games: each level opens the feint window 0.08 s sooner (0.74 s at level 3). Before the King's Cup is won the shop shows them greyed, with *Opens when you win the King's Cup*.

**Coins**: a season-eight win pays 100 (`WIN_BONUS[8]`), a challenge 50 the first time (`CH_BONUS[8]`).

**Saves**: still `takraw-save-1`. Four optional fields: `feint` (played one in a match), `feintDrill` (finished the drill) and `seaTold` (the call-up shown) default to false, `oakley` to 0, so older saves load unchanged. Reset clears them.

**Story**: each week has intro, win and lose lines, with Henning, Batu and Wichien on the bench, and each intro names what its challenge asks for. The final win plays the season-eight finale (`finale-national.jpg`: Dora and Enzo hold up their gold medals in the National Stadium, Henning cheering beside them, the coach waving a Singapore flag and the Seladang captain applauding).

**Tuning** (`tests/takraw-bot.mjs --season8 --kit=mid`: as season seven, with the bot trying a feint on 70% of its called spikes, a fresh tap of the other arrow a human's reaction time after the blocker commits, so some come too late). Without the feint the committed blockers stuff the casual bot's spikes over and over, so the feint is what wins the later weeks:

| Week | Casual, feinting | Casual, no feint | Casual with Henning | Good | Casual, max kit | Idle |
|---|---|---|---|---|---|---|
| Saola | 8/8, 21.0–9.5 | 8/8, 21.0–10.6 | 8/8 | 8/8, 21–2.8 | 8/8, 21–0.6 | 0/8 |
| Komodos | 7/8, 20.5–12.5 | 5/8, 19.0–13.9 | 8/8 | 8/8, 21–3.6 | 8/8, 21–1.3 | 0/8 |
| Douc Langurs | 7/8, 20.5–13.3 | 2/8, 19.3–19.9 | 7/8 | 8/8, 21–5.5 | 8/8, 21–0.9 | 0/8 |
| Seladang | 5/8, 17.5–15.1 | 1/8, 12.8–21.3 | 2/8 | 8/8, 21–4.8 | 8/8, 21–0.5 | 0/8 |

Eight seeds each, so a single result moves the rate by an eighth. The max kit (every upgrade and teammate training at its top level, the Oakleys at 3) makes every week easy, as it did the King's Cup. The final was first nearly unlosable with the feint (15 and 16 wins in 16): stronger attacks did not change that, so the committed blocker's stuff now always scores, which makes the feint matter.

`npm test` runs `--quick --season8 --kit=mid` (each week winnable by the casual bot except the final, and the good bot winning) and `--quick --season8 --idle` (a player who presses nothing loses every week).

## Season nine: the Asian Games, Aichi–Nagoya

Added 13-12-2026. Win the SEA Games final (the Seladang) and a letter from the Singapore National Olympic Council arrives (`ASIA_INVITE`): the Asian Games are in Aichi and Nagoya, Japan, and they want the SEA Games champions to play the regu for Singapore. Bima, the Jakarta captain, asks to join, and Cikgu Salleh brings one new thing, the bench (`BENCH_CARD`, also on a **The bench** button in the league). It opens once the Seladang are beaten (`asiaOpen()`, `benchOpen()`, `P.beaten.gaur`). The league screen then lists season nine first, with a *Your bench* line, and the menu points at the next week. A save that had already won the SEA Games before season nine existed sees the call-up and the bench card on its first league visit, once (`asiaTold`, `markAsia`).

**Three group weeks and a final** (`ASIA` in `lib/takraw-data.ts`), every match best of three sets to 11 as at the cup (`G.bo3`). Each club changes its style between sets (`sets` on the club: the style and the line said at the break), and each style only mixes tricks the earlier seasons taught, so the second set asks for a different teammate's perk. Each week's intro says which teammate to start with and which to bench, and each pair answers to the teammates' *Pick when* lines.

| Week | Club | Captain | Court | Set one | Set two (and three) | On court → bench | Coach's challenge |
|---|---|---|---|---|---|---|---|
| Group week 1 | **Lahore Markhor** (markhor) | Zaman | a sports hall in Nagoya | fakes and a lane that drifts late | read Dora's spikes | Batu → Wichien | win in straight sets |
| Group week 2 | **Colombo Slender Lorises** (slender loris) | Nimal | Nagoya | soft drops and spikes into the gaps | two hitters, fast, away from Dora | Henning → Kopi | stuff 4 spikes |
| Group week 3 | **Hangzhou Golden Monkeys** (golden snub-nosed monkey) | Jin | Nagoya | dig almost everything, long rallies | the fastest spikes of the Games | Bima → Haneul | a rally of 18 touches |
| Final | **Nagoya Snow Monkeys** (Japanese macaque) | Kenji | IG Arena | read Dora's spikes, steep serves | two hitters, fakes, a drifting lane; set three both at once | Wichien → Batu | win by 6 or more over the sets |

The set-two style starts with set two (`G.club = { ...baseClub, p }` at the end of the break; the club's id, name and look stay). The group weeks play in a new Nagoya sports hall (`venue-nagoya.webp`) and the final in IG Arena with Nagoya Castle beyond the park (`venue-igarena.webp`); only Singapore, Pakistan, Sri Lanka, China and Japan flags are in the stands. Each court has two lines of Uncle Lim's colour and each club two lines of club talk, all recorded (`talk.py`, `record.py`, `destatic.py`). The talk card and the scorebug say *Asian Games*, and the header *The Asian Games, Aichi–Nagoya · best of three sets*.

**The bench, the one new thing.** Once the SEA Games are won, the Teammate tab shows a bench box (*On court … · Bench …*) and a **Bench** button under every open teammate but the one on court (`setBench`, `P.bench`); picking the bench teammate's own card puts them on court and sends the other to the bench, and *Clear the bench* empties it. In a match, **once a set**, `B` (for bench), the **Sub** button at the top right, or either shoulder button on a gamepad (`PadSub`, any time) calls the sub (`sub()`): a whistle, and the ticker says who comes on. It takes effect from the next rally (`G.subNext`, swapped in `serve()` by `subIn()`): the two swap for this match (`G.mateNow`, `G.benchNow`, leaving the saved starting lineup `P.mate` and `P.bench` intact for retries), so the teammate who went off sits on the bench and can come back next set; the new one jogs on from the side in the painted `subin` pose; Uncle Lim calls it (`RALLY_CALL.sub`), and a point won in the sub's first rally gets its own call (`CALL.sub`). Only the teammate on court uses their perk (`tr()` and every perk read `G.mateNow`). A sub called in the break between sets counts as the next set's (`G.subUsed = G.subNext` when the set starts). Once a bench teammate is picked, the Teammate tab's picks wait until the match is over (`benchLocked()`), so the sub is the way to swap mid-match. The sub works in any match once the bench is open, Quick match and the daily included; with no bench picked nothing changes.

It is taught once a match until the first sub is made (`sub` in the save): at the set-one break in a best-of-three match (with the next set's style), or after 12 points in a game to 21, the ticker says *New: the sub. … is on your bench: …*, or, with no bench picked, *New: the bench. Pick a second teammate for the bench in the Teammate tab, then …* (`subTeach`). Every later break names the bench teammate. The help bar shows the sub line once the SEA Games are won. Each Asian Games week opens its story cards with the Teammate tab showing, and the last card (above the challenge) says *Before you press Continue* with who is on court and who is on the bench (`#benchTip`); the bench card's button jumps to the bench box and flashes it. Because a game to 21 plays only a club's set-one style, each Asian Games club has a `quick` twist that Quick match and the daily's ticker show instead of the sets twist.

**Bima joins** as the eleventh teammate (`MATES`, `MATE_OPENS.bima`), the Komodos' captain from season eight, painted from behind in the home kit with every pose, the kuda, the dive, the double block, the feint and the sub-in, and his own shop painting; he speaks with the Komodos captain's portrait. His perk, *slow and sure*: after every long rally (8 touches or more, `BIMA.long`), won or lost, the Sepak meter fills by a fifth (`BIMA.fill`), 0.1 more a training level (`BIMA.step`). No other teammate or kit item fills the meter from rally length. *Pick when the rallies run long and your Sepak meter is slow to fill.* He trains to level 7.

**The ice box** (`icebox` in `UPGRADES`; 110/160/230 coins) opens with the Asian Games: each level, a teammate who has just come on from the bench plays 3 more rallies with their perk one training level stronger (`ICE`: `iceLeft`, `iceMate`, read in `tr()`). It does nothing without a sub, and nothing at level 0. Lulu's set error now stops at 0 (`setErr`), which only Lulu at 5 fresh from the bench with the ice box reaches. Before the SEA Games are won the shop shows it greyed, with *Opens when you win the SEA Games*.

**Coins**: a season-nine win pays 110 (`WIN_BONUS[9]`), a challenge 55 the first time (`CH_BONUS[9]`).

**Saves**: still `takraw-save-1`. Four optional fields: `bench` (the bench teammate's id, '' for none; kept only if that teammate exists, has joined, is not the one on court and the SEA Games are won), `sub` (made one) and `asiaTold` (the call-up shown) default to ''/false, `icebox` to 0, so older saves load unchanged. Reset clears them.

**Story**: each week has intro, win and lose lines; the two teammates for the week speak in its intro, and the lose lines repeat the plan. The final win plays the season-nine finale (`finale-igarena.jpg`: Dora, Enzo and Bima in Asian Games gold on the podium at IG Arena, the coach beside them, and Kenji in silver shaking Dora's hand).

**Determinism**: no dice are drawn by the bench (calls cycle with counters), and a bench picked but never subbed plays byte for byte as no bench, with the ice box too (checked in `tests/takraw.mjs`). Seasons 1 to 8, quick matches, the daily (whose club bag does not take the Asian Games sides) and the raga replay byte for byte against main.

**Tuning** (`tests/takraw-bot.mjs --season9 --kit=mid`: as season eight, with the bot starting each week's suggested teammate, benching the other, and subbing in the break before the set the plan names, `S9_PLAN`; `--bench 0` plays the same teammate with no bench). Each week only mixes known tricks, so the group weeks are close to season eight's; the final was first too easy (15 wins in 16), so the Snow Monkeys dig, serve and spike harder, with steep serves:

| Week | Casual, with the bench | Casual, no bench | Good | Casual, max kit | Idle |
|---|---|---|---|---|---|
| Markhor | 8/8, sets 2.0–0.4 | 8/8, 2.0–0.4 | 8/8, 2.0–0.0 | 8/8, 2.0–0.0 | 0/8, no set above 2 |
| Lorises | 7/8, 1.9–0.4 | 8/8, 2.0–0.1 | 8/8, 2.0–0.0 | 8/8, 2.0–0.0 | 0/8 |
| Golden Monkeys | 8/8, 2.0–0.3 | 8/8, 2.0–0.3 | 8/8, 2.0–0.0 | 8/8, 2.0–0.0 | 0/8 |
| Snow Monkeys | 6/8, 1.8–0.5 (11/16 over 16 seeds) | 7/8, 1.8–0.4 (12/16) | 7/8, 1.9–0.3 | 8/8, 2.0–0.0 | 0/8 |

Eight seeds each, so a single result moves the rate by an eighth. For the bot the teammate on court matters more than when it subs: in the final before it was hardened, Wichien on court won 16 of 16 and Batu 12 of 16; other court and bench pairs in the final ranged from 10 to 14 wins in 16, so the bot shows no clear gain from the sub itself. A human who reads the break's line and picks the matching perk should do better than a bot that only follows the plan. The max kit (the ice box at 3, Bima at 7) makes every week easy, as it did the SEA Games.

`npm test` runs `--quick --season9 --kit=mid` (each week winnable by the casual bot except the final, the bench played, the good bot winning) and `--quick --season9 --idle` (a player who presses nothing loses every week in straight sets).

## The sunback

Season two (once the Geckos are beaten, `sunOpen()`) gives Dora a second spike: the **sunback**, a backward horse-kick. Press `X` (or the pad's left face button, `padCodes` index 2) while Enzo's set is in the air; aiming works as for the spike. It has to be called at least 0.45 s before contact (`SPIKES.sunback.early`), so the player commits early; called later, it falls back to a normal spike with the call "Too late for the sunback: call it as Enzo sets". Only Dora has it. A full Sepak meter still makes it a Gunting.

The blockers read a sunback less (`read` 0.85) and stuff it less (`stuff` 0.9), and they learn within each match: each kind's read is multiplied by 0.4 + 0.6 × its share of our spikes so far (`learn`). A match with no sunbacks has a normal share of 1, so it plays exactly as before (the bot logs are byte-identical), and all sunbacks reads at the full 0.85. Mixing pays. Against the season-two Geckos, the casual bot over 30 seeds:

| Sunbacks | Wins | Score | Stuffed a match |
|---|---|---|---|
| none | 14/30 | 17.8–18.9 | 5.5 |
| 30% | 18/30 | 19.1–17.6 | 4.1 |
| 60% | 23/30 | 19.8–15.7 | 3.2 |
| all | 18/30 | 19.1–17.6 | 3.8 |

It is introduced one thing at a time: Cikgu Salleh mentions it on the last line of season two week 1, the ticker explains it at the first set of any season-two match until the player has used it once (`sunback` in the save), and the help bar shows `X` only once it is open. A sunback point gets its own call, a *Sunback* replay, a row on the stats sheet, and Dora's painted `sunback` pose (in `EXTRA_POSES`).

## Coach's challenges

Every story week, in both seasons, has an optional challenge from Cikgu Salleh (`CHALLENGES` in `lib/takraw-data.ts`). It is shown under the club's twist on the last line of the week's intro and in the ticker about five seconds into the match, and the ticker cheers once it is reached mid-match (except for win-by challenges). A Coach row on the scorebug counts progress all match, so it is there even if the intro was skipped. It stops at the target (`chShown`: *3/3 ✓*, never *4/3 ✓*), as the daily's Goal row does; the lead (*+4/+3 ✓*) is shown as it is, since it can fall back. The match (win, coins, star, bests) is saved at the final point, before the replay, so closing the page then loses nothing. It counts only when you win the week. The first time, it pays a bonus (15 coins, 20 in season two, 25 in the cup) and a star, saved in `stars` and shown beside the week in the league list. The result screen shows the challenge and how far you got. Quick matches have none.

Each challenge counts one thing the match records: a stats-sheet number (soft drops, stuff blocks, aces, Gunting kicks, the longest rally, perfect touches), a set kind (quick or high sets) or the winning margin. Season one: Monitors 3 soft drops, Otters 3 stuff blocks, Macaques win by 12, Hornbills 8 aces, Mousedeer 2 Gunting kicks, Pangolins a 20-touch rally, Geckos 28 perfect touches. Season two: Monitors 5 quick sets, Otters 4 stuff blocks, Macaques 26 perfect touches, Hornbills 5 high sets, Mousedeer 3 Gunting kicks, Pangolins 4 soft drops, Geckos win by 6. The cup: Boars 6 stuff blocks, Colugos straight sets (`sets`, our sets minus theirs, n 2), Herons a 20-touch rally; each counts over all the sets of a match. The numbers were set so the casual bot (which never plays soft drops or set choices) completes each of the others in a third to two thirds of its wins.

## Kit and teammates

- **Shoes**, the ladder, bought in order:
  - Bata (free);
  - Asics (30 coins), which must be bought before Mizuno;
  - Mizuno (70 coins).

  Each runs faster than the one before (`spd`: +0.45 and +0.9 m/s on 4.4, so 10% and 20%) and jumps higher (`jump`). Shoes bought once can be worn again for free, and a pair can be swapped in the shop between matches.

  **Side-grades** (added 11-12-2026), so choosing shoes is a real choice: none is better than Mizuno at everything, each is better at one thing and pays for it. They are bought apart from the ladder, in any order once open, and each has one trait of its own on `SHOES` (`perf`, `block`, `kill`; `dig` is supported but unused):
  - **Nanyang 205-S** (80 coins), opens once Mizuno is owned: run 30% faster (`spd` 1.3), but the perfect spot is 12% smaller on every kick (`perf` 0.88). Nanyang is the Thai canvas shoe with the green natural-rubber sole that sepak takraw players wear from kampung courts to national teams.
  - **Adidas court shoes** (110 coins), with the end-game kit: jump highest (`jump` 1.0), and Dora's block reaches 0.3 m wider (`block`), but run only 10% faster (`spd` 0.45).
  - **Vans Old Skool** (110 coins), with the end-game kit: the rivals' odds of digging our spikes are 30% lower (`kill` 0.7), but run only 10% faster. Malaysia's Farhan Adam played the 2024 Sepak Takraw World Cup in Vans.

  Jump only sets how high and how long a player is in the air (it is drawn, and a player in the air cannot run), so no pair's trade is in its jump; the shop text names the real trait, and Mizuno's line now says "jump high", since Adidas jumps highest. Before they open, the side pairs show greyed with "Opens once you own Mizuno" or "Opens when you win the night league". The shop shows each pair's numbers so they compare at a glance: speed and jump as four pips (`shoeStats` in the engine) and a side pair's trait, green where it helps and red where it costs.

  The save keeps `shoes` as the ladder (0 to 2) and adds an optional `pairs` list of the side pairs owned (`'nanyang'`, `'adidas'`, `'vans'`), read field by field by `parseSave` without a key bump: unknown names are dropped, a pair worn must be owned, and old saves load unchanged. Reset clears it. The trait numbers are ×1 or +0 for the ladder's pairs, so with Bata, Asics or Mizuno worn every bot log is byte-identical (checked for both seasons, the fresh and mid kits and all three ladder pairs, and the raga bots). The raga circle uses a pair's speed and `perf`, so the Nanyang is faster there too but with a smaller spot; no pair earns faster than the slowest quick match (good bot with full kit: 8.38 a minute in Nanyang, 8.85 in Adidas or Vans, 8.79 in Mizuno).
- **Upgrades**, three levels each:
  - McDavid knee guards (15/30/50): bigger perfect spot and reach on digs;
  - Mueller ankle tape (10/25/45): bigger perfect spot;
  - Marathon competition ball (20/40/70): faster spikes and a quicker meter;
  - Under Armour compression sleeves (15/35/60): Dora's block reaches 0.12 m wider a level;
  - 100PLUS isotonic drink (12/30/55): the Sepak meter starts each match at 0.6 a level (of 5).

  Sleeves and 100PLUS were added on 09-12-2026; saves from before load with both at level 0.
- **End-game kit** opens once the night league is won (the Geckos beaten, `proOpen()`):
  - **Pro levels 4 and 5** for every upgrade above, marked red on the level bar. Each continues the same per-level step: knee guards (70/100), ankle tape (60/90), competition ball (80/120), sleeves (70/110), 100PLUS (65/95).
  - **Tiger Balm Red** (30/60/90): while the other team leads, every perfect spot is 10% bigger a level.
  - **MILO tin** (40/70/100): after a Gunting the Sepak meter keeps 0.8 a level instead of emptying.
  - **Nike headband** (30/55/85): +7% a level to the chance a serve comes off perfect.

  Before the final, the three new items show greyed out with "Opens when you win the night league", and the five upgrades stop at level 3. Saves from before load with all of it at 0.
- **Teammates**:
  - Tupai: sharp serves;
  - Kopi: wider block;
  - Mochi: bigger perfect spot on digs;
  - Lulu: sets land on Dora's spot;
  - Ah Boon the capybara: wider block, but a slightly slower team;
  - Tukae, the old Geckos captain, once the cup opens: a bigger perfect spot for everyone in the rally after a lost point;
  - Wichien, the old Siamese captain, once the island tour opens: their blockers read Dora's spikes less (see Season five);
  - Batu, the old Leopard Cats captain, once the World Cup opens: their fakes and drifting lanes move sooner (see Season six);
  - Haneul, the old Water Deer captain, once the King's Cup opens: the player you control runs faster (see Season seven).
  - Henning, the old Hedgehogs captain, once the SEA Games open: their spikes find the gaps in our court less often (see Season eight).
  - Bima, the old Komodos captain, once the Asian Games open: after every long rally the Sepak meter fills by a fifth (see Season nine).

  A swap during a match waits for the next rally. The Teammate tab opens with a line saying that one teammate plays at the back with Dora and Enzo and only their perk works. Every card (13-12-2026) adds *Pick when …* (`best` on `MATES`: Tukae, when one lost point turns into three; Wichien, when their blockers keep stuffing Dora's spikes; Batu, when a club fakes or drifts its spike lanes; Haneul, when you keep arriving a step too late) and says *✓ On court with Dora and Enzo* on the one picked, or *Pick to put … on court* on the rest.
- **Teammate training** opens with the end-game kit: five levels a teammate (30/60/90/120/150, `TRAIN_COSTS`; seven since 13-12-2026, see the King's Cup gear below), shown as a Train button under each teammate. Levels 1 to 3 open with the end-game kit; **levels 4 and 5** (added 13-12-2026) open once the cup is won (`TRAIN_CUP`, `aseanOpen()`), and until then the button says *trained to level 3 · levels 4 and 5 open when you win the cup*. They show red on the level bar, like the pro kit levels. Training only helps while that teammate is on court, and each level strengthens their own perk:
  - Tupai: +5% perfect serves, and perfect serves 4% harder to return. The chance of a perfect serve is capped at 95%, which only Tupai at level 5 with the headband at 3 reaches (1.01 uncapped), so a serve is never certain;
  - Kopi: Dora's block 0.1 m wider;
  - Mochi: the dig perfect spot 10% bigger;
  - Lulu: Enzo's sets miss Dora's spot less: the error falls 0.07 a level from 0.3 to 0.09 of normal at level 3, then 0.03 a level, to 0.06 and 0.03 (`setErr()`), since the same step again would turn it below 0;
  - Ah Boon: the block 0.08 m wider, and the team 3% less slow up to level 3 (0.99 of normal speed). Levels 4 and 5 only widen the block: one more step would make him speed the team up, and his trade is that he is big and calm;
  - Tukae: the calm spot 8% bigger again.

  Everything end-game together costs 2,540 coins, the Adidas and Vans included, and training Tukae 180 more once the cup opens; season two pays 35 a win plus its challenges, so finishing it takes season two and some quick matches or replays. Once the cup is won, the home court (990 coins) and training levels 4 and 5 (270 a teammate, 1,620 for all six) add 2,610 more, a sink for season four and on (60 a win and 30 a challenge in season four). The island tour adds Wichien's training (450 coins, all five levels open by then) and the diving pads (60/100/150, 310 coins), with 70 a win and 35 a challenge in season five. The World Cup adds Batu's training (450 coins) and the grip gloves (70/110/160, 340 coins), with 80 a win and 40 a challenge in season six. The King's Cup adds Haneul's training (450 coins) and the coach's clipboard (90/140/200, 430 coins), with 90 a win and 45 a challenge in season seven.
- **The Toa Payoh CC home court** (added 13-12-2026), a group of its own at the end of the Kit tab, under the heading *Toa Payoh CC home court*. All three open once the cup is won (`opens: 'cup'` on `UPGRADES`, `P.beaten.heron`); before that they show greyed with *Opens when you win the cup*. Three levels each, and each is ×1 or +0 at level 0, so the bot logs of every season, quick matches, the daily and the raga are byte-identical without them:
  - **LED court lights** (60/100/150): at home (venue `home`) every perfect spot is 4% bigger a level, digs and serves included. Away courts are unchanged.
  - **A bigger stand** (50/90/140): one more neighbour in the stand a level (visual only), and at home, after a lost point, the perfect spot is 5% bigger a level for the next rally: the home crowd steadies the team. It is its own calm spot, so it works with any teammate, and with Tukae on court the two multiply.
  - **Kopi stall by the court** (80/130/190): 5% more coins a level from every match, a quick match, a story week or the daily's paid go: when the match is booked, the stall pays `floor(5% × level × the match's coins)` once (`stallPay()`). The result says how much came from the stall (*You earned 75 coins, 9 of them from the kopi stall*), and the daily's card gives it its own line. The raga circle is not a match and pays the same.

  Coins a minute with the stall at 3 (`node tests/takraw-bot.mjs --stall 3`, 8 seeds a club, casual bot at home; each figure is a club's total coins over its total minutes, so the Geckos' 9.19 without the stall is the raga's 9.15 bound measured this way): 10.42 to 16.24 a quick match (9.19 to 14.31 without it), the slowest still the Geckos. The daily (56 days, `--daily --stall 3`) pays 15.28 a minute against 17.02 for season one's weeks 1 to 6 with the same stall (13.45 against 14.81 without), so it still pays less than the league; `node tests/takraw-bot.mjs --daily --stall 3` asserts that (CI runs the daily without the stall). The raga circle earns at most 7.71 a minute, under the slowest quick match either way. Season four, played the first time with the mid kit: 14.21 to 33.98 a minute with the stall, 12.42 to 29.71 without; the good bot with the pro kit at home 17.25 to 20.15 with it, 15.21 to 17.76 without.

  On court, at home only: the LED lights replace the pavilion's warm floodlights two a level, the middle two first (`LED_SPOTS` in the scene), each drawn from the shop's painting with a cool-white glow and a faint cool wash over the court; the kopi stall stands on the floor right of our half by the near net post (`STALL_SPOT`, 140 px tall), the mirror of the 100PLUS, Tiger Balm and MILO on the left; and the new neighbours sit in the stand once the whole crowd is in (from week 5 of the night league, and in every quick match, later season and daily at home). Away and at the stadium none of it is drawn. The paintings (`leds.webp`, `stand.webp`, `stall.webp`) are Codex's, in the shop style of the knee guards and tape.
- **The King's Cup gear** (added 13-12-2026), the sink for season eight on. It all opens once the King's Cup is won (the Elephants beaten, `kingsWon()`), and everything is ×1 or +0 at level 0, so with none of it bought the bot logs of seasons one to seven, quick matches, the daily and the raga are byte-identical (checked against main for every season with the fresh, mid, pro and level-5 kits and every teammate, and for the daily and the raga). No new item is another perfect-spot multiplier, and each does a different thing:
  - **Gold levels 6 and 7** for four of the upgrades, shown gold on the level bar after the red pro levels (`gold: 5` on `UPGRADES`; before the King's Cup the button says *Gold levels 6 and 7 open when you win the King's Cup*): the competition ball (170/220) and the sleeves (150/190) by the same step; 100PLUS (130/170), so the meter starts at 4.2 of 5 at level 7, still not full; and the knee guards (140/180), but for dig reach only (`perfR` stops at level 5). The ankle tape stops at 5.
  - **Training levels 6 and 7** (180/210, `TRAIN_KINGS`), gold on the level bar, each the same step again except: Ah Boon only widens the block; Tupai's perfect serves get harder to return but no more frequent (`servePerf` stops at level 5, and the 95% cap stays); Wichien's eye takes 0.04 more off their reading a level; Batu's tells come 0.02 s sooner a level; Haneul's speed goes up by the same step. Lulu stops at 5 (`TRAIN_MAX`): her error is 0.03 of normal there and one more step would take it below 0, so her button says *Lulu fully trained at level 5: her sets already land almost exactly on Dora's spot, so there is nothing more to train*.
  - **The match-day bag**, a new Kit group under the home court (`group: 'bag'`), three levels each, with Codex paintings in the shop style (`patches.webp`, `watch.webp`, `towel.webp`):
    - **Salonpas patches** (60/100/150): a dive save pops up to a teammate 10% more often a level (`diveUp()`, 55% to 85% at level 3);
    - **Polar heart-rate watch** (70/120/180): late in a game (from 16 points in a game to 21, from 6 to 11 in the daily's or a best of three's game to 11; `late()`), each perfect touch fills the Sepak meter 0.15 more a level (`meterGain()`);
    - **Toa Payoh CC team towel** (50/90/130): a spike that is not perfect goes into the net less often, 5% to 3.5%, 2% and 0.5% (`netOdds()`).
  - **The clubhouse**, a group after it (`group: 'club'`), three levels each, painted the same way (`gym.webp`, `physio.webp`, `bus.webp`):
    - **Gym** (100/160/230): their blockers stuff Dora's spikes 8% less often a level (`stuffBy()`);
    - **Physio room** (90/150/220): every touch but a dig reaches 0.05 m further a level (`reachOf`; the knee guards already own dig reach);
    - **Team bus** (120/180/250): 5% more coins a level from every match away from the home court (`busPay()`, on the match's own coins like the stall, and the stall still pays its share; the result says *… and 6 from the team bus*, and the daily's card gives it its own line). At home it pays nothing and is parked on the court between the right-hand pillars (`BUS_SPOT` in the scene, tinted for the night); away it is not drawn.

  Everything here costs 6,920 coins: the gold levels 1,350, the bag 950, the clubhouse 1,500, and training levels 6 and 7 3,120 (390 for each of the eight teammates who train past 5).

  Coins a minute with the bus: it only pays away, and the night league's weeks one to six are at home, so the daily still pays less than the league (`--daily --stall 3 --bus 3`, 56 days: 16.49 a minute against 17.02 for season one's weeks 1 to 6; 14.66 against 14.81 with the bus alone). A quick match on the void deck with the stall and the bus at 3 pays 13.34 to 18.93 (11.91 to 16.92 with the stall alone), and the raga circle's 7.71 stays under every quick match.
- **The kit on court** (added 11-12-2026; visuals only, no numbers changed, so the bot logs are byte-identical). The shoes worn (`P.shoesOn`) dress Dora and Enzo in one of six looks (`look` on each of `SHOES`, `LOOKS` in `lib/takraw-data.ts`):
  - Bata: the **training kit**, the plain sprites (`dora-ready.webp`);
  - Asics: the **club kit**, Asics court shoes, black McDavid knee guards and ankle tape (`dora-club-*.webp`, `enzo-club-*.webp`);
  - Mizuno: the **pro kit**, Mizuno court shoes, the knee guards and tape, and Under Armour compression sleeves (`dora-pro-*.webp`, `enzo-pro-*.webp`);
  - Nanyang: the pro kit with black Nanyang canvas shoes on green soles (`dora-nanyang-*`, `enzo-nanyang-*`);
  - Adidas: the pro kit with red Adidas shoes and black compression sleeves with three white stripes (`dora-adidas-*`, `enzo-adidas-*`);
  - Vans: the pro kit with black Vans Old Skools (`dora-vans-*`, `enzo-vans-*`).

  The side pairs' looks are the pro kit with two things changed, the shoes and one touch that fits the brand, since a player wearing them has won the league; the knee guards, tape and the rest stay where they are. The shop paintings of the three new pairs are `shoe4.webp` to `shoe6.webp`.

  The knee guards are painted black with a cream pad, not all cream like the shop painting, so they show on Dora's cream-white fur. Teammates and rivals keep their sprites, and the raga circle keeps Dora in the training kit (its `raga-dora-*` poses have no kit versions). The engine puts the look in each actor's `spr` (`kitSpr`: `dora-club`, `enzo-pro`), so every recorded view carries it and a replay shows what was worn. The scene sizes a look's frames from the plain `ready` pose, and falls back to the plain pose while a look is loading. Under each pair of shoes the shop says what the look adds, beside a small picture of Dora in it.
  - The **Marathon competition ball** (`ballpro.webp`, the upgrade's own painting) replaces the plain ball on court from ball level 1: buying the ball is buying that ball, and the later levels are the same ball. The view carries it as `ball.pro`.
  - Owned **100PLUS**, **Tiger Balm** and **MILO** (level 1 or more, `PROPS`) stand on the floor left of our half, by the near net post (`PROP_SPOTS` in the scene, 34 to 52 px tall), drawn after the crowd and before the players, clear of the court and the stand. They use the shop's paintings.
- **Settings**: assist, sound, replays, and Reset. Reset needs a second click, and it erases progress and kit but not settings.

## Poses

Each of the 47 sprite sets (Dora, Enzo, eleven teammates, seven league clubs, three cup clubs, four invitational clubs, four island clubs, four World Cup sides, four King's Cup sides, four SEA Games sides and four Asian Games sides) has 15 poses, listed in `POSES`: `ready`, a four-frame run (`run1` to `run4`, a frame every 0.3 m), `kick` (receive), `serve`, `set` (the second touch), `land` (0.16 s after any jump), `spike`, `block`, `dig`, `cheer`, `sad` and `head` (the header clubs use it for sets and steep serves). Dora also has `sunback`, for the backward horse-kick. Enzo also has `feed` (holding the ball) and `toss`, for the ball he tosses to our server (`EXTRA_POSES`); unlike every other pose of ours they are painted from the front, so he faces the server behind him, as a real feeder does. They were painted by Codex as strips with the ready pose first, which sets the scale (420 px tall) and is then dropped. `tests/takraw.mjs` checks every file exists and that a bot match shows every new pose on both sides.

Every teammate also has `kuda` (season four), painted from behind with the kicking leg up over the head, scaled so its ready pose matches the plain sprite's height (Codex, 12-12-2026). The invitational clubs were painted the same way as the cup clubs: a lineup for identity, then four strips over the pose reference of a club with a similar build (Tarsiers over the Colugos, Tigers over the Wild Boars, Orangutans over the Macaques, Siamese over the Otters).

Dora, Enzo, every kit look of theirs and every teammate also have `dive` (season five): a full-stretch dive to the right, low and nearly flat, the leading foot out for the ball (the engine mirrors it for a dive to the left). Each was painted over a reference of that sprite's own ready and dig poses, so the dive sits at the same scale, and cut with the ready pose matched to the plain sprite's height (13-12-2026). The island clubs were painted like the invitational clubs, each over the pose reference of a club with a similar build (Junglefowl over the Hornbills, Hawksbill Turtles over the Pangolins, Leopard Cats over the Siamese, Peacocks over the Herons), and Wichien over Tukae, from behind in the home kit. The Peacocks are a header club, so in a match they head every touch and never show `kick`, `set` or `spike`, though those frames are painted.

Every teammate also has `dblock` (season six): jumping beside Dora at the net with both arms up, painted over that teammate's own ready and block poses and cut to the same scale. The World Cup sides were painted like the island clubs, and Batu from behind in the home kit over the Leopard Cats' poses, with the kuda, the dive and the double block (Codex, 13-12-2026). The King's Cup sides were painted the same way, and Haneul from behind in the home kit over Wichien's poses, then his dive and double block over his own ready, dig and block (Codex, 13-12-2026). The Persian Leopards are a header club, so like the Peacocks they never show `kick`, `set` or `spike` in a match.

Dora, Enzo, every kit look of theirs and every teammate also have `feint` (season eight): the spike switched in the air to the other lane, painted facing left and mirrored for a feint the other way. The SEA Games sides were painted like the King's Cup sides, and Henning from behind in the home kit with the kuda, the dive, the double block and the feint (13-12-2026).

Every teammate also has `subin` (season nine): jogging on from the bench with an arm up, played for 1.1 s as a sub comes on. The Asian Games sides were painted like the SEA Games sides, and Bima from behind in the home kit with the kuda, the dive, the double block, the feint and the sub-in (13-12-2026).

Dora's 18 poses and Enzo's 19 (with the dive and the feint) are painted again for each kit look, `club`, `pro`, `nanyang`, `adidas` and `vans` (185 frames, `<spr>-<look>-<pose>.webp`; Codex, 11-12-2026). The three side-grade looks were painted over reference strips of the **pro** look (not the plain poses), so the only changes are the shoes and the one touch, with the new shop painting beside it and, after the first strip, that look's run strip; their frames are cut and checked against the plain poses the same way. Codex ran out of quota partway, so four of the 30 strips (Dora's Nanyang kick, serve, set, land, spike, block, dig, cheer and sad, and Enzo's Vans kick, serve and set) were painted by Antigravity over the same references and prompt, on a flat magenta backdrop keyed out to alpha; they sit beside the Codex frames without standing out at court size. Each strip was painted over a reference strip laid out from the plain poses at their true relative size, with the shop paintings of the kit beside it and, after the first strip of a look, that look's run strip, so the kit is the same on every pose (Enzo's pro head, feed and toss strip was painted before the run strip and only had the shop paintings). A strip is cut with one scale factor, fitted so its frames are as tall as the plain poses, and every frame is checked against its plain pose: height within 6%, width within 12%, and the middle of the painted area within 6% of the width, since `drawActor` anchors a sprite at its bottom centre. So a look switches without popping, and the run cycle steps as the plain one does.

## The crowd

Six neighbours (nine with the bigger stand) watch from a portable stand behind the far baseline (`CROWD`, in the order they first turn up): the void deck cat, an auntie with her kopi, an uncle in a singlet, twin kids with a cardboard heart, a grandma with a paper fan and a delivery rider. The stand is painted (`bleachers.webp`, Codex) and drawn at 1100×220 px with three benches whose tops are at y 240, 286 and 334, above the far baseline (y 393), so those on the top two benches stay clear of the rivals' heads. The auntie and the grandma sit on the middle bench, the cat on the bottom one; `SPOTS` in the scene places each one in canvas pixels. The cat lives there, so it alone watches the drills. In the night league the crowd grows by one a week, from the cat and the auntie in week 1 to all six from week 5; quick matches, season two and the cup get everyone. At the stadium the packed stand is part of the court painting, and the six sit courtside (see Season three).

`crowd()` in the engine gives the count and the mood: `stand` for 1.8 s after a Gunting or sunback point, `cheer` after any other point of ours, `groan` after theirs, `clap` while a rally of 6 touches or more (`CLAP_AT`) is still in play, else `watch`. `snapshot()` carries it as `crowd`. After the last point of a match they keep the mood through the result screen; a new match starts calm. Each spectator has a `lag` before reacting (the cat takes 0.55 s); cheering and standing ones bounce, clapping ones bob. The mood uses no dice, so the bots and replays are unchanged. Each has five poses (`CROWD_POSES`: `watch`, `cheer`, `groan`, `clap`, `stand`). The first three were painted as one strip, by Antigravity (Gemini) for five of them and Codex for the auntie; `clap` and `stand` were painted by Codex on 11-12-2026 against the watch pose. All are cut with the watch pose 240 px tall.

The bigger stand (a home court upgrade) brings three more, one a level (`STAND_CROWD`, placed by `SPOTS_HOME` in the scene): a lop-eared rabbit makcik in a floral baju kurung and tudung with a tingkat (bottom bench, right, beside the cat), an old tortoise ah gong in a polo tee with kopi in a plastic bag (top bench), and a lamb schoolgirl in a primary school pinafore waving a Singapore flag (middle bench, left). They come only at home and only with the whole crowd in, and are drawn before the first six, so the old neighbours keep their places on top. Each has all five poses and the same lags and moods, painted by Codex as one five-pose strip each on 13-12-2026 against the uncle's strip and cut like the others. `crowd()` still counts the first six; the scene adds the extra ones, and records who it drew in `DRAWN.crowd` for the browser test.

## Rivals that scout you: seasons ten to fourteen

By season thirteen a level 5 kit won every match 11–0 or 11–1 (17-12-2026): aces and Guntings scored nearly every point, and leaving out every special move still won. From season ten the rivals now read what you **repeat**. Everything is in `SCOUT` (`lib/takraw-game.ts`); seasons one to nine, training and both dailies are untouched, event for event.

- **Serves:** a serve's bonuses (perfect, kuda, curve, Tupai, Rafael, chalk) fade toward a plain serve, more for each of your last four that was the same kind into the same lane.
- **The Gunting:** it is too fast to run to, but now a digger may already be standing in its lane: more often after each recent one, and more again if it goes where the last one did.
- **Blocks:** the hitter sometimes plays off your hands, more often when your recent blocks were all single or all double. Half go out for their point; the rest come back to you.
- **Their spikes** look wider and deeper for the gap. One dug at full stretch comes up wild, so somebody has to chase it, and some are too hot to hold.

**Kit still helps.** `scout` is `SCOUT.by[season]` times a share from `floor` (a light kit) to 1 (level 5 in the first five upgrades), so a light kit is not walled, and gold and platinum levels add no more scouting. The first time they read something, the ticker says what it was and the way out; Uncle Lim has calls for a read serve (`read`) and a dug Gunting (`wall`). A timeout makes them forget the Guntings and blocks.

Measured at season thirteen with a level 5 kit (`tests/takraw-late-bot.mjs`): a good player who mixes moves wins sets about 11–5, one who repeats them about 11–7, and a casual one who mixes about 11–7, with longest rallies near 25 touches. **A new season must be added to `SCOUT.by`**; the test fails if it is not.

## The Toa Payoh Open

Added 17-12-2026. A league for after the story, with no new clubs, moves or gear: the new thing is that rivals remember you. The button is on the main menu, locked until the national cup is won (`P.beaten.heron`). The rules are pure and live in `lib/takraw-open.ts`; the engine plays a match with `startOpen(starter, bench)`; the cards are in `app/takraw/open.tsx`.

**The league.** Eight matches: four rivals, each met twice in the same order, one game to 11 (win by two, cap 13), always at home.

- **The draw** comes from the league's number. It takes one club from each quarter of the clubs beaten so far, with four different animals and four different styles (`traits`), and avoids the last league's rivals when it can. The four ids are saved, so beating more clubs mid-league changes nothing. Two clubs drawn with the same sprites count as one animal; so does a season-two club, which is drawn as it last played.
- **The table** has five rows. The rivals' own matches are worked out from the league's number, so they never change on a reload. A win is 3 points; ties go to points difference, then points scored. The round we sit out is booked with the second match of each leg, so the last night settles everything. Six wins take the trophy about 84% of the time, five about 38%.
- **Divisions** are Community, National and World. First goes up, fourth and fifth go down, and World repeats for ever. Each has a `floor` under every number a rival plays with, so an early-season club is no walkover; its own tricks stay. `scout` is the same in-match scouting as season ten on, so it also grows with your kit.

**The memory.** In the first leg the engine counts serves by kind and lane, Guntings by lane, and single and double blocks (`Habits`). `recall` keeps at most the two strongest that were really habits: a serve made 3 times or more and at least 40% of the time, a Gunting lane 2 times and 60%, a kind of block 3 times and 75%. The scouting card, the ticker and the engine all read that same result, so the card is always true. In the return leg (`MEM`):

- the remembered serve is nearly always received, and their back player visibly stands in that lane; a serve into another lane finds them leaning the wrong way;
- a digger waits for the remembered Gunting 85% of the time, and half as often as usual for any other;
- they play the ball off a remembered kind of block at least 70% of the time, and half as often off the other kind.

This read lasts all match. A timeout clears only what they learnt that night. Before the double block opens, single blocks are not held against you, in the memory or during the match, since there is no other way to block. The tips name only moves that are open.

**The squad.** Five teammates are picked for the whole league. Energy is 3: starting costs 2, coming on as a sub costs 1, not playing gives 1 back. At 0 a teammate is tired: they can still play, but their training counts as level 0 (`tr()`). The card suggests the freshest. The lineup is the Open's own and never touches the side panel's picks. The bench appears only once season nine has taught it (the SEA Games won); until then the card asks only who starts.

**Pairs.** Ten pairs (`PAIRS`), friends or old rivals by their stories. With one starting and the other on the bench, the sub's perk is a step stronger for 3 rallies, on top of the ice box.

**Coins** are booked in one go when the match ends: 2 a point, plus a win, a loss and the trophy by division (Community 12/4/40, National 20/6/90, World 28/8/180). The kopi stall and the trophy cabinet add their share of the match, not of the trophy. Leaving a match records nothing and costs nothing. Abandoning a league needs a second press and keeps the division.

**The save** is an optional `open` field: leagues started, the division, trophies, which cards have been explained, and the league being played. A league that does not add up is dropped, keeping the division and trophies. Reset clears it.

**Balance**, 40 leagues each, casual bot, level 5 kit, varied play (`node tests/takraw-open-bot.mjs`; the point averages include every match):

| Division | Title | Matches won | Average score | 11–0 or 11–1 |
|---|---|---|---|---|
| Community | 93% | 86% | 10.8–6.8 | 3% |
| National | 80% | 82% | 10.8–7.3 | 3% |
| World | 50% | 68% | 10.3–8.3 | 3% |

What the memory is worth, for the same bot serving the kuda left, sending every Gunting left and always double-blocking (return legs won):

| Division | Repeats again | Repeats, rivals with no memory | Switches |
|---|---|---|---|
| Community | 37% | 62% | 91% |
| World | 13% | 24% | 74% |

With everything there is to buy, a good varied player still gives up 4.9 points a match in Community. Fresh from the cup with a level 2 kit, the casual bot wins Community 65% of the time. World is clearly harder than season thirteen: the same player wins 68% of matches there (10.3–8.3) against 92% (11.0–7.0). Coins a minute with the good bot, trophy included: 17 to 19, against 23 to 36 in the story at the same stages, its one-time challenge bonuses left out.

Nothing outside the Open changed: 331 story, quick, daily and raga runs replay event for event as before.

The paintings the cards show are named in `OPEN_ART`: `open-banner.webp` hangs over the league card, `open-trophy.webp` (the handles are the dragon playground’s heads) is the trophy.

## Doubles

Added 17-12-2026. Two a side on the full court: Dora and Enzo against a club's captain and one more. No new clubs, moves or gear. It is on the main menu once the national cup is won (`P.beaten.heron`). The rounds, the draw and the save are pure and live in `lib/takraw-doubles.ts`; the engine plays a match with `startDoubles()` (the cup's next round) or `startDoubles(clubId)` (a quick one); the cards are in `app/takraw/doubles.tsx`. Everything in the engine sits behind `G.dbl`.

**The one new thing: you keep the player who kicked.** Three a side, everybody walks home by themselves once the ball is over. In doubles the player who sent it over is still yours (`covering`), so you run them into space before the rivals spike. A green COVER ring marks the spot (`DUO_HOME`): the net for Dora, the back for Enzo. The partner takes the other one alone. Once the rivals set, Dora is yours to block with, and Enzo only shuffles (`DUO.shuffle`), so where you left him is where he defends. If he is still up the court (`DUO.gap`), they spike hard and deep, and the call says *Nobody at the back!* A first match has one short card and one line from Uncle Lim; nothing else is taught.

**The touches.** Nobody plays the ball twice running, so whoever digs, the other sets and the digger runs up to spike. Both sides follow it. The first pass is a little higher (`DUO.pass`) so the digger can get there.

**The serve.** Enzo always serves, from the back: he holds the ball (`feed`), tosses it up for himself (`toss`), turns and kicks (`serve`). He has no kuda pose, so his kuda and curve serves are a jumping overhead kick (`spike`).

**Nothing for a third teammate.** The teammate is `NOBODY`, an id no perk answers to. There is no sub, pair or double block, and they are hidden, not greyed: the Teammate tab, the Sub button, the help and Controls lines, the gloves and the ice box in the shop, the tips, and every commentary line that names a bench or a double block (`duoFits`).

**The Doubles Cup.** Four rounds, drawn from the cup's number like the Open's, one club from each quarter of those beaten. It is knock-out with **one second chance**: lose once and you play that round again, lose twice and it is over. A plain knock-out threw away ten minutes for one bad game, and playing on regardless made the final mean nothing; one spare life keeps both the tension and the run. A match counts only when it ends, so leaving costs nothing, and the cup survives closing the page. Abandoning needs a second press.

**Strength** is in `ROUNDS`, quick doubles at round two's. Each round has a `floor` under a club's numbers and a `cap` over the fastest, and `wide` says how near the lines they spike. On top, in `DUO`:

- knee guards add less than half their usual reach to a dig (`knee`), so feet count for more than kit;
- gold and platinum levels make the rivals hit wider and faster and our block stuff less (`gold`), so everything bought is still a match;
- they read repeats, as in season ten on: serves, and the Gunting's lane above all (`gunLane`). Blocks are not held against you, since with two there is only one way to block; instead fewer of them go straight down (`stuff`), and a good hitter plays some off her hands (`tool`). Blocking is still always worth it: a bot that stays down for half of them wins fewer matches.

**Coins** are booked when the match ends: 2 a point, 8 to 15 for a win, 3 or 4 for a loss, and 60 for the trophy.

**The save** is an optional `doubles` field: cups drawn and won, the cards explained, and the cup being played. A cup that does not add up is dropped and the trophies kept. Reset clears it.

**Balance**, 80 cups each (`node tests/takraw-doubles-bot.mjs`):

| Player | Cup | Matches won | By round | Average score | 11–0 or 11–1 |
|---|---|---|---|---|---|
| Casual, level 5 kit | 34% | 66% | 98, 72, 53, 38% | 10.0–7.9 | 2% |
| The same, never running back to cover | 5% | 50% | 77, 46, 33, 13% | 9.2–9.2 | 1% |
| The same, one serve and one Gunting lane always | 15% | 58% | 95, 53, 53, 20% | 9.8–8.3 | 2% |
| Casual, everything there is to buy | 65% | 79% | 100, 96, 86, 47% | 10.3–6.3 | 10% |
| The same, one serve and one Gunting lane always | 40% | 70% | 99, 88, 67, 32% | 9.8–7.0 | 4% |
| Casual, level 2 kit, fresh from the national cup | 57% | 77% | 100, 95, 93, 38% | 10.2–6.4 | 11% |
| Good, level 5 kit | 94% | 94% | 100, 100, 98, 80% | 10.9–4.4 | 18% |
| Good, everything there is to buy | 98% | 95% | 100, 99, 96, 88% | 10.9–4.2 | 17% |

The good bot's blowouts are nearly all in round one, where 40% of its matches end 11–0 or 11–1. Coins a minute with the good bot, trophy included: 17.2, 15.7 and 13.2 at seasons four, nine and thirteen, against 23.0, 32.0 and 36.1 in the story.

Every story, quick, daily, raga and Open match replays as before: a hash of each snapshot, view, mark and event over 287 runs is the same as the base commit's.

## Captain's nights

Added 17-12-2026. Twelve short challenges at Block 92's void deck, after dark: a captain you have already beaten comes back for one game to 7 (no deuce), and each night bends one rule. The rule is one plain sentence on a strip above the court for the whole match and on the pause card. The engine enforces it: breaking it blows the whistle, Uncle Lim makes the call, the point goes to them, and the strip flashes red and counts it. A night is open once its captain is beaten in the story, and a locked card names who opens it. Winning a night gives its star; the first star pays 25 coins once, and replays pay nothing. The rules, unlocks and save are pure and live in `lib/takraw-nights.ts`; the engine plays one with `startNight(id)`, and the cards are in `app/takraw/nights.tsx`. Everything in the engine sits behind `G.night`.

| # | Captain's club | The rule |
|---|---|---|
| 1 | Monitors | No blocking: stay down when they spike, and dig it instead. |
| 2 | Pangolins (season two) | Only soft drops score: hold ↓ as you press Space on every spike. |
| 3 | Herons | High sets only: tap ↑ as the ball reaches your setter, every time. |
| 4 | Siamese | You serve every point, and every one is a kuda: press Space again on the gold ring. |
| 5 | Turtles | Quick sets only: tap ↓ as the ball reaches your setter, every time. |
| 6 | Sun Bears | No single blocks: hold ↑ as you press Space to block with two, or stay down. |
| 7 | Hedgehogs | Never the same lane twice running: each spike goes somewhere new. |
| 8 | Saola | Never into their jumping blocker: feint to the other lane while he is in the air. |
| 9 | Golden Monkeys | Dora spikes only with the sunback: press X as soon as the set goes up. |
| 10 | Macaws | You serve every point, never the same serve twice running: mix the kuda, the curve and a plain serve. |
| 11 | Kangaroos | You serve every point, and every serve goes deep: hold ↑ as you press Space to serve. |
| 12 | Lynx | Never the same set twice running: switch between high (↑), quick (↓) and normal. |

**One new thing a night.** Nothing else changes: no Sepak meter, no scouting, no coins a point, and the first night has one card explaining the strip. On the three serving nights you serve every point (`NIGHT_SERVE`), so the rule comes up every rally. On the Saola's night the blocker commits a little earlier (`NIGHT.feintLead`, 0.2 s), so there is time to read him.

**Strength.** Each night's club plays at its own numbers raised to a floor (`NIGHT.floor`), with a per-night override (`p`) so the rule matters: the no-blocking night spikes slower and wider, the single-block night spikes high and slow so a double block is there to be had.

**The save** is an optional `nights` field: the stars and whether the first card was shown, parsed defensively (unknown ids and duplicates are dropped). Old saves load unchanged; Reset clears it. The key stays `takraw-save-1`.

**Balance**, 40 tries a night, casual bot with the level-5 kit (`node tests/takraw-nights-bot.mjs`). *Play* keeps the rule; *ignore* plays as usual and breaks it.

| # | Night | Play wins | Score | Fouls | Minutes | Ignore wins | Ignore score | Ignore fouls |
|---|---|---|---|---|---|---|---|---|
| 1 | Monitors, no blocking | 93% | 6.9–3.3 | 0.0 | 2.11 | 13% | 4.4–6.8 | 4.8 |
| 2 | Pangolins, soft drops | 80% | 6.4–3.8 | 0.0 | 2.21 | 0% | 1.2–7.0 | 6.1 |
| 3 | Herons, high sets | 78% | 6.4–4.2 | 0.1 | 1.48 | 5% | 1.4–6.8 | 6.1 |
| 4 | Siamese, kuda serves | 85% | 6.7–3.7 | 1.1 | 1.49 | 3% | 3.0–6.9 | 5.3 |
| 5 | Turtles, quick sets | 85% | 6.8–3.7 | 0.1 | 1.72 | 0% | 1.2–7.0 | 6.4 |
| 6 | Sun Bears, no single blocks | 98% | 6.9–3.5 | 0.0 | 1.82 | 20% | 4.8–6.3 | 3.7 |
| 7 | Hedgehogs, a new lane | 85% | 6.7–4.0 | 0.0 | 1.59 | 13% | 3.9–6.8 | 3.8 |
| 8 | Saola, beat the blocker | 78% | 6.4–4.1 | 1.7 | 1.66 | 20% | 3.5–6.6 | 4.9 |
| 9 | Golden Monkeys, sunbacks | 93% | 6.8–3.1 | 0.0 | 1.39 | 13% | 2.8–6.7 | 4.9 |
| 10 | Macaws, a new serve | 90% | 6.8–3.9 | 0.4 | 1.63 | 8% | 3.7–6.8 | 5.0 |
| 11 | Kangaroos, deep serves | 98% | 7.0–2.9 | 0.0 | 1.42 | 15% | 4.0–6.6 | 5.1 |
| 12 | Lynx, a new set | 93% | 6.9–2.8 | 0.0 | 1.46 | 0% | 1.6–7.0 | 5.8 |

Coins a minute to the first star stay under the story's at the same stage: 7.7 to 23.9 against 27.4 to 50.2.

Every story, quick, daily, raga, Open and doubles match replays as before: a hash of each snapshot, view, mark and event over 185 runs is the same as the base commit's.

## Tactical timeouts and replays

After the World Cup, press T during live play or use Timeout to pause and pick a plan. The board counts successful digs over attacks for three lanes at two depths. Dashes mark untested areas. The existing timeout bonus lasts three rallies plus the clipboard bonus. Attack wide reduces corner spike dig odds by 22%, Play short reduces drop dig odds by 30%, Fast sets defaults to quick sets and Defend deep adds 18 cm of dig reach. Escape resumes with Defend deep.

From season two onward, three similar attacks in the last five can draw defenders sideways or forward. Middle walls stay tighter and two-hitter sides press farther forward. From season six, targeted spikes favour an exposed receiver after two missed first touches. A timeout clears the recent pattern. A new match clears the board.

Replay cameras use the recorded court positions. Every highlight follows the ball from the familiar baseline with the full-colour players. Reduced motion keeps the live camera steady and skips the impact pause and replays.

## Match stats

`G.st` counts our touches, perfect touches, digs and missed kicks, our winning shots by kind (kills, sunbacks, soft drops, aces, stuff blocks, Gunting) and the longest rally, in touches by both sides, blocks included. The result screen shows them beside the club's bests from the save (`bests`, per club: winning margin, longest rally, perfect touches), and the `result` event names the bests a match improved. The first match against a club sets the bests without calling them new. `bests` was added to `takraw-save-1` without bumping the key: `parseSave` validates it field by field (unknown clubs dropped, numbers clamped), older saves load with no bests, and Reset clears them.

Points earn a slow-motion replay, unless replays are off or the system asks for reduced motion. `replayOf` in the engine picks it, first match wins: a perfect dig of their spike in the last 8 s (from 0.6 s before the dig, labelled *Great dig*, or *Great dig, then the point* when it led to our winner); the Gunting; a kill off three perfect touches in a row (*Perfect chain*, from 2.6 s back); a kill, ace or stuff block (the last 110 frames, as before); otherwise any rally of 8 touches or more (*Long rally*, the last 2.6 s). The `replay` event carries the start time and the label, and the page plays the recorded views from there: at most 300 frames (the history is 600, 10 s deep), at 0.35× for short clips and up to 0.8× for long ones, so none runs much past 6 s. Space or a click skips the replay. Over 21 casual-bot matches (623 points) about 73% of points earned a replay, against about 60% before; the new ones are perfect digs on lost points and long rallies.

## Code

- `lib/takraw-game.ts`: the engine, a closure around one match world. It has no DOM, a fixed 1/120 s step and a seeded RNG, and it emits events (`sfx`, `voice`, `save`, `hud`, `replay`, `result`, `drill*`) that the page drains. `parseSave` validates `takraw-save-1` field by field: wrong types fall back to the defaults, numbers are clamped, and you can't wear shoes you haven't bought.
- `lib/takraw-data.ts`: teammates, shoes, upgrades, clubs, the story, drills and Uncle Lim's commentary.
- `lib/takraw-scene.ts`: Canvas 2D drawing of the court, net, painted sprites, ball trail, rings, lanes and effects.
- `app/takraw/page.tsx`: input, the loop, overlays, the HUD, saving, replays and the side panel. `app/takraw/sound.ts` is the WebAudio synth, and plays the announcer's recorded clips (`public/takraw/voice/<kind>-<n>.mp3`, one per `CALL` line plus `won-0` for the match win, and `r-<kind>-<n>.mp3` for the mid-rally lines in `RALLY_CALL`, all listed in `VOICE` in `lib/takraw-data.ts`; Gemini TTS, the Puck voice, read as a Singaporean commentator). The match win is `won-0.mp3`. The clips are made with the line alone in the transcript section of a structured prompt (audio profile, director's notes, transcript), so the style note is not read aloud, and each one is checked by a blind transcription before it ships. Some TTS clips end with about 0.16 s of loud flat noise after the voice falls silent; `~/arcade-protos/takraw-talk/destatic.py <dir>` finds that burst (spectral flatness over 0.45 at near full level, straight after a quiet frame) and cuts the clip before it with a 10 ms fade. Run it on new clips before they ship. Mid-rally lines (the match opening, every fourth serve, a perfect dig of ours, a high or quick set, their spike coming, their dig of our spike, and a rally past six touches) are emitted with `low: true`: the engine spaces them at least 2 to 3.5 s from the last thing he said and takes each kind's lines in turn, so they use no dice, and the page drops one if he is still talking or its clip is not loaded yet. They never show on the ticker. The mid-rally clips come from `gemini-2.5-flash-preview-tts` (same Puck voice, checked as the same speaker against the point calls) because `gemini-3.8-flash-tts` caps at 100 requests a day. Between the points, `between` in the engine runs 0.9 s after each serve starts, once the point's call is done. It says one `low` line, chosen by counters, never the dice, and takes the first of these that applies:

  1. Anything the point queued. In priority order: the coach's challenge two or one short (`ch-2`, `ch-1`); then a stat reaching a count, such as `gunting-2` or `stuffs-3`; then momentum. Momentum lines are a run of three or five points, three against us, a comeback from four down to level or in front, or a six-point lead either way.
  2. A line set by the points played in the game or set: the club (by its base id) at 3 and 19, banter at 9, 25 and 37, and the court's colour at 14 and 31. Each is used once a match. If a queued line takes its slot, it waits for the next serve.
  3. Otherwise the score, server first.

  A score is two clips: `n-a-<n>`, said as if more follows, then `n-b-<n>`. A tie is one clip, `n-all-<n>`. Banter is Uncle Lim's clip and then Auntie Rosnah's (`b-<i>-lim`, `b-<i>-ros`), a beat apart; the sound player chains a line's `clips` back to back. The lines and their clip names are in `lib/takraw-talk.ts`. It is made from `~/arcade-protos/takraw-talk/talk.py`, the script that recorded them.

  Uncle Lim is Puck again, checked as the same speaker as the point calls; Auntie Rosnah is the Sulafat voice. To stay under the daily cap of 100 TTS requests per model and project, the lines were recorded eight to a request and cut at the silences, choosing the cut that best matches each line's length. Every clip passed a blind transcription before it shipped. A between-point line counts as 1.2 s older than it is when the rally's own calls check their gap, so the rally calls still get in.

  The pause screen suspends the audio context (`hold`), Resume wakes it, and any trusted key or tap calls `audioOn` so a context the browser suspended or interrupted comes back. The crowd is recorded too: `public/takraw/crowd/` holds three cheers, a roar (`sfx('cheer', 2)`: a Gunting, sunback or kuda point of ours and the match result), two groans and `murmur.mp3`, a 40 s loop of a big indoor crowd whose end is crossfaded into its start. The page calls `bed()` every frame, so the murmur fades in while a match runs and out in menus, replays and the raga circle; while the context is suspended (pause) it is left alone, so it freezes and carries on. Until a clip has loaded, the old synth cheer and groan stand in. The clips are cut, layered (two or three takes offset by 90 to 380 ms, so a few voices sound like a hall) and loudness-levelled from Freesound recordings released under **CC0 1.0** (public domain, no attribution required; credited here anyway): 221567 and 221568 (AlaskaRobotics, indoor cheering), 397434 (FoolBoyMedia, cheer and applause), 324892 (indoor cheering, the roar), 324897, 124996 (phmiller42) and 547589 (WhisperPotato) for the groans, and 360703 (eguobyte, large indoor crowd) for the murmur. `tests/takraw.mjs` checks every crowd clip the sound player lists is on disk. `app/takraw/takraw.css` is scoped under `.tk-root`, so the arcade's global `p` and `button` styles don't reach in.
- Painted art (Codex) is in `public/takraw/`.
- `lib/takraw-open.ts`: the Toa Payoh Open: the draw, the schedule and table, divisions, energy, pairs, the memory and the save. `app/takraw/open.tsx` and `open.css` draw its cards; `window.__tk().open` is the match being played.
- `lib/takraw-doubles.ts`: doubles: the rounds, the cup's draw, life and save, and what is left out with no third teammate. `app/takraw/doubles.tsx` and `doubles.css` draw its cards; `window.__tk().doubles` is the match being played and `.dbl` adds the spot to cover.
- `lib/takraw-nights.ts`: Captain's nights: the twelve rules, unlocks, strength, booking and the save. `app/takraw/nights.tsx` and `nights.css` draw the list, cards, rule strip and result; `window.__tk().night` is the night being played.
- `lib/takraw-daily.ts`: the daily rally: dates in Singapore time, the day's club, court, goal and seed, the streak, the 7-day row and the share line. `app/takraw/daily.tsx` and `daily.css` draw its card and result.
- Test hooks:
  - `window.__tk()` reads the game (its `daily` field is the daily being played: date, paid, club, court, goal and progress);
  - `window.__tkNow`, if set, stands in for `Date.now()` for the daily rally, so a test can fix the day and move across midnight;
  - `window.__tkBot` runs at the start of every sim step;
  - `window.__tk().drawn` holds the sprite keys, ball image and courtside props the last frame drew (`actors`, `ball`, `props`), and the snapshot's `look` and `sprs` give the kit look worn;
  - `?speed=N` (0.25–8) runs the clock faster.

## Tests

- `npm run test:takraw` runs `tests/takraw.mjs`, the rules suite: scoring, the serve, win by two, the cap, coins, story progress, the save loader (old saves load unchanged with the side pairs' `pairs` field), the kit shop (the ladder, the side pairs opening and bought in any order, free swaps, Reset), the side pairs' traits reaching the engine, a bot match in each new look drawing every pose in that look, drills passing and failing, and determinism. It then runs a quick bot sweep.
- `npm run bot:takraw` runs `tests/takraw-bot.mjs`, with eight seeds a club by default. It uses a human-like bot: reaction delay and position noise, a spike call some time after it reacts, block timing noise, and a late block against fakes. With touches automatic, position decides most points.
  - The casual bot beats the first six clubs.
  - The Geckos are close: on 09-12-2026, after the change to automatic touches, the casual bot won 6 of 8 against the Geckos and 4 of 8 against the season-two Geckos, who spike faster (0.5 s) and aim better (0.75) than in season one.
  - An idle player loses every match, scoring at most 10 from rival errors and balls hit straight at a player.

  The thresholds are enforced. With `--season2` it plays season two instead, with the same thresholds: the Geckos rematch must stay close. Season two plays each week at its story court (`--venue story`, the default there); `--venue home|voiddeck|hall` forces one. `--kit mid` gives the bot a mid-season kit (Asics, level 2 of each upgrade); the thresholds are only meant for the default fresh save. `--sunback 0..1` has the bot call that share of Dora's spikes as sunbacks. `--kit pro` is the end-game kit (Mizuno, level 3 of the first five upgrades, Tiger Balm, MILO and the headband at 1); `--shoes N` wears `SHOES[N]` on top of any kit, so each pair can be set against Mizuno. `tests/takraw-raga-bot.mjs --kit --shoes N` does the same in the circle.
- `tests/takraw-daily.mjs` (in `npm run test:takraw` and `npm test`) checks the daily: SG dates at 23:59:59 and 00:00:00 +08 and a UTC time either side, day arithmetic over months, years and a leap day, the same match for the same date and four pinned days, a year of days (every club 51 to 53 days, every court a third, every goal 25 or more, the Geckos exactly on Sundays, no high-set goal in the hall), a game to 11 with deuce and the cap at 13 (a quick match still to 21), the paid go's coins, practice paying nothing, the goal ticker, leaving and closing the page booking a loss, the streak (wins, a loss, a missed day, two plays a day, month and year rollover, pruning), a match across midnight booked on its first day, the same dice after other matches on the engine, and old saves loading with no daily field. `node tests/takraw-bot.mjs --daily` plays a daily a day from a fixed date (never today, so CI is stable; `--days`, `--from`): the casual bot must win at least 75% in 1.5 to 3.5 minutes of play and earn less a minute than in the league; idle must lose every one. `--quick` (14 days) runs in `npm test`.
- `node tests/e2e/takraw.mjs`, with `npm run dev` running, clicks every button and mode in muted Chromium. It also checks that text is readable and that fonts and images load. With a season-two save it picks the void deck in Quick match, calls sunbacks with `X` and waits for the crowd to clap and stand, then plays the hall. With a champion save it wears each pair of shoes in turn and checks that the shop shows each look, that Dora and Enzo are drawn in the look's sprites, that the competition ball and the owned 100PLUS, Tiger Balm and MILO appear, and that a replay keeps the look. With a champion's save that owns Mizuno it buys the Nanyang, Adidas and Vans, plays a rally in each and checks Dora and Enzo are drawn in its look, checks that every shoe card shows its speed and jump pips and trait with text that contrasts with the card, swaps back to Mizuno and Nanyang for free, and reloads with the pair still worn. On a fresh save it checks the side pairs are shown locked and that Mizuno opens the Nanyang.
- The Toa Payoh Open (17-12-2026): `tests/takraw-open.mjs` checks the draw over 120 leagues at six stages of the story, the schedule, the table, promotion, energy, pairs, the memory, broken saves, and the engine's lineup, booking, leaving and standing read. `tests/takraw-open-bot.mjs` plays whole leagues with chosen habits. A level 5 kit must win Community usually and World sometimes (20 to 60% of leagues), repeating must lose more return legs than with the memory off, switching must win clearly more, everything there is to buy must not make Community a walkover, and each division must pay less a minute than the story at the same stage. `--kit`, `--profile`, `--div`, `--stage`, `--modes` and `--o` try other settings without the gates.
- Doubles (17-12-2026): `tests/takraw-doubles.mjs` checks the draw, every club in every round, the second chance, broken saves, and whole matches in the engine: two a side, nobody touching it twice running, the kicker staying ours, no call or line naming what is hidden, the poses, the booking. `tests/takraw-doubles-bot.mjs` plays whole cups. A casual level 5 kit must win most early rounds and 20 to 60% of cups, a bot that never runs back to cover and one that repeats itself must do worse, a good player with everything bought must concede real points, and it must pay less a minute than the story. `--kit`, `--profile`, `--modes cover,stay`, `--same`, `--why` and `--o` try other settings without the gates.
- Captain's nights (17-12-2026): `tests/takraw-nights.mjs` checks the twelve rules, unlocks, the save, first to 7 with no deuce, the star paying once, leaving, Reset, and that every rule is called in the engine when broken. `tests/takraw-nights-bot.mjs` holds each night to its gates (play at least 70%, ignore at most 25%, coins a minute under the story's); `--quick` runs 12 tries in `npm test`.
- Seasons ten to fourteen (17-12-2026): `tests/takraw-late-bot.mjs` (in `npm run test:takraw`) holds each one to the same gates with kits a player can own: a light kit wins at least 40%, good varied play wins 85% but gives up at least a fifth of the points (15% in season ten), repeating gives up more than mixing, gold is not worse than level 5, and standing still loses.
- The home court and training levels 4 and 5 (13-12-2026): `tests/takraw.mjs` checks the prices, that nothing of it opens before the Herons are beaten, buying every level and no further, each effect (the lights 4% a level on every kind of spot at home and none on any away court, the stand only after a lost point and only at home, stacking with Tukae, the stall's 5% a level on a bot match, a quick match and the daily's paid go with the same point log, each training perk at levels 4 and 5, Lulu's error staying above 0 and Ah Boon's team staying slower), saves, clamping and Reset. Section 3c of the e2e opens a cup-won save, clicks every home court buy and Train 4 and 5 for all six teammates, checks every shop and team state readable, finds the lights, the stall and nine neighbours drawn on the home court and none of them on the void deck, and wins a quick match whose result names the stall's coins. `--stall N` on `tests/takraw-bot.mjs` plays with the stall owned and prints coins a minute a club. Determinism: the point logs, stats and coins of seasons 1 to 4 (fresh, mid and pro kits, the void deck, the hall, the sunback, five teammates), 21 dailies with two kits and 48 raga rounds were dumped before and after the change and are byte-identical.
- Season eight (13-12-2026): `tests/takraw.mjs` checks the SEA Games content (clubs, captains, venues, story, challenges, the call-up, the feint card and drill, Henning and the Oakleys), the unlock and the save fields and that Reset clears them, `markSea`, the feint drill passing (three feints) and failing (too early, too late, ↓ held), that no older club ever commits, a bot match that feints with its call, ticker and log, Henning's notebook, the challenge bonus and every new pose in a bot match. `node tests/e2e/takraw.mjs` section 19 plays the call-up and the feint card, the feint drill (by a first-timer bot tapping the arrow 0.3 s after the blocker commits), week one with the feint in a match and its ticker, the Expo hall and the National Stadium in Quick match, Henning picked and trained, the Oakleys bought, the locks before the King's Cup, the other captains and the final won to its finale.
- Season nine (13-12-2026): `tests/takraw.mjs` checks the Asian Games content (clubs, captains, venues, set styles with no new tricks, story naming each week's court and bench pair, challenges, the call-up, the bench card, the help line, Uncle Lim's sub calls with clips, the sub-in pose, Bima's perk, line and training, the ice box), the unlock, the bench picker (never the one on court, the swap, the mid-match lock), the save fields with clamping and Reset, `markAsia`, a bench never subbed playing exactly as no bench (with the ice box at 3, in a story week, a quick match and a SEA Games week), the sub once a set and from the next rally with the bench swap, the break sub counting for the next set and the set-two style, `S` only between points and the shoulder button any time, the guided first use, the ice box's levels, Lulu's clamp, Bima's meter, the challenge bonus and every new pose in a bot match with its bench plan. `node tests/e2e/takraw.mjs` section 20 plays the call-up and the bench card, picks, swaps and clears the bench, picks and trains Bima, buys the ice box, plays week one with the sub on `S` and the sub-in pose, the Sub button in the set break, the Nagoya hall and IG Arena in Quick match, the locks before the SEA Games, the other captains and the final won (subbing in each break) to its finale.
- The King's Cup gear (13-12-2026): `tests/takraw.mjs` checks the prices and the gold levels' items (not the tape), that nothing of it opens before the Elephants are beaten and that training stops at 5 until then, buying every level and no further with Lulu stopping at 5, each effect through the engine's helpers (the knee guards' gold levels adding dig reach but no spot, the ball, sleeves and 100PLUS by their steps, every teammate's levels 6 and 7 with Tupai's serves no more frequent and the 95% cap kept, `diveUp`, `late` and `meterGain` in a game to 21 and to 11, `netOdds`, `stuffBy`, the physio's reach on every kind but a dig), that the towel, gym, watch and physio change a played match, the bus paying 5% a level away and nothing at home with the same point log, on a quick match's result and as the daily's own line, saves, clamping and Reset. Section 3d of the e2e opens a World-Cup-won save (the bag and the clubhouse locked, training at 5) and a King's-Cup-won one, clicks every gold level, bag and clubhouse buy and Train 6 and 7 for every teammate, checks Lulu's button, the gold pips and every state readable, finds the bus parked on the home court and not on the void deck, and wins a quick match there whose result names the bus's coins. `--bus N` on `tests/takraw-bot.mjs` owns the bus, and `--kit=max` plays with every item at its top (the gold levels at 7, the tape at 5, the rest at 3, every teammate trained to 7 and Lulu to 5). Determinism: the point logs, stats and coins of seasons 1 to 7 (fresh, mid, pro and level-5 kits, the void deck, the hall, the sunback, every teammate), the daily with three kits and the raga with and without kit were dumped from main and after the change and are byte-identical.

  Maxed kit against the level-5 kit (`top5`: the end-game kit at 5, every other item at 3, every teammate trained to 5) and the mid kit, casual bot, 16 seeds a club (the max kit wins everything, as it should for a player who has bought it all; idle still loses every match with it, scoring at most 5):

  | Season | Club | Mid kit | Level-5 kit | Max kit |
  |---|---|---|---|---|
  | 5 | Junglefowl | 16/16, 21.0–8.4 | 16/16, 21.0–1.6 | 16/16, 21.0–0.9 |
  | 5 | Hawksbill Turtles | 15/16, 20.9–12.6 | 16/16, 21.0–1.6 | 16/16, 21.0–1.1 |
  | 5 | Leopard Cats | 13/16, 20.1–14.3 | 16/16, 21.0–2.8 | 16/16, 21.0–0.9 |
  | 5 | Peacocks | 9/16, 19.3–17.3 | 16/16, 21.0–2.3 | 16/16, 21.0–0.9 |
  | 6 | Tanuki | 15/16, 20.6–10.7 | 16/16, 21.0–2.6 | 16/16, 21.0–0.9 |
  | 6 | Red Pandas | 15/16, 20.7–11.8 | 16/16, 21.0–1.8 | 16/16, 21.0–1.3 |
  | 6 | Water Deer | 13/16, 20.8–16.1 | 16/16, 21.0–2.8 | 16/16, 21.0–1.2 |
  | 6 | Sun Bears | 10/16, 19.2–15.6 | 16/16, 21.0–2.2 | 16/16, 21.0–1.1 |
  | 7 | Hedgehogs | 16/16, 21.0–10.9 | 16/16, 21.0–2.1 | 16/16, 21.0–1.1 |
  | 7 | Snow Leopards | 14/16, 20.2–12.1 | 16/16, 21.0–2.3 | 16/16, 21.0–0.9 |
  | 7 | Persian Leopards | 14/16, 20.6–10.6 | 16/16, 21.0–2.4 | 16/16, 21.0–1.1 |
  | 7 | Elephants | 14/16, 20.6–14.9 | 16/16, 21.0–1.9 | 16/16, 21.0–1.2 |

Casual-bot means over 30 seeds, season one, at the port and on 11-12-2026 (after the move to automatic touches and the later rule changes; this branch leaves season one byte-identical):

| Club | Score, port | Wins, port | Score, 11-12-2026 | Wins, 11-12-2026 |
|---|---|---|---|---|
| Monitors | 21–4.7 | 30/30 | 21–4.7 | 30/30 |
| Otters | 21–6.8 | 30/30 | 21–6.5 | 30/30 |
| Macaques | 21–8.8 | 30/30 | 21–10.3 | 29/30 |
| Hornbills | 21–7.8 | 30/30 | 21–8.3 | 30/30 |
| Mousedeer | 21–7.7 | 30/30 | 20.9–10.9 | 29/30 |
| Pangolins | 21–8.7 | 30/30 | 20.9–9.6 | 29/30 |
| Geckos | 20.6–14.7 | 27/30 | 18.2–16.6 | 19/30 |

The prototype's baseline at the port was the same. The good bot won all 210 in season one and all 210 in season two on 11-12-2026 (the season-two Geckos at 21–8.0).

Season two, casual bot, eight seeds a club (09-12-2026): every club from the Monitors to the Pangolins won 8/8, conceding a mean of 5.6 to 10.6 points against 5.9 to 8.3 in season one. The Geckos rematch went 5/8 at 18.5–19.6, against 7/8 at 20.9–14.1 in season one. The good bot won all 56.

Season two's curve was tuned on 11-12-2026 (with the away courts in) so that the points conceded rise every week and the rematch is the hardest, without touching the thresholds or season one (whose bot logs are byte-identical). The changes, all in `S2`: Otters spike at the season-one pace (0.66 s, was 0.6) with fewer fakes (0.25) and digs (0.64); Macaques fake a little less (0.45); Hornbills spike faster (0.48 s) and aim better (0.62); Mousedeer drop short more (0.45) and aim better (0.65); Pangolins spike faster (0.46 s), aim better (0.8), read and stuff better (guess 0.62, stuff 0.85), move faster (4.2) and err less (0.04). Casual bot, 30 seeds a club, mean points conceded (wins):

| Week | Club | Fresh save, before | Fresh save, after | Mid kit, before | Mid kit, after |
|---|---|---|---|---|---|
| 1 | Monitors | 4.9 (30) | 4.9 (30) | 4.1 (30) | 4.1 (30) |
| 2 | Otters | 8.9 (30) | 7.7 (30) | 4.8 (30) | 4.5 (30) |
| 3 | Macaques, void deck | 10.0 (29) | 9.4 (30) | 5.2 (30) | 4.5 (30) |
| 4 | Hornbills | 9.5 (30) | 10.8 (30) | 5.1 (30) | 5.2 (30) |
| 5 | Mousedeer, hall | 11.3 (30) | 12.0 (27) | 5.9 (30) | 5.7 (30) |
| 6 | Pangolins | 6.0 (30) | 13.2 (26) | 4.6 (30) | 6.6 (30) |
| 7 | Geckos | 18.9 (14) | 18.9 (14) | 7.9 (30) | 7.9 (30) |

"Before" is the engine with the away courts and the sunback but the old numbers (the courts alone moved the Macaques from 8.2 to 10.0 conceded); "mid kit" is `--kit mid`. With a mid kit the curve is gentler, as it should be for a player who has spent their coins: it never falls, and only the Otters and the Macaques tie (4.5 each). With a mid kit the casual bot also wins every rematch, so `--kit mid` fails the Geckos threshold by design.

The cup was tuned on 11-12-2026 with `--season3 --kit mid`, since by the cup a player has won 14 weeks of coins; `--season3` alone is a fresh save, where the casual bot wins the quarter-final 10 of 16 and loses every semi-final and final. Those thresholds are enforced only with `--kit mid`: the casual bot must win the quarter-final 60–100% of the time, the semi-final 30–80% and the final 20–65%; the good bot must win 75% of each; and standing still must lose every round 0–2, never scoring more than 8 in a set. Mid kit, 32 seeds for the casual bot and 16 for the good bot:

| Round | Club | Casual wins | Casual sets | Challenge met (casual) | Good wins | Challenge met (good) | Casual match |
|---|---|---|---|---|---|---|---|
| Quarter-final | Wild Boars | 32/32 | 2.0–0.1 | 16 of 32 wins | 16/16 | 10 of 16 | 4.6 min |
| Semi-final | Colugos | 20/32 | 1.5–1.0 | 13 of 20 | 16/16 | 16 of 16 | 7.2 min |
| Final | Herons | 12/32 | 1.1–1.5 | 4 of 12 | 16/16 | 1 of 16 | 7.0 min |

Match length against a game to 21 with the same club, kit and bot (casual, mid kit, 24 seeds): the Wild Boars 4.69 min against 4.20 (1.12×), the Colugos 6.96 against 5.48 (1.27×), the Herons 7.05 against 5.51 (1.28×). With sets to 15 the same matches took 1.9 to 2 times as long. The good bot rarely plays the Herons' 20-touch rally, since it ends rallies fast; the casual bot reaches it in a third of its wins.

`tests/takraw.mjs` also checks the cup's data (no new rules, the intro's last line, the coins), plays a whole best of three by hand through the engine (11–0, the break, who serves each set, ten all up to 13, the cap at 13, the third set, match point, the result in sets, the margin over all sets), checks that league and quick matches stay single games, Tukae's lock (in the tab, `setMate`, `trainMate` and an old save naming him) and his perk, and has the bot play each cup club until every one of its 15 poses has been drawn, and Tukae's own. The e2e suite (section 12) wins the Geckos rematch and reads the invitation, checks the cup league and the locked semi-final, picks and trains Tukae, reads the quarter-final intro, plays the final at the stadium with the good bot (the TV bug, LIVE, *Set 1 of 3*, the set break and its banner, set two's serve, the replay wipe, the result in sets, the cup finale and back to the league), and picks the stadium and a cup club in Quick match.

The invitational was tuned on 12-12-2026 with `--season4 --kit mid`, like the cup. In season-four mode the bot also serves the kuda: after its toss it presses Space again 12 to 15 ticks (0.10–0.125 s, a human's reaction) after the gold ring shows, plus its usual timing noise, so some presses come early and give a normal serve. `--kuda 0` turns that off and `--kuda 0.5` serves it half the time; these draw from the bot's own dice only in season-four mode, so the other modes replay unchanged. The thresholds hold only with `--kit mid` and the kuda on: the casual bot must win week one 80–100% of the time, week two 60–100%, week three 50–100% and the final 20–80%; the good bot must win 75% of each week; and standing still must lose every week. On a fresh save with no kit the casual bot wins week one 4 of 8 and loses the rest, as with the cup. Mid kit, 32 seeds for the casual bot and 16 for the good bot:

| Week | Club | Casual, with the kuda | Casual, no kuda | Kuda serves a match (aces) | Challenge met (casual) | Good wins | Casual match |
|---|---|---|---|---|---|---|---|
| 1 | Tarsiers | 32/32, 21.0–7.1 | 31/32, 20.9–8.8 | 18.8 (6.3) | 32 of 32 | 16/16 | 4.0 min |
| 2 | Tigers | 30/32, 20.7–11.8 | 29/32, 20.7–14.8 | 19.0 (6.1) | 23 of 30 | 16/16 | 4.4 min |
| 3 | Orangutans, Kuching | 30/32, 20.8–14.4 | 21/32, 19.8–17.6 | 19.0 (6.8) | 0 of 30 (the bot never sets quick) | 16/16 | 4.7 min |
| Final | Siamese, Bangkok | 20/32, 18.5–16.1 | 11/32, 17.2–19.7 | 17.3 (5.8) | 14 of 20 | 16/16 | 4.8 min |

The kuda is worth about two to three points a match and, against the last two clubs, a third more wins; it was first set at 0.72 s and ×0.8, which made the final easier than the cup's, and eased to 0.74 s and ×0.85. Standing still: 0 of 8 in every week, scoring at most 3.

`tests/takraw.mjs` also checks season four's data (no new club rules, the courts, the coins, week one's kuda challenge), the unlock (closed until the Herons are beaten, then one week at a time), the save (old saves load with `kuda` and `kudaDrill` false; broken values ignored; Reset clears them), the kuda by hand (the gold ring dim, then open 0.7 s before the kick; Space on it serves a kuda with its pose and counts it; Space straight after the toss is too early and says so; no second Space is a normal serve; nothing before the cup is won; a lob cannot be one), the ticker teaching it once, a kuda ace counting as an ace too, the challenge and its 30 coins, the kuda drill (three kudas complete it, saved, no coins, Training still seven drills; an early press fails a try and says why) and the bot drawing every pose of each new club and a teammate's kuda. The e2e suite (section 13) now goes from the cup finale through the invitation and the kuda card to the league; section 15 seeds a save with the cup won, opens the invitational league, plays the kuda drill by hand (Menu on its card, Esc and Leave mid-drill, the drill to the end, Again, and back to the league), reads week one's cards and Mamag's portrait, serves a kuda in the match, checks the help line, opens Kuching and Bangkok in Quick match, wins the final in Bangkok with the good bot (the result's kuda row, then the finale), reads the other three captains' cards and the away intro cards, and wins the cup final once more to press *Try the kuda drill* on the kuda card.

### Shoe tuning

Each side pair against Mizuno, casual bot (human delay), 30 seeds a club, quick matches at home, Tupai, 11-12-2026: wins, mean score, and the stats each trait should move, per match over all 90 (perfect touches, our stuff blocks, kills, missed touches). Fresh save apart from the shoes:

| Shoes | S2 Geckos | S2 Pangolins | S1 Mousedeer | Perfect | Stuffs | Kills | Misses |
|---|---|---|---|---|---|---|---|
| Mizuno | 27/30, 20.5–14.2 | 27/30, 20.7–11.0 | 30/30, 21.0–8.6 | 24.8 | 4.17 | 9.4 | 7.4 |
| Nanyang | 24/30, 20.2–14.0 | 30/30, 21.0–9.1 | 30/30, 21.0–7.8 | 20.5 | 4.31 | 9.4 | 6.1 |
| Adidas | 25/30, 20.2–14.1 | 29/30, 20.8–10.4 | 30/30, 21.0–8.4 | 24.2 | 4.83 | 9.0 | 7.3 |
| Vans | 25/30, 19.9–14.2 | 30/30, 21.1–9.4 | 30/30, 21.0–8.3 | 22.1 | 2.99 | 10.7 | 6.7 |

With the kit a buyer has (`--kit mid` for the Nanyang, `--kit pro` for the end-game pairs) every pair wins all 90, so points conceded tell them apart:

| Shoes | Kit | S2 Geckos | S2 Pangolins | S1 Mousedeer |
|---|---|---|---|---|
| Mizuno | mid | 6.7 | 6.6 | 5.2 |
| Nanyang | mid | 7.0 | 6.4 | 5.3 |
| Mizuno | pro | 7.3 | 4.9 | 3.6 |
| Adidas | pro | 6.0 | 5.5 | 3.4 |
| Vans | pro | 7.0 | 4.6 | 3.3 |

So no pair is a must-buy and none is worse at everything: each is within a point or so of Mizuno, ahead somewhere and behind somewhere. The traits show where they should: Nanyang misses fewer balls (faster to the ring) but plays fewer perfect touches (so the Sepak meter fills slower); Adidas stuffs more blocks; Vans kills more. Candidates tried and dropped: speed 1.4 with a 20% smaller spot, a 0.15 to 0.3 m dig reach (weakest of all) and a 25% bigger perfect spot (too close to the ankle tape). With Kopi on court the Adidas block adds little (4.23 stuffs a match against Mizuno's 4.34 at the pro kit), since Kopi's block already nearly spans the gap between lanes; it is for players with another teammate, Tukae included: his perk is a bigger perfect spot after a lost point, not the block, so the Adidas block counts in full with him, and with the Nanyang his steadying and its smaller spot multiply. The pairs work the same in the cup's best-of-three matches (`tests/takraw.mjs` plays a cup quarter-final in each, with Tukae, and checks the look and the traits).

## Sepak raga circle

Added 11-12-2026. A side mode, the last button on the Takraw menu (**Sepak raga circle**): takraw's kampung ancestor at the void deck, with no net and no rivals. Six stand in a ring of radius 2.6 m (`RING_R`): Dora nearest the camera, seen from behind; Enzo on her right and the chosen teammate on her left, also from behind; the delivery rider, Uncle and Auntie facing us across the ring. Grandma, the twins and the cat watch from the back with their crowd poses. Engine in `lib/takraw-raga.ts` (seeded, fixed 1/120 s steps, no DOM), drawing in `lib/takraw-raga-scene.ts`, the card, result, scorebug and help line in `app/takraw/raga.tsx` and `raga.css`. The page swaps the match's loop, keys and HUD for the circle's while a round is on.

Rules, one new idea on top of the match's touch:

- **The touch is the match's.** A white ring marks where the ball comes down to Dora; standing in it when it lands plays the touch by itself, and the gold middle is a perfect touch. The same reach (0.66 m, 0.72 m with assist) and perfect spot (`PERF_R`, plus assist and ankle tape) as a match, and the same plant in the last 0.35 s.
- **The pass is the new idea.** After each touch the ball pops up over Dora for 1.1 s (`JUGGLE`) and labels show who she can pass to: `←` the teammate or `→` Enzo, a near pass worth 1, or `↑` Uncle across the ring, worth 3. Only an arrow pressed after the touch picks (one held from running in does not); a tap that goes down and up between two engine steps still counts. A picking arrow is spent until it is let go, so it never runs Dora off afterwards. No pick in time is a safe near pass, said on screen. The first three touches show *Pick a pass: ← ↑ →*.
- **The return.** A near pass comes back 0.55 to 1.1 m from Dora's spot after 1.4 s; a far one 0.95 to 1.75 m away after 1.1 s (`RETURN`). A third of passes go once round the ring to a neighbour before they come back. Every touch makes returns 1.2% faster (up to twice as fast) and land 1% further off (up to 90% further), so a round always ends (`rampOf`). Landings stay in Dora's zone (`ZONE`, x ±1.6 m, z −2.95 to −1.6 m), never far towards the camera, so the white ring stays on screen.
- **Combo.** Perfect touches in a row build a combo; every 4 (`COMBO_STEP`) add ×1 to the points, up to ×4. A good touch ends it. The rider and Auntie cheer each new multiplier (their painted `cheer` pose), and so do the watchers.
- **The drop.** A ball that lands outside the ring ends the round (*Just outside the ring* or *Too far from the ring*). The ring groans, and the result follows 1.6 s later.

Controls: arrows, `WASD` or the left stick run Dora; `←` `↑` `→` (or `A` `W` `D`, or the D-pad) pick the pass; Space does nothing here; `Esc`, `P` or Start pause. Pause offers Resume and Leave the circle.

Coins and save: a round pays `floor(sqrt(score) × 1.45 − 1)` coins into the match's own save (`takraw-save-1`), so they buy kit like match coins. Kept sublinear so no player earns faster than the slowest quick match (9.15 coins a minute for the casual match bot). The save gains an optional `raga` field (best score, touches and combo), read field by field by `parseSave` without a key bump; Reset clears it. The menu and the card show the best.

Tests:

- `npm run test:takraw-raga` (also part of `test:takraw` and `npm test`) runs `tests/takraw-raga.mjs`: every painting present, the touch matching the match's numbers, the pick (fresh arrows only, spent arrows, a quick tap between steps, the no-pick safe pass, WASD), near and far points, the combo, the drop, coins, the result and best, the save field and determinism. Then a quick bot sweep.
- `npm run bot:takraw-raga` runs `tests/takraw-raga-bot.mjs`, 30 seeds a profile. The human-like bot reacts 0.35 s late, aims with 0.25 m of position noise (it does not correct, so it is harsher than a player watching the ring), and picks a pass 0.2 to 0.5 s after the touch. Enforced: the casual median round lasts at least a minute; idle drops out in under 20 s with at most 2 coins; nobody earns faster than the slowest quick match.

Bot numbers, 30 seeds, 11-12-2026:

| Profile | Median round | Touches | Points | Coins a round | Coins a minute |
|---|---|---|---|---|---|
| Casual (30% far passes) | 144 s | 49.8 | 81.7 | 11.1 | 5.04 |
| Near passes only | 272 s | 105.7 | 106.8 | 12.2 | 2.84 |
| Far passes only | 126 s | 45.0 | 135.7 | 15.4 | 7.71 |
| Good (always far) | 168 s | 69.0 | 225.8 | 20.3 | 7.17 |
| Idle | 3 s | 0.4 | 0.4 | 0.1 | 1.39 |

With full kit (`--kit`: tape 5, the best shoes) the casual median is 164 s and the good bot earns 8.79 a minute, still under a quick match. About one casual round in fifteen drops before 10 touches (4 of 60 seeds); with the aim noise set to 0 none do (median 61 touches), so those early drops come from the bot's uncorrected aim, which a player watching the ring corrects.

- `node tests/e2e/takraw.mjs` section 12 plays the daily rally at a fixed time through `window.__tkNow`: the menu entry, the card and Back, the paid go with the goal on the scorebug and the burn warning on pause, the payout, the share line and Copy (the clipboard checked), a practice go that pays nothing, the card after it, midnight rolling over on the open card with no reload, a go left mid-match booked as a loss, and a go started before midnight booked on its first day.
- `node tests/e2e/takraw.mjs` sections 8 and 9 play the circle in the browser: the card, Back, Start, a keyboard bot passing `←`, `↑`, `→` and not picking, Esc, Resume, a pass and the drop on court, the result, the coins in the save and the side panel, Again, Leave the circle, the best on the menu after a reload, and a gamepad round (the D-pad to the menu entry, A, B, the stick held into a touch never picking, D-pad picks, Start pausing).
