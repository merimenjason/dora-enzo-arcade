# Matchbox

Singapore, 1973. Dora catches a jumping spider in the pandan, keeps him in a matchbox and matches him on a leaf against the other kampong children's spiders. Nobody is hurt: the loser is flipped on his back, or bounces on his own silk.

Compile the engine, then run its tests:

```
npx tsc lib/matchbox-game.ts --target es2022 --module es2022 --moduleResolution bundler --outDir .checks --skipLibCheck --strict
node tests/matchbox.mjs
```

- `node tests/matchbox-bot.mjs` prints the balance table (a few minutes).
- `node tests/e2e/matchbox.mjs` plays it in a muted browser. It needs `npm run dev` running (or `BASE_URL`); `SHOTS=<folder>` keeps pictures.
- `node tests/matchbox-live.mjs` plays all five rivals in real time by somebody who sees only Enzo's bubble, 450 ms late. Run it after any change to timing or calls: it caught calls that the unit test passed.
- `.checks/` is build output. Do not commit it.

Status, 29-12-2026: round A4 rules, after the third blind play, with the second art pass. Eleven short voice clips.

## The rules

One verb, Space. Tap for a poke, hold until the ring turns gold for a big jump. Arrows or WASD walk; standing still raises your front legs. A flip is one matchstick, and shoving him off the edge afterwards is one more. Rivals play to 5, 6, 6, 7 and 8 (`need`).

| He is | How it looks | Poke | Big jump | Left alone |
| --- | --- | --- | --- | --- |
| About to jump | Down low, rump right up and wagging, a purr | Flips him | Sails over him, you land dizzy | He flips you |
| Faking | Down low, tail pressed flat and still, no purr | Parried, you are dizzy | Sails over him | His legs go up, or it turns real |
| Blocking | Up tall, both front legs high | Bounces, you are dizzy | Flips him | Drops into a crouch |
| About to poke | Leaning right back, one leg drawn over his head | Clash, and you are dizzy longer | Risky | He pokes: blocked if you stand still, and then he is dizzy |
| Walking | All feet down | Nudges him, you spring back | He runs under it, you are dizzy | He picks a pose |
| Dizzy | Up on wobbly legs, reeling, stars round the head | Flips him | Flips him | Gets over it |
| On his back | Legs in the air; rocking, with an orange ring, for the last half second | Shoves him | Shoves him | Scrambles for the middle, then gets up |
| Puffed out | Flat, legs wide, panting | Flips him | Flips him | Gets his breath back |

- **Every pose ends in an attack.** A rival attacks in strings (`Str`, for example poke, poke, crouch). A blocked poke leaves him dizzy only when it was the last of the string.
- **The shove is a contest.** On his back he works his way in. Walking only leans on him; a poke shoves, once he has stopped sliding. From near the rim one is enough. About one flip in six goes over (test-held between 12% and 40%). Rivals do the same to you, the more so the better you read, and a poke you block still drives you back. **One fall is one stick:** whoever went over hops back and both start again from their marks.
- **Wild pokes tire you**, a bar under your spider shows how much, and he waits while you flail. Shoving somebody on his back never counts. Mashing beats Tiger, the first match, and nobody else.
- **Always side on.** `lane()` keeps the pair apart across the screen with the rival a little further off, and the camera only slides. Left is always left.
- **The mee man.** After 100 seconds (160 against Raja) his bamboo knocks and 20 seconds later most sticks wins. Hardly any bout gets there.
- **The fly.** A fed spider rolls out of the first flip against him. A loss brings one. The button is hidden until there is a fly.

## The slice

| Match | Rival | Body and temper | One new thing |
| --- | --- | --- | --- |
| 1 | Ah Boon's Tiger | round, bouncy, in a hurry | poke the crouch |
| 2 | Siti's Permata | slim, upright, proud (she) | jump on the raised legs |
| 3 | Meng's Dragon | all legs, yellow and black, thinks he is in a movie | stand still and block, then poke |
| 4 | Swee Lan's Wayang | big painted face, half of it acting (she) | the fake |
| 5 | Muthu's Raja | big, thick-legged, heavy | everything, first to eight |

