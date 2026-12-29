// Matchbox: who the children are and the three moods each is painted in (public/matchbox/<face>.webp, side by side in this
// order). Dora is cream-white with ruby eyes, Enzo grey with dark eyes; the neighbours are animals, as in the arcade's other
// Singapore games: Ah Boon is a macaque, Siti a mousedeer, Meng an otter, Swee Lan a pangolin and Muthu a palm civet.
export type Face = 'dora' | 'enzo' | 'ahboon' | 'siti' | 'meng' | 'sweelan' | 'muthu';
export const FACE_NAME: Record<Face, string> = { dora: 'Dora', enzo: 'Enzo', ahboon: 'Ah Boon', siti: 'Siti', meng: 'Meng', sweelan: 'Swee Lan', muthu: 'Muthu' };
export type Mood = 'calm' | 'happy' | 'gasp';
export const MOODS: Mood[] = ['calm', 'happy', 'gasp'];
/** where things are on each face, in a square of 400 (calm): the eyes and how big, the middle of the face, where the neck
 *  begins, and for each ear its middle and the root it turns on. The scene pulls the painting about by these */
export type FaceRig = { eyes: [number, number, number][]; face: [number, number]; neck: number; ears: [number, number, number, number][] | null };
export const RIG: Record<Face, FaceRig> = {
  dora: { eyes: [[168, 200, 20], [278, 202, 18]], face: [222, 205], neck: 282, ears: [[98, 100, 122, 162], [320, 100, 306, 158]] },
  enzo: { eyes: [[148, 180, 15], [255, 182, 15]], face: [202, 200], neck: 276, ears: [[95, 95, 122, 150], [312, 95, 288, 146]] },
  ahboon: { eyes: [[187, 176, 17], [248, 180, 17]], face: [217, 190], neck: 262, ears: [[90, 160, 112, 166], [322, 165, 303, 166]] },
  siti: { eyes: [[154, 162, 19], [262, 161, 18]], face: [212, 175], neck: 252, ears: [[127, 68, 146, 108], [282, 68, 262, 108]] },
  meng: { eyes: [[142, 132, 19], [264, 131, 18]], face: [205, 155], neck: 252, ears: [[75, 95, 90, 104], [322, 93, 308, 104]] },
  sweelan: { eyes: [[170, 178, 22], [288, 160, 19]], face: [230, 190], neck: 270, ears: null },
  muthu: { eyes: [[153, 183, 16], [262, 183, 16]], face: [208, 205], neck: 274, ears: [[105, 72, 118, 102], [306, 72, 294, 102]] },
};
