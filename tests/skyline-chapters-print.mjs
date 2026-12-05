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
  'river casual on 1': '3ae050c29d4aa446:10414', 'river casual on 2': 'c02550512be08d3d:10490',
  'river casual off 1': '44c79e866743deff:11463', 'river casual off 2': '24b931954397a68a:11424',
  'river steady on 1': '496a339367488973:9044', 'river steady on 2': '670906856ac44927:8599',
  'river steady off 1': '4d557b63ac36e509:9665', 'river steady off 2': 'ed83f5c550b34571:9366',
  'kallang casual on 1': '5983297aaae0e801:3378', 'kallang casual on 2': 'f1e7a037165466c3:4167',
  'kallang casual off 1': 'f6bc205eda52524a:5535', 'kallang casual off 2': '11bcc89e40dfe942:6071',
  'kallang steady on 1': '0973235ec01558c0:3083', 'kallang steady on 2': 'eff393f9d1fed348:3084',
  'kallang steady off 1': '555134d034d1e68d:4217', 'kallang steady off 2': '70dafb0d86938d0f:4259',
  'gardens casual on 1': '7b0a29426c4fb8af:2972', 'gardens casual on 2': '5712fea0b997415d:2983',
  'gardens casual off 1': 'f6167b40e1575d00:3791', 'gardens casual off 2': 'b7df1408b4826b3c:3790',
  'gardens steady on 1': '3d9befe0db096f66:2877', 'gardens steady on 2': 'df60e887373e0763:2881',
  'gardens steady off 1': 'd0ecc9107227cbd5:3584', 'gardens steady off 2': '65b113937f5b5f4c:3592',
  'chinatown casual on 1': '49528427a62eb302:10674', 'chinatown casual on 2': '3cc673c4c3859e06:10641',
  'chinatown casual off 1': '922d1ae6bf203dd5:11605', 'chinatown casual off 2': 'b946575acdfef86f:11585',
  'chinatown steady on 1': '6f745f2f2ff15ff6:10472', 'chinatown steady on 2': 'b52c72361938e7d7:10444',
  'chinatown steady off 1': 'a099226556f24c4e:11347', 'chinatown steady off 2': '8de0aaac4cd2f56f:11315',
  'sentosa casual on 1': '54510e5ccfe70f47:8652', 'sentosa casual on 2': '66af6135c6f4ca7d:8568',
  'sentosa casual off 1': '19bf830d325c6c86:9469', 'sentosa casual off 2': '84719cee48702218:9525',
  'sentosa steady on 1': 'f5e24c458c0d96aa:7129', 'sentosa steady on 2': '66ddd3a2ba52c55b:6999',
  'sentosa steady off 1': 'b2e7bdafbe149d2b:7793', 'sentosa steady off 2': 'b813fe663dcbc61a:7814',
  'orchard casual on 1': '5e72a8433f97a931:8617', 'orchard casual on 2': '5c54dc948872869a:8701',
  'orchard casual off 1': 'c74a923251918ef8:8043', 'orchard casual off 2': '9b7c169c0bc90f3d:8059',
  'orchard steady on 1': 'a26e7831fcaccfd8:7261', 'orchard steady on 2': '5e70e2f1d3cbfa10:7570',
  'orchard steady off 1': '5035c76065e067f1:7095', 'orchard steady off 2': '20760d32bdf22b68:7130',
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
