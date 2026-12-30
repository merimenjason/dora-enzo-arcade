// Rows are in auction catalogue order, with the miniature number equal to its index.
export const houses = [
  {
    name: 'Widow Wren’s',
    school: 'Oddities',
    buyer: 'Dr Bill',
    motto: 'An owl who buys time. Has yet to spend it.',
    color: '#75e0bc',
    pitch: 'That cuckoo owes me three Tuesdays.',
    rule: 'The first catalogue. All four pieces in a lot are oddities.',
  },
  {
    name: 'The Last Supper Club',
    school: 'Kitchen',
    buyer: 'Auntie Ham',
    motto: 'Once flambéed the fire brigade.',
    color: '#f8b064',
    pitch: 'The chef’s hat fits my soup perfectly.',
    rule: 'Dining sets. Kitchen sales beside other kitchen pieces earn another $15.',
  },
  {
    name: 'Bank of Piggy',
    school: 'Toys',
    buyer: 'Pip',
    motto: 'CEO, aged seven and a half.',
    color: '#ff9276',
    pitch: 'I have written approval from my bear.',
    rule: 'Toy recall. Scuffed toys are cheap. Repair one to give it $15 extra value.',
  },
  {
    name: 'Encore Hall',
    school: 'Music',
    buyer: 'Madame Trill',
    motto: 'Takes a bow after sneezing.',
    color: '#cfafff',
    pitch: 'The oboe was my third husband.',
    rule: 'Encore. Sell music on the shelves to ring midnight once, even without a clock.',
  },
  {
    name: 'The Glasshouse',
    school: 'Garden',
    buyer: 'Mrs Prickle',
    motto: 'Grower of prize-winning weeds.',
    color: '#aed66c',
    pitch: 'He likes shade and financial advice.',
    rule: 'Growing season. Every garden piece on display gains $4 at each midnight.',
  },
  {
    name: 'The Salty Gavel',
    school: 'Voyage',
    buyer: 'Captain Floe',
    motto: 'Has sailed every bath in the county.',
    color: '#83c8ff',
    pitch: 'Starboard, lad! The bathtub is turning.',
    rule: 'Salvage rights. A single voyage item in a sale tray at closing fetches full value.',
  },
  {
    name: 'No. 13, Cemetery Lane',
    school: 'Occult',
    buyer: 'Count Lad',
    motto: 'Banned from every blood bank.',
    color: '#ffa3db',
    pitch: 'May I have the receipt in a dead language?',
    rule: 'Thin veil. Occult sales earn $30 extra and attract a ghost.',
  },
];
export const names: string[] = [
  [
    'Cuckoo clock',
    'Mint copier',
    'Hungry wardrobe',
    'Ghost till',
    'Backward clock',
    'Hotline',
    'Brass table bell',
    'Pocket mirror',
    'Lava lamp',
    'Baron von Quack',
    'Gumball machine',
    'Blue typewriter',
    'Antique ink pot',
    'Magnifying glass',
    'Brass key',
    'Red toolbox',
  ],
  [
    'Copper kettle',
    'Lemon teapot',
    'Crusty toast',
    'Silver toaster',
    'Blue teacup',
    'Milk jug',
    'Head chef',
    'Jam jar',
    'Egg timer',
    'Golden fork',
    'Cherry pie',
    'Pepper grinder',
    'Lunch bell',
    'Honey pot',
    'Ladle',
    'Tiny fridge',
  ],
  [
    'Toy locomotive',
    'Spinning top',
    'Tin soldier',
    'Wooden plane',
    'Rocking horse',
    'Drum',
    'Bonk hammer',
    'Wind-up robot',
    'Teddy bear',
    'Pull-along dog',
    'ABC blocks',
    'Toy rocket',
    'Marble bag',
    'Jack-in-box',
    'Kite',
    'Pink piggy bank',
  ],
  [
    'Grand piano',
    'Sheet music',
    'Golden trumpet',
    'Red accordion',
    'Violin',
    'Gramophone',
    'Conductor baton',
    'Choir book',
    'French horn',
    'Metronome',
    'Tambourine',
    'Blue guitar',
    'Record player',
    'Jukebox',
    'Comedy mask',
    'Opera glasses',
  ],
  [
    'Watering can',
    'Red mushroom',
    'Potted cactus',
    'Sunflower',
    'Blue birdhouse',
    'Glass terrarium',
    'Plant shears',
    'Ladybug',
    'Acorn',
    'Greenhouse',
    'Seed packet',
    'Old bonsai',
    'Garden gnome',
    'Tiny wheelbarrow',
    'Butterfly net',
    'Snail',
  ],
  [
    'Star globe',
    'Wooden sailboat',
    'Lighthouse',
    'Compass',
    'Anchor',
    'Brass telescope',
    'Treasure chest',
    'Captain’s hat',
    'Map scroll',
    'Pink shell',
    'Ship wheel',
    'Bottled ship',
    'Fishing rod',
    'Pearl',
    'Golden crown',
    'Scuba helmet',
  ],
  [
    'Crystal ball',
    'Blue spirit candle',
    'Black cat',
    'Rabbit hat',
    'Silver skull',
    'Ghost lantern',
    'Magic wand',
    'Topaz amulet',
    'Love potion',
    'Hourglass',
    'Golden chalice',
    'Purple spellbook',
    'Witch’s broom',
    'Flying carpet',
    'Crimson cauldron',
    'Dragon egg',
  ],
].flat();
export const family = (id: number) => Math.floor(id / 16);
export const base = (id: number) =>
  [32, 40, 34, 44, 36, 42, 28, 33, 32, 31, 38, 30, 36, 32, 45, 37][id % 16] + family(id) * 4;
