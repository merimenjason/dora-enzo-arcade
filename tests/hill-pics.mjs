// A Nice Quiet Hill: paints the small pictures on the cards again, from the houses, presents and visitors as they are in the game.
// Only wanted when one of those has changed. Needs the dev server: BASE=http://localhost:3114 node tests/hill-pics.mjs
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const b = await chromium.launch({ channel: 'chromium', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu'] }),
  p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
await p.goto((process.env.BASE ?? 'http://localhost:3114') + '/nice-quiet-hill');
await p.waitForSelector('[data-ready="true"]', { timeout: 90000 });
const all = await p.evaluate(async () => {
  const { thumbs, gifts, face } = await import('/lib/hill-thumbs.ts'),
    { S } = window.__hill,
    { ink, canvas, H, sky, fill, fresh } = S.parts,
    [w, h] = S.size(),
    out = {};
  (await thumbs(ink, canvas, w / h, H)).forEach((u, i) => (out['house-' + i] = u));
  for (const [id, u] of Object.entries(await gifts(ink, canvas, w / h, H))) out[id] = u;
  for (const n of ['bramble', 'barnacle', 'kettle', 'she']) {
    await S.foe(n);
    // a body has to be drawn once before it can sit for a picture
    await new Promise((r) => setTimeout(r, 500));
    out['face-' + n] = await face(ink, canvas, S.S, sky, fill, n, S.foes[n], w / h, fresh);
  }
  return out;
});
for (const [k, u] of Object.entries(all)) await writeFile(new URL(`../public/art/hill/pics/${k}.webp`, import.meta.url), Buffer.from(u.split(',')[1], 'base64'));
console.log(Object.keys(all).length, 'pictures:', Object.keys(all).join(' '));
await b.close();
