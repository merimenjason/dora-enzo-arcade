# A Nice Quiet Hill

A town building game in ten days at `/nice-quiet-hill`. **This page gives away the surprise and the ending**; the menu card and the README do not.

## What happens

Dora wants a quiet hill for a small town. Enzo hangs up a bell. On the first ring the hill opens its eyes: it is the head of a giant, who stands up with the town on it and goes for a walk. Each day brings another land and usually another giant with a town of its own, and the evening shows who housed more folk. The walk leads to the blue mountains, which are not mountains either.

| Day | Land | What is new |
|---|---|---|
| 1 | A hill in the sun | houses, the first street, the bell |
| 2 | Through the meadows | the sneeze: tickle the nose, and the houses fly up and can change places; Bramble |
| 3 | Into the sea | waves over the front; Old Barnacle |
| 4 | The pepper wood | scratch him where it itches and he sneezes at once |
| 5 | The long night | dreams rise from quiet streets; loud houses wake him |
| 6 | Over the snow | ovens and kettles keep their neighbours open; Kettleback |
| 7 | The quarrel | stones: ring the bell in time and he heads them back |
| 8 | Somebody is looking | lit houses draw a picture for her |
| 9 | The great walk | friends on both sides; streets over a bridge, with a post at each bridge |
| 10 | The blue mountains | tie four friends together with a row up to each bridge, then ring |

## Rules

- **Streets.** Three certain kinds in a straight row, in any order. There are twelve, and each has a use: ready again sooner, more beds, sturdy, warm, silent, better paid. The names found are kept in the book.
- **Lanterns, folk and beds.** A house lights its lantern when it is ready. A street whose lanterns are all lit can be rung. Folk move in while the street has free beds; more floors and new streets bring more beds.
- **Winning a day.** House more folk than the neighbour before the evening. After a lost day the town stays and the number asked for gets smaller.
- **Presents.** Every evening offers a choice of presents, each with up to three steps, and says in numbers what it changes.
- **Dora and Enzo.** Dora builds, tickles and moves houses, all under the player's hand. Enzo walks round and rings streets by himself; on the last day he also rings the great bell when nobody has come to it for ten seconds.
- The game is saved every morning under a versioned key.
- **Goals.** On days 2 to 9 a bot that sees as little as a new player wins 43 to 75 % at the first try, and every day within two.

## Controls

| Hand | Does |
|---|---|
| Click a card, then a plot, or drag it there | builds, also in the place of another house |
| Click a house of the same kind with a card in the hand | one floor more |
| Build where nothing is gained or a street would break | needs a second click, and the box says why |
| Click the card again, right click, Esc or click an empty place | puts the card back |
| Drag a house | changes places while the town is in the air |
| Click a lit street with an empty hand | rings it |
| Click the nose | tickles |
| 1 to 6 | picks a card |
| Space | the big bell when it glows, or the sneeze |
| Esc | pause, when no card is in the hand |

## Tests

- `npm run test:hill`: the rules, and that the number shown before a move is the number that comes.
- `npm run bot:hill`: new, slow, casual, careless and good players on every day and over the whole walk.
- `npm run test:e2e:hill`: the page with a real mouse, in a muted browser without a window: days 1 to 3, days 4 to 10 (`PART=road`), the four friends of the last day by their signs alone, their arrival and the ending with the camera never near anybody's skin (`PART=ties`) and the picture (`PART=picture`, about ten minutes; `DAYS=7` for one day). The picture part checks that no two boxes overlap at three sizes and that every number picks the house it belongs to.