export const grades = ['Scuffed', 'Sound', 'Mint'];
export const label = (id: number) => names[id];
export const money = (amount: number) => (amount < 0 ? '−' : '') + '$' + Math.abs(amount);

// Effects are data, not flavour. Targeted events sweep from top left in reading order.
export type Scope =
  | 'row'
  | 'column'
  | 'near'
  | 'school'
  | 'other'
  | 'copies'
  | 'empty'
  | 'edge'
  | 'mint'
  | 'sales'
  | 'age'
  | 'haunt'
  | 'unique'
  | 'loyal'
  | 'first'
  | 'alone';
type Power =
  | { kind: 'price' | 'mid' | 'sold'; scope: Scope; rate: number }
  | { kind: 'buff'; scope: 'row' | 'column' | 'near' | 'school' | 'mint' | 'copies'; rate: number }
  | {
      kind:
        | 'clock'
        | 'copy'
        | 'feed'
        | 'ghost'
        | 'reverse'
        | 'mirror'
        | 'finder'
        | 'repair'
        | 'restore'
        | 'repeat'
        | 'ward'
        | 'cure'
        | 'luck'
        | 'market'
        | 'spook'
        | 'mend'
        | 'vault'
        | 'duplicate'
        | 'hour'
        | 'broker'
        | 'sweep'
        | 'pass'
        | 'age'
        | 'bless'
        | 'turn';
    }
  | { kind: 'birth'; spawn: number };
