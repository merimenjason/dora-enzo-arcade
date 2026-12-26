# Slipper Squad

An online co-op run-and-gun for one to four phones, set in a Singapore void deck. It lives at https://ss.huatah.lol as its own Cloudflare Worker, separate from the arcade.

Tissue-packet robots have choped every seat, and four reservists in slippers want them back. Four heroes always play: any spot without a person is played by a helper, and a friend who joins takes over one of them, even half way through.

## How it fits together

- `public/` is the whole game, plain scripts with no build step. `sim.js` holds the rules, `level.js` the stage, `view.js` the picture (and the guessing ahead that makes your own hero answer at once), `room.js` one room, `net.js` the ways to play, `app.js` the screens.
- `server/index.js` is the online part. `POST /new` hands out a code word such as Kaya Tiger, and `/ws/<code>` joins that room. Each code word is one Durable Object, asked to sit in Southeast Asia, which runs the game 30 times a second and sends 15 frames a second. A room closes itself after ten idle minutes, takes at most eight phones, and accepts only this site's own pages.
- The QR code is the address with the code word on the end, so a phone's camera opens the right room.

## Run and check it

```sh
npm ci
npm run dev          # http://localhost:8799
npm test             # pretend players through the whole stage, then the real page's buttons
npm run test:rooms   # with `npm run dev` running: the room server's edges, then four phones on a slow line
```

## Deploying

`.github/workflows/slipper-squad.yml` checks every change in this folder and, on `main`, deploys it with the arcade's own Cloudflare secrets. The Worker is uploaded first and the address attached second. If the token isn't allowed to touch the `huatah.lol` zone, the run says so: add the address once in the Cloudflare dashboard under the `slipper-squad` Worker, **Settings > Domains & Routes > Add > Custom Domain**. A deploy cuts off games in progress for a moment.

QR code: qrcode-generator (MIT). Fonts: Bungee and Rubik (SIL Open Font License).