A lesson is played, not read: the rival shows it first and slowly, Enzo calls it, the first mistake is forgiven, and it ends when you have done it (or after four goes).

### Raja's tempers

He turns twice in every bout, when either side reaches three sticks and again at six (`TEMPERS`). Each time he goes back to his mark, drums, and stamps so hard that the whole leaf jumps and you are pushed back.

1. The king waits and answers.
2. Cross: bristling and hot, hopping from foot to foot, he comes at you poke after poke and drives you to the edge.
3. Quiet: cold and swaying, eyes narrowed, and now he pretends.

After Raja his cousin joins and five more matches make you champion of Chai Chee, then it is a streak. Everybody has learnt a trick you have not seen (`TRICKS`: Tiger pretends, Permata pokes from raised legs, Dragon pokes four times, Wayang pretends twice, Raja starts cross), and each match is in a new place: on a matchbox lid (small), in the rain (slippery), before a crowd (the edge pays two), at dusk (Enzo cannot see to call). `RUN` holds the order.

## Enzo never gives losing advice

`coachStep` in the rules decides every call. It makes one only if someone who starts to obey 450 ms (`SLOW`) later still wins by it, with `HAND` on top for the screen and the key itself, and drops it on the tick the pose ends or it is too late. While Enzo is still calling crouches for you they are never too short to call (`helped`, `leastCrouch`). A fake is named only in its lesson; after that it is yours to spot. "Shove" is said only if there is time to walk up. The page only puts words to it, and keeps Enzo silent while a big word covers his place. The unit test obeys about 38,000 calls, against every rival, training level, twist and kind of spider, and none may lose; and doing nothing but what he says wins every story bout, however sharp the rival has become. **Do not write a line that says what to do now anywhere else**; a remark (`once`, `remark`) may only explain what has just happened.

He calls a pose until you have read it rightly three times, then says he will keep quiet. He comes back to it when you are two sticks down, after a loss, or after two mistakes in the bout.

## Balance

**He meets you where you are.** `Bout.heat` (0 to 1) rises when you read a pose, more so when you do it quickly and without Enzo, and falls when you are flipped, bounced or bang heads. The score leans on it too (`heatOf`). It sets how long poses and waits last, how often a mistake is answered, how long strings and fakes are, and how hard he shoves. It starts from `Save.skill`, which carries it from bout to bout, and is lower after a loss. Nothing on the screen mentions it. Two people going at the same moment again and again (a clash) also eases him off, or they would do it all morning.

`tests/matchbox-bot.mjs` has the players. `person` reads a share of the poses rightly, 300 or 450 ms late, with noise and lapses, and hears Enzo when he calls. First try of each story match, 200 stories each, with the average final score:

| Reads | Tiger | Permata | Dragon | Wayang | Raja |
| --- | --- | --- | --- | --- | --- |
| 97% right, 300 ms | 100%, 5.0–0.1 | 100%, 6.0–1.5 | 97%, 6.0–2.7 | 99%, 7.0–3.8 | 91%, 7.9–5.6 |
| 88% right, 300 ms | 100%, 5.0–0.3 | 100%, 6.0–1.7 | 94%, 5.9–3.1 | 91%, 6.9–4.5 | 86%, 7.7–5.8 |
| 75% right, 300 ms | 100%, 5.0–0.7 | 97%, 6.0–2.2 | 87%, 5.8–3.4 | 80%, 6.6–4.9 | 57%, 6.9–6.7 |
| 75% right, 450 ms | 98%, 5.0–1.0 | 98%, 6.0–2.1 | 89%, 5.8–2.9 | 85%, 6.7–3.5 | 71%, 7.2–6.0 |
| 65% right, 450 ms | 96%, 5.0–1.2 | 96%, 5.9–2.5 | 82%, 5.7–3.3 | 82%, 6.6–4.4 | 62%, 7.1–6.4 |

Tiger and Permata end wide because Enzo is calling them and the rival is held back while you learn. The bots read state directly, so confirm by hand play. `tests/matchbox.mjs` holds the bands.

## Pictures