const sale = (scope: Scope, rate: number): Power => ({ kind: 'price', scope, rate });
const mid = (scope: Scope, rate: number): Power => ({ kind: 'mid', scope, rate });
const till = (scope: Scope, rate: number): Power => ({ kind: 'sold', scope, rate });
const buff = (scope: Extract<Power, { kind: 'buff' }>['scope'], rate: number): Power => ({
  kind: 'buff',
  scope,
  rate,
});
const birth = (spawn: number): Power => ({ kind: 'birth', spawn });
export const powers: Power[] = [
  // Oddities
  { kind: 'clock' },
  { kind: 'copy' },
  { kind: 'feed' },
  { kind: 'ghost' },
  { kind: 'reverse' },
  { kind: 'market' },
  till('sales', 3),
  { kind: 'mirror' },
  mid('near', 1),
  sale('alone', 54),
  mid('empty', 1),
  { kind: 'duplicate' },
  buff('column', 9),
  { kind: 'finder' },
  sale('copies', 18),
  { kind: 'repair' },
  // Kitchen
  mid('school', 2),
  buff('near', 14),
  sale('near', 14),
  birth(18),
  sale('school', 9),
  { kind: 'mend' },
  buff('school', 13),
  till('school', 2),
  { kind: 'hour' },
  buff('row', 8),
  sale('first', 44),
  { kind: 'spook' },
  till('near', 2),
  { kind: 'age' },
  sale('column', 13),
  { kind: 'restore' },
  // Toys
  buff('row', 11),
  sale('empty', 5),
  till('row', 2),
  sale('edge', 52),
  mid('row', 2),
  till('first', 16),
  { kind: 'turn' },
  { kind: 'repair' },
  sale('loyal', 9),
  { kind: 'copy' },
  mid('copies', 4),
  sale('column', 17),
  { kind: 'duplicate' },
  birth(33),
  sale('alone', 76),
  { kind: 'vault' },
  // Music
  mid('unique', 2),
  buff('school', 14),
  sale('row', 14),
  buff('column', 15),
  sale('mint', 10),
  { kind: 'repeat' },
  buff('near', 19),
  mid('column', 3),
  till('unique', 2),
  { kind: 'clock' },
  till('copies', 3),
  sale('age', 9),
  { kind: 'copy' },
  till('school', 3),
  { kind: 'mirror' },
  { kind: 'finder' },
  // Garden
  { kind: 'bless' },
  birth(65),
  sale('alone', 98),
  mid('edge', 13),
  birth(72),
  mid('near', 4),
  { kind: 'sweep' },
  { kind: 'luck' },
  sale('age', 14),
  buff('school', 18),
  birth(67),
  { kind: 'age' },
  { kind: 'ward' },
  till('empty', 1),
  { kind: 'feed' },
  mid('age', 2),
  // Voyage
  mid('other', 1),
  sale('edge', 67),
  buff('column', 22),
  { kind: 'broker' },
  mid('column', 5),
  { kind: 'finder' },
  { kind: 'vault' },
  till('other', 1),
  sale('unique', 18),
  buff('copies', 25),
  { kind: 'turn' },
  sale('copies', 23),
  birth(93),
  sale('mint', 14),
  buff('mint', 16),
  { kind: 'cure' },
  // Occult
  mid('haunt', 9),
  { kind: 'ward' },
  till('haunt', 8),
  birth(98),
  sale('haunt', 68),
  { kind: 'ghost' },
  { kind: 'bless' },
  { kind: 'luck' },
  { kind: 'cure' },
  { kind: 'hour' },
  mid('copies', 11),
  { kind: 'pass' },
  { kind: 'sweep' },
  sale('empty', 13),
  { kind: 'feed' },
  { kind: 'reverse' },
];
export const scopeNames: Record<Scope, string> = {
  row: 'other piece in its row',
  column: 'other piece in its column',
  near: 'touching piece',
  school: 'other piece of its family',
  other: 'piece of another family',
  copies: 'replica on display',
  empty: 'empty shelf slot',
  edge: 'if on the outer rim',
  mint: 'mint piece on display',
  sales: 'sale today, including this one',
  age: 'day owned (max 5)',
  haunt: 'ghost',
  unique: 'family displayed',
  loyal: 'previous visit by this buyer (max 6)',
  first: 'if it is the first sale today',
  alone: 'if nothing touches it',
};
const specials = {
  clock: 'Each sale rings midnight. All clocks share one chime per sale.',
  copy: 'At midnight, print a sound replica of the original on the left in the first empty shelf slot.',
  feed: 'At midnight, eat the closest replica to open a shelf slot. At the current house limit, collect $20 instead.',
  ghost: 'Double the price of other sales and add two ghosts. Only one till charges.',
  reverse: 'At midnight, turn the replica to the right into a mint original. Adds a ghost.',
  mirror: 'When sold on display, borrow the base value of the piece to the left.',
  finder: 'Tomorrow, Enzo can appraise one extra locker.',
  repair: 'Tomorrow you get an extra repair.',
  restore: 'At midnight, repair the piece directly above to mint.',
  repeat: 'Every midnight, replay the cash effect of the neighbour on the left.',
  ward: 'At close, banish one ghost before the exorcist arrives.',
  cure: 'Sell to banish up to three ghosts before the buyer pays.',
  luck: 'Raise the chance of successful haggling by 20 points.',
  market: 'Earn $12 extra per sale to a matching collector.',
  spook: 'Earn $20 on any sale but add one ghost each time.',
  mend: 'At midnight, repair the piece directly to the right to mint.',
  vault: 'At midnight, earn 2% interest on your cash, up to $12.',
  duplicate: 'When sold, leave a scuffed replica of the piece on the left in this spot.',
  hour: 'When sold, ring another midnight. Stacks with clocks.',
  broker: 'Rivals pay $12 less for the lockers you challenge tomorrow.',
  sweep: 'At midnight, sell the nearest replica for half its ticket price.',
  pass: 'Keep the exorcist away tonight. Ghosts still accumulate.',
  age: 'Gain $7 in ticket value at each midnight, up to $98.',
  bless: 'Each midnight, increase the ticket price of every touching piece by $3, up to $98.',
  turn: 'At midnight, swap your left and right neighbours.',
};
export function rule(id: number) {
  const p = powers[id];
  if (p.kind === 'birth')
    return 'At midnight, make a sound replica of ' + names[p.spawn] + ' in the first empty shelf slot.';
  if (p.kind === 'buff')
    return (
      'Add $' +
      p.rate +
      ' to other ' +
      {
        row: 'sales in this row',
        column: 'sales in this column',
        near: 'touching sales',
        school: houses[family(id)].school + ' sales on display',
        mint: 'mint sales on display',
        copies: 'replica sales on display',
      }[p.scope] +
      '.'
    );
  if (p.kind === 'mid' || p.kind === 'price' || p.kind === 'sold') {
    const what =
      p.kind === 'mid'
        ? 'At midnight, earn '
        : p.kind === 'price'
          ? 'When sold on display, earn '
          : 'On each other sale, earn ';
    const unit = scopeNames[p.scope];
    return what + money(p.rate) + (unit.startsWith('if ') ? ' ' : ' per ') + unit + '.';
  }
  return specials[p.kind];
}
export const upgrades = [
  { title: 'Enzo’s second shift', detail: 'One extra repair per trading day.' },
  { title: 'Side entrance', detail: 'A fourth buyer comes every afternoon.' },
  { title: 'The velvet rope', detail: 'One extra appraisal every auction.' },
  { title: 'Favourable reviews', detail: 'Every successful haggle adds $12.' },
  { title: 'Secret handshake', detail: 'A bluff adds $22 to its pressure.' },
  { title: 'Two left claws', detail: 'A second midnight rings at close.' },
  { title: 'Back room', detail: 'Two permanent new slots or $140 at full size.' },
  { title: 'Thin paperwork', detail: 'Raise the exorcist threshold from 5 to 8 ghosts.' },
  { title: 'Family business', detail: 'Earn $12 extra per matching sale.' },
  { title: 'Carbon paper', detail: 'Replicas fetch original prices.' },
  { title: 'Under the counter', detail: 'Raise the price of leftover tray sales from 25% to 65%.' },
  { title: 'The golden gavel', detail: 'Start every lot $12 lower.' },
];
export const rumours = [
  'A pane of glass has sneezed. We open at nine.',
  'Baron von Quack has applied for credit. He listed a pond as collateral.',
  'The clock swears you sold it tomorrow. Please ask for a receipt.',
  'The wardrobe had two stools for tea. It would like the table next.',
  'Rent day. The landlord accepts cash and increasingly desperate compliments.',
  'The Supper Club went under when the consommé learned to swim.',
  'If the kettle whistles, whistle back. It knows our address.',
  'The butter dish has melted. The butter denies everything.',
  'Somebody has been seasoning the silverware. It is not working.',
  'Auntie Ham would like to speak to the manager. You are both the manager.',
  'The nursery has been declared a small sovereign state by seven teddy bears.',
  'Pip has cornered the marble market. Do not lose yours.',
  'Toy soldiers are staging a very small coup on shelf three.',
  'Our robot may be wound with a key, praise, or strong tea.',
  'Pip wants this invoice billed to his imaginary friend.',
  'Tickets to Madame Trill’s silence sold out in under a minute.',
  'A piano is hiding under a smaller piano. Be kind.',
  'A conductor has been arrested for improper use of a fork.',
  'A high C cracked the skylight. The low C has gone to investigate.',
  'The piano has requested a stool. Apparently it has been standing for years.',
  'All proceeds go to the society for the prevention of unnecessary topiary.',
  'A sunflower faces east. The gnome faces disciplinary action.',
  'The snail has made a formal complaint. It will be here on Tuesday.',
  'Some of the begonias may have teeth. Use the long tongs.',
  'The wheelbarrow insists on being called a convertible.',
  'The captain’s entire fleet has been impounded by the municipal bathhouse.',
  'Captain Floe will bid as soon as somebody hoists his arm.',
  'Customers may purchase the sea one shell at a time.',
  'Pirate treasure recovered. Previous owner appears to have spent most of it.',
  'The anchor is mostly emotional support.',
  'One last lease. The shop is yours if the ghosts sign the deed.',
  'The phantom calls itself a silent partner. Inaccurate.',
  'A candle has blown itself out in protest.',
  'The dragon is still an egg. Fingers crossed until closing time.',
  'Today we buy the building. Check that the building is willing.',
];
export const provenance = [
  'Bought at a funeral. It was the one laughing.',
  'Fell out of a very expensive coat.',
  'Owners kept disappearing. Otherwise excellent.',
  'From the municipal collection of things that go bump.',
  'The tag says genuine. So does the tag behind it.',
  'Belonged to a collector of collectors.',
  'The appraisal came back folded into a swan.',
  'Recovered from an argument on the stairs.',
  'Would not sit still for its portrait.',
  'Too good to sell. Please sell it immediately.',
];
