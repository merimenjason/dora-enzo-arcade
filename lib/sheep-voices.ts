// Definitely Not Sheep: the recorded voices, all without words. One table: how loud each is, 0 = never. What lib/sheep-sound.ts makes in
// code stays: alone until a voice is here, and softly under it afterwards.
export const VOICES = {
  'flock-few': 0.8,
  'flock-mid': 0.8,
  'flock-many': 0.85,
  'flock-roar': 0.95,
  'baa-1': 0.7,
  'baa-2': 0.7,
  'baa-3': 0.7,
  'baa-4': 0.7,
  'baa-5': 0.7,
  'baa-6': 0.7,
  'baa-7': 0.7,
  'baa-8': 0.7,
  'wolf-laugh': 0.6,
  'wolf-huh': 0.6,
  'wolf-huh-2': 0.6,
  'wolf-eek': 0.55,
  'wolf-yelp': 0.55,
  'wolf-snore': 0.3,
  'wolf-baa': 0.7,
  'fish-coo': 0.7,
  'fish-hum': 0.7,
  'mouse-woof': 0.9,
  'mouse-eek': 0.5,
  'mouse-yay': 0.6,
  'dora-hup': 0.6,
  'dora-go': 0.6,
  'dora-whoa': 0.6,
  'dora-brr': 0.7,
  'enzo-breath': 0.6,
  'enzo-oh': 0.7,
  'enzo-huh': 0.6,
  'enzo-whee': 0.6,
} as const;
export type VoiceName = keyof typeof VOICES;
/** the same one at most once in so many seconds; the single sheep whenever they like, the flock with every baa */
export const gapOf = (k: VoiceName) => (/^(baa|flock|mouse-eek|mouse-yay|enzo-breath)/.test(k) ? 0 : 6);
/** one of the two at a time */
export const hero = (k: VoiceName) => /^(dora|enzo-(oh|huh|whee))/.test(k);
/** how much of each flock is heard in a baa of so many: 60, 300 and 1,000 are the borders, and there two of them blend */
export function share(n: number): [VoiceName, number][] {
  const L: [VoiceName, number][] = [
      ['flock-few', 25],
      ['flock-mid', 130],
      ['flock-many', 550],
      ['flock-roar', 1500],
    ],
    u = Math.log(Math.max(10, n));
  return L.map(([k, c], i): [VoiceName, number] => {
    const at = Math.log(c),
      lo = i ? Math.log(L[i - 1][1]) : -9,
      hi = i < 3 ? Math.log(L[i + 1][1]) : 99,
      v = u < at ? 1 - (at - u) / (at - lo) : 1 - (u - at) / (hi - at);
    return [k, Math.sqrt(Math.max(0, Math.min(1, v)))];
  }).filter((q) => q[1] > 0.05);
}