Every painting is by Codex, all from the one style frame, cut and shrunk into `public/matchbox/`: the kampong yard by day and at dusk (the same yard, twice), the pandan, two leaves, the floor, a matchbox lid, three labels, the striking strip, the leaf bedding, the matches of the score, and seven children with three moods each (calm, happy, gasp, side by side in one file). No lettering is painted: names are drawn by the page.

- **Light.** One low sun behind the leaf. `LIGHT` in `lib/matchbox-look.ts` holds the sun, sky and ground colours; `light()` in the scene sets them for day, dusk and the softer light of the matchboxes and the pandan. The spiders, their eyes and the drops are shaded from those numbers and a painted world (`paintWorld`), not from three's lights, so both renderers draw the same picture.
- **Spiders** are live 3D. Under a short, close coat is a dark shell of tiny tilted scales whose colour turns with the angle; `gem` in `SKINS` gives each spider a stone of its own (hers copper and gold, Permata teal to green to blue, Tiger amber, Dragon yellow gold, Wayang amethyst, Raja ruby). The long pale hairs grow only where the body turns away from you, so they draw the outline and never hide a pose.
- **Outlines.** When shape or hair changes, compare outlines again: every pair of poses should differ by a fifth of their area or more.
- **The leaf.** Half of each leaf is painted and the other half is its mirror. Drops lie on every leaf (not the matchbox lid) and mean nothing; a landing, a flip or a stamp shakes them loose. The slippery leaf has more than twice as many, a stronger shine and its own line at the top. The blurred leaf along the bottom sinks away from any foot that comes near it (`drawAir`).
- **The children** are paintings on a soft sheet that `live()` pulls about: they look at whichever spider did something last, blink, flick an ear, lean, and hold their breath while a jump or a poke is wound up. `RIG` in `lib/matchbox-faces.ts` says where the eyes, ears and neck are in each painting: measure them again if one is repainted. `facesAt()` gives the faces on the screen, and the browser suite checks that no score or button covers one, for all five owners at 1280x800 and 1920x1080.
- **The score** is the matches themselves, in a narrow drawer with the spider's name on it. A stick won is a stick burning.
- **Sharp screens.** The picture is drawn at up to twice the window's size on WebGPU and 1.5 times on WebGL 2.

## Voices

`public/matchbox/voice/` has six of Enzo's calls (poke, jump, still, go, push, wait) and each owner's first boast. They were made with Gemini text to speech from its stock voices; its safety rules refuse designed voices of children, so these are bright adult voices playing cartoon animals. The bubble always has the full words.

- A call is spoken on the tick its bubble appears and is cut when the bubble goes (`voice` in `sound.ts`), so it cannot outlast the pose. A call whose clip has not loaded is skipped, never played late.
- The calls name no "he" or "she" and stay true for every rival. "Let go!" has no voice: the gold ring has its own sound.
- Directions for the reader go in the request's `speech_metadata.style`, never in the text, or they are read out. Transcribe every take: "Poke now" came back as "Hold now", which would be a wrong order, and "Shove!" as nothing at all, which is why Enzo says push.

## Changes from the spec

- Sticks, with a flip and then the edge worth one each and a climb back, in place of "three flips or the edge wins".
- A big jump passes over a crouch, so holding is not an answer to everything.
- Missing leaves you dizzy, and dizzy is open to anything.
- The camera never turns during a bout.
- Drops of water are on the ketapang and keladi leaves, for looks (none on the matchbox lid). Only "Wet leaf" at the top means slippery.

## Where things are

- `lib/matchbox-game.ts`: rules, rivals, the catch, the save (`matchbox-v2`). 60 ticks, seeded, no DOM.
- `lib/matchbox-spider.ts`: the spider, legs by two-bone IK, poses, where the hair goes.
- `lib/matchbox-look.ts`: how shell, hair, eyes and water take the light.
- `lib/matchbox-scene.ts`: leaf, camera, effects, tray. `lib/matchbox-faces.ts`: who the children are, the order of their moods and where their features are.
- `app/matchbox/`: page, styles, and `sound.ts` (all sound is generated).
- `window.__matchbox()` gives `bout`, `hunt`, `save`, `scene`, `manual`, `step(n, input)`, `load(save)`, `start()`.
