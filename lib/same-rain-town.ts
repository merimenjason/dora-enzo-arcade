// Same Rain's street directory: which building stands where along Geylang Serai tonight, and what its sign says. Twenty
// painted shopfronts are dealt out in one fixed round, broken up by buildings there is only one of, so that no front
// comes round again for a hundred metres, about two stages (tests/same-rain.mjs checks it). No drawing here, and no DOM.
export const PINK = '#ff3f8e', CYAN = '#32e6ff', AMBER = '#ffb52e', GREEN = '#7bff8a', RED = '#ff5a4a';
/** stretches without shopfronts: the mural's flat, the worksite, the canal, the park at the bus stop */
export const OPEN: readonly (readonly [number, number])[] = [[24, 41], [78, 96.5], [107.5, 122.5], [325, 356], [370, 400]];
export interface Landmark { sheet: string; name: string; x: number; z: number; /** metres wide */ w: number; /** the stretch of street it takes from the shops */ from: number; to: number; /** its sign, and that sign's middle, foot to middle, width and height */ sign?: string; c?: string; sx?: number; sy?: number; sw?: number; sh?: number; /** its painted lamps: across, up */ bulbs: readonly (readonly [number, number])[]; bulb: number }
export const LANDMARKS: readonly Landmark[] = [
  { sheet: 'landmarks2', name: 'temple', x: 48.4, z: -7.9, w: 10.6, from: 40, to: 54, bulbs: [[-3.06, 3.2], [-1.46, 3.2], [1.68, 3.2], [3.3, 3.2]], bulb: 0xff6040 },
  { sheet: 'landmarks', name: 'corner', x: 101.1, z: -7.6, w: 11.4, from: 95, to: 108, sign: 'KOPITIAM', c: AMBER, sx: -1.2, sy: 2.24, sw: 2.9, sh: 0.56, bulbs: [[-4, 1.65], [-0.55, 1.65], [1.75, 1.65], [3.25, 1.65]], bulb: 0xffa850 },
  { sheet: 'landmarks', name: 'cinema', x: 155.3, z: -7.8, w: 11.6, from: 148, to: 162, sign: 'GALAXY', c: PINK, sx: 0, sy: 3.88, sw: 4.6, sh: 1.3, bulbs: [[-3.7, 2.42], [-2.4, 2.42], [-1.2, 2.42], [0, 2.42], [1.2, 2.42], [2.4, 2.42], [3.7, 2.42], [0, 1.8]], bulb: 0xffc070 },
  { sheet: 'landmarks', name: 'market', x: 185.9, z: -8.6, w: 24, from: 172, to: 198, sign: 'GEYLANG SERAI', c: RED, sx: 1.4, sy: 4, sw: 5.8, sh: 0.86, bulbs: [[-9.9, 1.45], [-8, 1.45], [-5.2, 1.45], [-2.9, 1.45], [0, 1.45], [2.8, 1.45], [5.2, 1.45], [8, 1.45], [9.9, 1.45]], bulb: 0xffa850 },
  { sheet: 'landmarks2', name: 'fruits', x: 221.7, z: -7.7, w: 11, from: 214, to: 228, sign: 'DURIAN · 24 JAM', c: AMBER, sx: 0, sy: 5.12, sw: 6.6, sh: 0.86, bulbs: [[-3.7, 3.15], [-2.6, 3.15], [3, 3.15], [4, 3.15]], bulb: 0xffb050 },
  { sheet: 'landmarks2', name: 'block', x: 309.4, z: -8.2, w: 21, from: 297.4, to: 320.4, bulbs: [[-7.2, 2.25], [-1.6, 2.25], [4.3, 2.25], [9.6, 2.25], [-7.7, 4.9], [-1.6, 4.9], [4.3, 4.9], [9.6, 4.9]], bulb: 0xdfeaff },
];
/** how high the painted sign board is on each front, and where its painted lamps hang */
export const BOARD: readonly number[] = [3.7, 3.69, 4.12, 4.12, 3.63, 3.62, 4, 4.01, 3.93, 3.92, 3.94, 3.95, 3.74, 3.74, 4.05, 4.08, 3.91, 3.9, 4.09, 4.09];
export const BULBS: readonly (readonly (readonly [number, number])[])[] = [[[-0.86, 2.4], [1.56, 2.4]], [[-0.92, 2.4], [0.92, 2.4]], [[-0.1, 2.9]], [[0.2, 2.9], [0, 5.6]], [[0.2, 2.4]], [[-0.68, 2.46], [1.58, 2.46]], [[0.57, 2.7]], [[-1.2, 2.43], [1.3, 2.43]], [[-1.4, 2.4], [1.48, 2.4]], [[0.88, 2.68]], [[0.18, 2.75]], [[0, 2.85]],
  [[-0.43, 2.6], [1.62, 2.52]], [[-1, 2.64], [1.66, 2.76]], [[-1.17, 3.15], [1.48, 3.15]], [[-1.37, 3.1], [1.5, 3.1]], [[0.23, 2.9]], [[0.25, 2.9]], [[0.14, 3.14], [1.17, 2.42]], [[0.08, 3.14]]];
