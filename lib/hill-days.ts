// A Nice Quiet Hill: the road. Ten days, whom he meets on each, how long they last, and what can be bought at night.
export interface Day {
  name: string;
  /** what the picture on the plots says in the evening before */ sign: string;
  /** seconds he walks. The clock stands still while the houses fly */ len: number;
  /** the giant whose town one is measured against in the evening, and how many came to that head today. In the
   *  long night there is nobody: then it is a number to reach */ foe: string;
  folk: number;
  /** what they bring when they join */ gift: number;
  /** said in the morning: the one thing that is new for the hand */ how?: string;
  /** said the evening before, where the number is a good deal larger than today's: why it can be reached */ hope?: string;
}
// prettier-ignore
export const DAYS: Day[] = [
  { name: '', sign: '', len: 0, foe: '', folk: 0, gift: 0 },
  { name: 'A hill in the sun', sign: '', len: 0, foe: '', folk: 0, gift: 0 },
  { name: 'Through the meadows', sign: 'Off for a walk', len: 75, foe: 'Bramble', folk: 40, gift: 30 },
  { name: 'Into the sea', sign: 'Waves in front: mills and fisheries love them', len: 85, foe: 'Old Barnacle', folk: 70, gift: 60 },
  { name: 'The pepper wood', sign: 'Fruit at the back: bakeries and tearooms love it', len: 90, foe: 'Bramble', folk: 170, gift: 100, how: 'Scratch the hill where it itches: it sneezes at once', hope: 'The hill sneezes twice as often there, and streets that cross have more beds.' },
  { name: 'The long night', sign: 'Night: only quiet streets dream. Smithies and theatres are loud', len: 90, foe: '', folk: 220, gift: 120, how: 'Ssh! Catch the dreams that rise from quiet streets', hope: 'Every dream you catch brings one more, and quiet streets have many.' },
  { name: 'Over the snow', sign: 'Snow everywhere: ovens and kettles keep their neighbours open', len: 90, foe: 'Kettleback', folk: 290, gift: 160, how: 'Ovens and kettles keep the houses beside them open', hope: 'Whoever lives beside an oven stays open all day.' },
  { name: 'The quarrel', sign: 'Stones will fly: theatres and smithies can take them', len: 95, foe: 'Kettleback', folk: 350, gift: 200, how: 'He throws stones. Your bell knocks them back', hope: 'Every stone you head back brings folk over from Kettleback.' },
  { name: 'Somebody is looking', sign: 'Somebody looks over: she loves houses with lights', len: 90, foe: 'The next valley', folk: 355, gift: 250, how: 'She looks over three times. Houses with lights draw a picture for her', hope: 'She brings folk for every light she sees, three times.' },
  { name: 'The great walk', sign: 'Waves in front, stones behind, friends on both sides', len: 105, foe: 'The two friends', folk: 490, gift: 300, how: 'A street over a bridge has 20 more beds', hope: 'Two friends walk along, and every street over a bridge has 20 more beds.' },
  { name: 'The blue mountains', sign: 'One ring, from head to head', len: 220, foe: '', folk: 0, gift: 0, how: 'Four friends come. A row of three up to a bridge ties one of them' },
];
export const LAST = 10;
/** the four who come on the last day, one after another; the first two are there on the great walk already */
export const FRIENDS = ['Bramble', 'Old Barnacle', 'Kettleback', 'She from the next valley'];
/** what the bell costs on the first day */
export const BELL = 60;

export interface Up {
  id: 'sneeze' | 'rope' | 'enzo' | 'pepper' | 'broom' | 'floor' | 'lamp';
  name: string;
  max: number;
  /** from the evening of this day on: there is something new to choose from until the middle of the road */ from: number;
}
// prettier-ignore
export const UPS: Up[] = [
  { id: 'sneeze', name: 'Feather pillows', max: 3, from: 2 },
  { id: 'rope', name: 'Longer ropes', max: 3, from: 2 },
  { id: 'enzo', name: 'Skates for Enzo', max: 3, from: 2 },
  { id: 'pepper', name: 'Pepper pots', max: 2, from: 2 },
  { id: 'broom', name: 'Big brooms', max: 2, from: 3 },
  { id: 'floor', name: 'Good carpenters', max: 2, from: 4 },
  { id: 'lamp', name: 'Oil for the lamps', max: 3, from: 5 },
];
/** three things on the shelf at night, all at the price of about half a day */
export const PRICE = [0, 0, 120, 300, 500, 700, 1100, 1300, 1700, 2100, 0];
