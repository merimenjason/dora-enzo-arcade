// Skyline Guardians: the chapters' fingerprint (chapters 2 to 9; chapter 1's is tests/skyline-print.mjs, never retaken).
// Each chapter with stages is played by the casual and steady bots, help on and off, seeds 1 and 2, and every event is
// hashed. A chapter packet adds its rows to PRINTS when its chapter plays (run with --print to see them); after that a
// change to its play shows here. A chapter with no stages yet (a stub) is skipped. Runs against .checks/.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { MINDS } from '../.checks/skyline-ai.js';
import { playChapter } from '../.checks/skyline-story.js';
import { CHAPTERS } from '../.checks/skyline-chapters.js';

/** '<chapter id> <mind> <on|off> <seed>': the hash of its events and its ticks */
const PRINTS = {
  'river casual on 1': 'bf15b9d4892016d1:10414', 'river casual on 2': 'a269c8cc3901f1a8:10490',
  'river casual off 1': '2384d1da6b92f140:11463', 'river casual off 2': '56ad99f422e450fd:11424',
  'river steady on 1': '0bd659dd18754021:9044', 'river steady on 2': 'd32388c2cfe25fa2:8599',
  'river steady off 1': 'b88e83ead9b5e46d:9665', 'river steady off 2': 'e749a6d119c4c0d5:9366',
  'kallang casual on 1': '1a036a6ac93d4c35:3378', 'kallang casual on 2': '5f21e8fd1a40f41f:4167',
  'kallang casual off 1': 'beb4d77d964e717c:5535', 'kallang casual off 2': '1847c2c211d70d9d:6071',
  'kallang steady on 1': 'cc4470afc39650b6:3083', 'kallang steady on 2': 'c4eb5e381f322370:3084',
  'kallang steady off 1': '79b4d9dd21a44097:4217', 'kallang steady off 2': '770e7ab24291c998:4259',
  'gardens casual on 1': 'f5d3181e3a52a4e4:2972', 'gardens casual on 2': 'ef92802bfb1d8f1a:2983',
  'gardens casual off 1': '1c99ff1c451280cf:3791', 'gardens casual off 2': '6a00112bdb969597:3790',
  'gardens steady on 1': '46bc9bc43a45a66e:2877', 'gardens steady on 2': '1c24323d38d340c5:2881',
  'gardens steady off 1': 'e983ffdb3ec42e79:3584', 'gardens steady off 2': 'f08c4b406bff1277:3592',
  'chinatown casual on 1': '49528427a62eb302:10674', 'chinatown casual on 2': '3cc673c4c3859e06:10641',
  'chinatown casual off 1': '922d1ae6bf203dd5:11605', 'chinatown casual off 2': 'b946575acdfef86f:11585',
  'chinatown steady on 1': '6f745f2f2ff15ff6:10472', 'chinatown steady on 2': 'b52c72361938e7d7:10444',
  'chinatown steady off 1': 'a099226556f24c4e:11347', 'chinatown steady off 2': '8de0aaac4cd2f56f:11315',
  'sentosa casual on 1': 'cb4d18745497d294:8652', 'sentosa casual on 2': '869a7b3ea382c834:8568',
  'sentosa casual off 1': '9c574b209175955e:9469', 'sentosa casual off 2': '0a1ea38d95ef7acf:9525',
  'sentosa steady on 1': 'b6f29be64a410b35:7129', 'sentosa steady on 2': 'cd560292693a406c:6999',
  'sentosa steady off 1': '316dd3707f0bddcd:7793', 'sentosa steady off 2': '09e5800bc4819c9c:7814',
  'orchard casual on 1': '9cc54483e0d1fa1a:8617', 'orchard casual on 2': 'fe94560e31ee5217:8701',
  'orchard casual off 1': '82eea86fa57e912a:8043', 'orchard casual off 2': '728601628e8c6c1a:8059',
  'orchard steady on 1': 'e40a40ec261318a7:7261', 'orchard steady on 2': 'a1d50a34ea3eaf5a:7570',
  'orchard steady off 1': 'b058b9f7087077d7:7095', 'orchard steady off 2': '98742f7149020c9c:7130',
  'changi casual on 1': '43d1dcec67467548:4478', 'changi casual on 2': '0ac9ba4ecbf4c9ed:4641',
  'changi casual off 1': '2e18b998922f5f2e:6454', 'changi casual off 2': 'b39aa21ca531945a:6777',
  'changi steady on 1': 'd826f31ecc3aba49:3498', 'changi steady on 2': 'da42958dcd439c2d:3496',
  'changi steady off 1': 'a3254a2741bbad8b:4720', 'changi steady off 2': '75370fe7c611de15:4936',
  'rochor casual on 1': '27d6267d80d57da7:10264', 'rochor casual on 2': '2bacd1b5457c5c98:10296',
  'rochor casual off 1': 'cbc1379e61fb2d7c:10748', 'rochor casual off 2': 'a4c4d1d3cf8ebd58:10809',
  'rochor steady on 1': '4d5f36f73dfea6fb:9508', 'rochor steady on 2': 'a8a3c810dc816a7c:9510',
  'rochor steady off 1': '76a8a3176d06c01d:9885', 'rochor steady off 2': '0d2b8cef4bf57124:9944',
};
const out = {}, print = process.argv.includes('--print');
for (const c of CHAPTERS) {
  if (!c.stages.length) continue;
  for (const mind of ['casual', 'steady']) for (const assist of [true, false]) for (const seed of [1, 2]) {
    const r = playChapter(c, MINDS[mind], seed, { assist }), k = `${c.id} ${mind} ${assist ? 'on' : 'off'} ${seed}`;
    out[k] = `${createHash('sha256').update(JSON.stringify(r.events)).digest('hex').slice(0, 16)}:${r.ticks}`;
    if (!print) assert.ok(k in PRINTS && PRINTS[k] === out[k], `${k}: ${k in PRINTS ? `moved (${PRINTS[k]} is now ${out[k]})` : `no fingerprint yet (${out[k]}): add it to PRINTS`}`);
  }
}
if (print) console.log(JSON.stringify(out, null, 1));
else console.log(`skyline chapters fingerprint: ${Object.keys(out).length ? `${Object.keys(out).length} runs unchanged` : 'no chapter has stages yet'}`);