export const front = (shop: number): [string, string] => [`shops-${'bcdef'[Math.floor(shop / 4)]}`, `shop${shop}`];
/** the twenty fronts: what each sells, under three names in turn; an empty name is a shop that has shut for the night, its tube dark */
const NAMES: readonly (readonly [string, readonly [string, string, string]])[] = [
  [PINK, ['Kedai Kopi Sri Geylang', 'KEDAI KOPI', 'Teh Tarik']], [CYAN, ['Kedai Runcit', 'BERAS · GULA', 'Rempah Ratus']], [AMBER, ['TUKANG JAHIT', 'Baju Kurung', 'Butik Melati']], [CYAN, ['Mama Shop', '24 JAM', 'Kedai Buku']],
  [AMBER, ['EMAS', 'Kedai Emas', 'Jam & Emas']], [RED, ['Haig Road Putu Piring', 'Kueh Lapis', 'Ondeh-Ondeh']], [PINK, ['Kain Batik', 'Tudung · Kain', 'Songket']], [GREEN, ['GUNTING RAMBUT', 'Barber', 'Salon Seri']],
  [GREEN, ['Sinseh', 'KEDAI UBAT', 'Jamu']], [CYAN, ['Basikal', 'Repair', 'Kunci · Kasut']], [RED, ['NASI PADANG', 'SATAY', 'Nasi Lemak']], [AMBER, ['', 'JOO CHIAT ROAD', '']],
  [AMBER, ['FROG PORRIDGE', 'Claypot Rice', 'Bubur']], [PINK, ['Kedai Bunga', 'Bunga Melur', 'ORKID']], [GREEN, ['Ikan Hias', 'AQUARIUM', 'Guppy']], [CYAN, ['FOTO STUDIO', 'Passport Photo', 'Kamera']],
  [RED, ['Kedai Mainan', 'TOYS', 'Wau']], [AMBER, ['ROTI', 'Kek & Roti', 'Kedai Roti']], [PINK, ['RADIO · TV', 'Piring Hitam', 'Repair Radio']], [CYAN, ['DOBI', 'Laundry', 'Dry Cleaning']],
];
const ROUND = [2, 9, 5, 13, 8, 10, 12, 1, 0, 14, 4, 6, 15, 16, 7, 17, 3, 18, 19, 11];
export interface Bay { x: number; shop: number; sign: string; c: string }
export const BAY = 6;
/** every shopfront, left to right */
export const BAYS: readonly Bay[] = (() => {
  const out: Bay[] = [], used = NAMES.map(() => 0);
  for (let x = -25; x < 420; x += BAY) { if (OPEN.some(([a, b]) => x > a && x < b) || LANDMARKS.some((l) => x > l.from && x < l.to)) continue; const shop = ROUND[out.length % ROUND.length], [c, names] = NAMES[shop]; out.push({ x, shop, c, sign: names[used[shop]++ % 3] }); }
  return out;
})();
/** where a pole may stand and hide nobody's name: between two shops, or clear of a landmark's sign. The nearest such place */
export const clearOf = (x: number) => {
  const spots = BAYS.flatMap((b) => [b.x - BAY / 2, b.x + BAY / 2]).filter((q) => !LANDMARKS.some((l) => Math.abs(q - l.x - (l.sx ?? 0)) < (l.sw ?? 0) / 2 + 0.8)); if (OPEN.some(([a, b]) => x > a + 1 && x < b - 1)) return x;
  const near = spots.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a)), l = LANDMARKS.find((q) => Math.abs(q.x + (q.sx ?? 0) - x) < (q.sw ?? 0) / 2 + 1.2); if (Math.abs(near - x) < 3.2) return near;
  return l ? l.x + (l.sx ?? 0) + (x < l.x + (l.sx ?? 0) ? -1 : 1) * ((l.sw ?? 0) / 2 + 1.4) : x;
};
