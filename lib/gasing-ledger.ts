// The Midnight Run. Entries follow the route in ARENAS. The fourth spinner at
// each stop is the district master, with the same kit as the tournament.
import { ARENAS, type BossPatternKind, type Loadout } from './gasing-data.js';

export const DISTRICTS = [
  'Tiong Bahru',
  'Joo Chiat',
  'Buangkok',
  'Kampong Glam',
  'Thow Kwang',
  'Toa Payoh',
  'Pavilion',
];

export const MATERIALS = [
  'Ironwood',
  'Blue Willow',
  'Monsoon Copper',
  'Star Brass',
  'Dragon Gold',
  'Twin Jade',
  'Gong Diamond',
];

export type Style = 'hunter' | 'sentinel' | 'trickster' | 'master';
export type Rule = 'thin-air' | 'brass' | 'spring' | 'flux';
export type Goal =
  | 'launch'
  | 'counter'
  | 'carve'
  | 'dry'
  | 'clean'
  | 'edge'
  | 'quick'
  | 'grind'
  | 'spin'
  | 'reserve'
  | 'swing'
  | 'perfect';

export const CONDITIONS: Record<Goal, string> = {
  launch: 'Win with a perfect launch.',
  counter: 'Win with at least one counter.',
  carve: 'Win after reaching 75% carve.',
  dry: 'Win without using the whip.',
  clean: 'Win without missing a dash.',
  edge: 'Win by ring-out.',
  quick: 'Win in under 45 seconds.',
  grind: 'Win after at least three clashes.',
  spin: 'Win by spin-out.',
  reserve: 'Win with 600 RPM left or more.',
  swing: 'Win with a whip boost.',
  perfect: 'Win with a perfect launch and a counter.',
};

export const RULES: Record<Rule, string> = {
  'thin-air': 'Thin air · Faster RPM loss',
  brass: 'Brass rims · Extra knockback',
  spring: 'Coil springs · Stronger carves',
  flux: 'Flux · Faster hazard cycles',
};

export interface Spinner {
  name: string;
  title: string;
  top: string;
  style: Style;
  pattern: BossPatternKind;
  kit: Loadout;
  line: string;
  winLine: string;
  lossLine: string;
  grudge: string;
  order: string;
  goal: Goal;
  rule: Rule;
}

function kit(crown: Loadout['crown'], core: Loadout['core'], tip: Loadout['tip']): Loadout {
  return { crown, core, tip };
}

function master(
  district: number,
  line: string,
  winLine: string,
  lossLine: string,
  grudge: string,
  order: string,
  goal: Goal,
  rule: Rule,
): Spinner {
  const a = ARENAS[district];
  return {
    name: a.bossName,
    title: a.bossTitle,
    top: a.bossTopName,
    style: 'master',
    pattern: a.bossPattern,
    kit: kit(a.bossCrown, a.bossCore, a.bossTip),
    line,
    winLine,
    lossLine,
    grudge,
    order,
    goal,
    rule,
  };
}

// Dialogue is in the rival’s voice. winLine means Dora and Enzo won the round.
export const SPINNERS: Spinner[] = [
  {
    name: 'Pip',
    title: 'Kopi apprentice',
    top: 'Double Shot',
    style: 'hunter',
    pattern: 'mortar',
    kit: kit('teak', 'lotus', 'peg'),
    line: 'Uncle says one cup per shift. He didn’t say how big.',
    winLine: 'Eh, all the spoons stood up! Do that again!',
    lossLine: 'Faster than the breakfast queue. And that’s saying something.',
    grudge: 'I’ve had a second cup. You can probably hear my heartbeat.',
    order: 'First pour',
    goal: 'launch',
    rule: 'spring',
  },
  {
    name: 'Bao',
    title: 'Toast on duty',
    top: 'Kaya Slab',
    style: 'sentinel',
    pattern: 'mortar',
    kit: kit('ironwood', 'rosin', 'peg'),
    line: 'I cut the crusts off for you. Any further mercy costs extra.',
    winLine: 'Perfectly flattened. I could use you on the morning shift.',
    lossLine: 'Two slices, one flip. Breakfast is served.',
    grudge: 'I put the crusts back on.',
    order: 'Butter side up',
    goal: 'reserve',
    rule: 'brass',
  },
  {
    name: 'Mr Tay',
    title: 'Retired chess captain',
    top: 'Quiet Check',
    style: 'trickster',
    pattern: 'squall',
    kit: kit('teak', 'rosin', 'coaster'),
    line: 'I saw this opening in 1972. Of course, we had squares then.',
    winLine: 'Ah. Pawns aren’t meant to do that.',
    lossLine: 'Another game? The park bench can wait.',
    grudge: 'I have spent all morning studying a replay drawn on a napkin.',
    order: 'Three moves ahead',
    goal: 'grind',
    rule: 'thin-air',
  },
  master(
    0,
    'Your Ah Ma used to mend tops right here. Sit down. Show me what she taught you.',
    'Steady lah. Still a seat for you two at my table.',
    'Kopi stays hot. You two need more spin.',
    'I moved the cups inside after our last game.',
    'Kopi kosong',
    'dry',
    'flux',
  ),
  {
    name: 'Meilin',
    title: 'Porcelain restorer',
    top: 'Hairline',
    style: 'sentinel',
    pattern: 'decoy',
    kit: kit('porcelain', 'rosin', 'peg'),
    line: 'Technically, every piece of porcelain is a puzzle waiting to happen.',
    winLine: 'Three little pieces. An easy afternoon.',
    lossLine: 'Hold very still. I have glue.',
    grudge: 'You remember those three pieces? There were sixty-one.',
    order: 'Handle with care',
    goal: 'clean',
    rule: 'spring',
  },
  {
    name: 'Indigo',
    title: 'Silk dyer',
    top: 'Flying Shuttle',
    style: 'hunter',
    pattern: 'squall',
    kit: kit('teak', 'lotus', 'twinedge'),
    line: 'The blue gets everywhere. Have you considered blue whiskers?',
    winLine: 'That’s the first time anybody’s outpaced the dye.',
    lossLine: 'You’ll get the colour out in three, maybe four, monsoons.',
    grudge: 'Today I’ve doubled the thread count.',
    order: 'Silk road',
    goal: 'carve',
    rule: 'spring',
  },
  {
    name: 'Darius',
    title: 'Fan dancer',
    top: 'Encore',
    style: 'trickster',
    pattern: 'decoy',
    kit: kit('porcelain', 'lodestone', 'coaster'),
    line: 'There will be a brief interval while I change fans.',
    winLine: 'You stole the show! And several of my feathers.',
    lossLine: 'No flowers, please. I prefer a nice fruit basket.',
    grudge: 'Last time you got the applause. I’m here for my curtain call.',
    order: 'Final bow',
    goal: 'edge',
    rule: 'brass',
  },
  master(
    1,
    'I know that little repair cart. Your grandmother fixed my first saucer.',
    'You found the real one. Take the blue pattern to the Forge.',
    'Look for the small imperfections. A copy has none.',
    'I painted a crack on the copy. Let’s see what you do now.',
    'A matched pair',
    'counter',
    'flux',
  ),
  {
    name: 'Din',
    title: 'Drain inspector',
    top: 'Yellow Alert',
    style: 'hunter',
    pattern: 'squall',
    kit: kit('teak', 'monsoon', 'spike'),
    line: 'I’m on official business. Your cart is parked in a puddle.',
    winLine: 'That was technically a flash flood. I need a form.',
    lossLine: 'Clear drains, clear conscience.',
    grudge: 'I brought a bigger rain gauge. And a smaller form.',
    order: 'Flash flood',
    goal: 'quick',
    rule: 'thin-air',
  },
  {
    name: 'Uncle Lau',
    title: 'Longkang angler',
    top: 'One That Got Away',
    style: 'trickster',
    pattern: 'magnet',
    kit: kit('ironwood', 'lodestone', 'spike'),
    line: 'I caught a top this big once. You’ll have to imagine the hands.',
    winLine: 'Slipped the hook just like that big one in ’89.',
    lossLine: 'Patience. Eventually everybody bites.',
    grudge: 'This time the bait is a packet of dried mango.',
    order: 'Catch and release',
    goal: 'swing',
    rule: 'flux',
  },
  {
    name: 'Rani',
    title: 'Reservoir lifeguard',
    top: 'Blue Arrow',
    style: 'sentinel',
    pattern: 'mortar',
    kit: kit('porcelain', 'monsoon', 'coaster'),
    line: 'No running, no diving, and absolutely no wet tails on my chair.',
    winLine: 'Good save. Whose whistle is this?',
    lossLine: 'One at a time, please. Back to the shallow end.',
    grudge: 'That whistle was mine. You made me swallow it.',
    order: 'Deep end',
    goal: 'spin',
    rule: 'thin-air',
  },
  master(
    2,
    'Two chinchillas in the rain with a sack of tools. It must be gong day.',
    'Take some copper. Makes a good roof and an even better core.',
    'Dry off. I’ll give the gutters a good sweep.',
    'Got your towels ready. I needed both of mine last time.',
    'Against the current',
    'carve',
    'spring',
  ),
  {
    name: 'Tik',
    title: 'Watch repairer',
    top: 'Minute Hand',
    style: 'sentinel',
    pattern: 'magnet',
    kit: kit('astrolabe', 'rosin', 'twinedge'),
    line: 'We have exactly one minute before my next appointment.',
    winLine: 'I suddenly have a whole minute free.',
    lossLine: 'Right on time. Next!',
    grudge: 'I cancelled the appointment.',
    order: 'Rush repair',
    goal: 'quick',
    rule: 'flux',
  },
  {
    name: 'Prof. Noor',
    title: 'Celestial navigator',
    top: 'Southern Cross',
    style: 'trickster',
    pattern: 'squall',
    kit: kit('astrolabe', 'monsoon', 'diamond'),
    line: 'North is wherever I point my beak. Very useful on cloudy nights.',
    winLine: 'I’m going to need a new north.',
    lossLine: 'Your course had a small error near the middle. And a large one at the end.',
    grudge: 'I’ve discovered a star. It looks a lot like your top.',
    order: 'Dead reckoning',
    goal: 'dry',
    rule: 'spring',
  },
  {
    name: 'Nuts',
    title: 'Patent pending',
    top: 'Prototype 19',
    style: 'hunter',
    pattern: 'kilnwave',
    kit: kit('ironwood', 'ember', 'twinedge'),
    line: 'If you see a small spring go flying, that’s perfectly normal.',
    winLine: 'Ah. That was the big spring.',
    lossLine: 'It works! Please don’t tell anyone until Friday.',
    grudge: 'Prototype 20 is all springs.',
    order: 'Stress test',
    goal: 'grind',
    rule: 'brass',
  },
  master(
    3,
    'Your cart pulls to the left. It does this once every nineteen paces.',
    'An elegant orbit. Bring me a wheel and I’ll fix that wobble.',
    'You followed the needle. It was pointing at a wall.',
    'The laws of motion have requested a second opinion.',
    'True bearing',
    'clean',
    'flux',
  ),
  {
    name: 'Ash',
    title: 'Kiln apprentice',
    top: 'Cinder Block',
    style: 'hunter',
    pattern: 'mortar',
    kit: kit('dragon', 'lotus', 'coaster'),
    line: 'I was told to sweep up. You two look like dust bunnies.',
    winLine: 'Sifu is going to ask why the broom is on the roof.',
    lossLine: 'That was the last of the dust. Now for the cobwebs.',
    grudge: 'I got the broom down.',
    order: 'Clean sweep',
    goal: 'edge',
    rule: 'brass',
  },
  {
    name: 'Ruby',
    title: 'Glassblower',
    top: 'Molten Drop',
    style: 'trickster',
    pattern: 'kilnwave',
    kit: kit('porcelain', 'ember', 'spike'),
    line: 'You’ll want goggles. I only have one spare pair. One lens each?',
    winLine: 'What a lovely little paperweight I’ve made.',
    lossLine: 'Still hot. Give it a moment before you pick it up.',
    grudge: 'I’ve sold six of those paperweights.',
    order: 'Bottle rocket',
    goal: 'launch',
    rule: 'flux',
  },
  {
    name: 'Madam Yan',
    title: 'Master potter',
    top: 'Century Egg',
    style: 'sentinel',
    pattern: 'decoy',
    kit: kit('dragon', 'rosin', 'diamond'),
    line: 'I’ve been young six times and foolish every time.',
    winLine: 'Ah, here comes number seven.',
    lossLine: 'You have time, dears. Let the clay dry.',
    grudge: 'Feeling young again. I’ve bought roller skates.',
    order: 'Slow firing',
    goal: 'reserve',
    rule: 'spring',
  },
  master(
    4,
    'I’ve kept this fire alive for your Ah Ma since breakfast.',
    'Hear it sing? The gold is ready.',
    'Another turn in the fire. Good things take time.',
    'You finished that last batch before I’d even put the kettle on.',
    'Fire eater',
    'counter',
    'thin-air',
  ),
  {
    name: 'Ollie',
    title: 'Deck skater',
    top: 'Kickflip',
    style: 'trickster',
    pattern: 'squall',
    kit: kit('astrolabe', 'lotus', 'spike'),
    line: 'Mum says no wheels after eleven. Found a loophole.',
    winLine: 'Sick landing! Mine’s still in the air.',
    lossLine: 'Tell Mum that sound was the lift.',
    grudge: 'Mum saw that. She’s rooting for you.',
    order: 'No brakes',
    goal: 'carve',
    rule: 'spring',
  },
  {
    name: 'Bass',
    title: 'Beatbox champion',
    top: 'Floor Shaker',
    style: 'hunter',
    pattern: 'kilnwave',
    kit: kit('ironwood', 'ember', 'coaster'),
    line: 'The neighbours love me. They bang on the ceiling in time.',
    winLine: 'First time I’ve been knocked off beat.',
    lossLine: 'Hear that? Block 89 joined in.',
    grudge: 'We’re playing in seven-eight today.',
    order: 'Off beat',
    goal: 'swing',
    rule: 'brass',
  },
  {
    name: 'Miko',
    title: 'Street magician',
    top: 'Third Sleeve',
    style: 'sentinel',
    pattern: 'decoy',
    kit: kit('porcelain', 'lodestone', 'twinedge'),
    line: 'Pick a top. Any top. Except that one.',
    winLine: 'You picked that one.',
    lossLine: 'For my next trick I’ll make your bus disappear.',
    grudge: 'You two have been banned from the front row.',
    order: 'Sleight of paw',
    goal: 'clean',
    rule: 'flux',
  },
  master(
    5,
    'We know that cart! She let us take turns turning the handle.',
    'That’s our first loss together. Don’t tell our classmates.',
    'You have to watch both of us. Even we get it wrong sometimes.',
    'We’ve agreed on a strategy. First time for everything.',
    'Double or nothing',
    'grind',
    'spring',
  ),
  {
    name: 'Suria',
    title: 'Night caretaker',
    top: 'Lights Out',
    style: 'sentinel',
    pattern: 'magnet',
    kit: kit('ironwood', 'lodestone', 'diamond'),
    line: 'If you’re here to wake up the whole city, at least wipe your feet.',
    winLine: 'Every light just came on in Toa Payoh.',
    lossLine: 'It’s late. Go home and get some sleep.',
    grudge: 'I’ve warned Toa Payoh.',
    order: 'Last light',
    goal: 'spin',
    rule: 'thin-air',
  },
  {
    name: 'Yu',
    title: 'Gong calligrapher',
    top: 'One Stroke',
    style: 'trickster',
    pattern: 'imperial',
    kit: kit('astrolabe', 'lotus', 'diamond'),
    line: 'I’ll need both your names. Slowly, please. This brush is very expensive.',
    winLine: 'Two names in gold. My favourite ink.',
    lossLine: 'We’ll try a fresh sheet.',
    grudge: 'I’ve run out of gold. Will vermilion do?',
    order: 'Ink still wet',
    goal: 'quick',
    rule: 'flux',
  },
  {
    name: 'Bai',
    title: 'Keeper of the gong',
    top: 'White Thunder',
    style: 'hunter',
    pattern: 'imperial',
    kit: kit('dragon', 'monsoon', 'twinedge'),
    line: 'I stand between you and the gong. I recommend a running start.',
    winLine: 'Mind the step. It catches even the greatest.',
    lossLine: 'The gong can wait a little longer.',
    grudge: 'That was a very good running start.',
    order: 'Guard change',
    goal: 'dry',
    rule: 'brass',
  },
  master(
    6,
    'Your grandmother left something in my care. Come and hear it ring.',
    'I recognise that sound. Two hands on one cord.',
    'Listen to each other. The gong can only echo what you give it.',
    'It has been a long time since I was the challenger.',
    'Perfect harmony',
    'perfect',
    'spring',
  ),
];

// Dora keeps the ledger. Enzo scribbles in its margins.
export const JOURNAL = [
  {
    title: 'Two names on a cart',
    entry:
      'Ah Ma gave us her old repair cart this morning. There are seven empty spaces on the handle and a note under the till. “Take this round my old route. Bring me seven master stamps before the midnight gong and I’ll give you the key.”',
    reply: 'The key to what? I’ve already opened the biscuit drawer.',
    after:
      'At twelve past midnight, a queue forms at our brand new repair cart. Pip is at the front. His top glows in the dark. Behind him, twenty-seven more glow in the dark.',
  },
  {
    title: 'A mark in blue',
    entry:
      'Uncle Teo pressed the first stamp so hard we had to fix the handle. Under the ironwood was a little strip of blue tile. Nyonya Lim knows that pattern. She painted it when she was our age, on the day she helped build the cart.',
    reply: 'She says I was holding the teacup wrong. I was using both hands and a foot.',
    after:
      'The ink on our new work orders is turning blue. Meilin says the porcelain cores have picked up the gong’s vibration. She would like us to pick it up somewhere else.',
  },
  {
    title: 'A roof for two',
    entry:
      'It started pouring as we left Joo Chiat. The blue stamp clicked and a small umbrella opened over the tools. We had to ride under the cart until Ah Seng hauled us onto his verandah. He says the umbrella used to be bigger.',
    reply: 'I’ve counted the tools twice. Who packed three fish?',
    after:
      'In the kampong, the rain is falling up. Ah Seng charges us two fish for the use of his copper earthing wire. Enzo, for once, made an excellent packing decision.',
  },
  {
    title: 'A wandering star',
    entry:
      'We used some of Ah Seng’s copper to patch the roof. The rest is humming gently in the till. Master Rahman says there’s a needle hidden in the axle. At midnight it always points home, wherever that happens to be.',
    reply: 'It currently points at a plate of murtabak. Clever cart.',
    after:
      'The needle is pointing straight down. Master Rahman kneels by the hub and whispers to it. When he gets up, he asks if we know the way to the kiln. We do.',
  },
  {
    title: 'The maker’s mark',
    entry:
      'Master Rahman set the crooked wheel straight. The cart rolled all the way to the dragon kiln by itself. Auntie Siew is here, firing a little brass plate. She’s left room on it for two names.',
    reply: 'I said Dora should go first. She can spell.',
    after:
      'Auntie Siew has made a tiny bronze tuning fork. She says we can draw the extra hum out of each experimental top by spinning it down. Wear gloves.',
  },
  {
    title: 'Two more turns',
    entry:
      'The twins were waiting by the lift. They used to spend all their pocket money on the cart’s little lucky dip. Ah Ma kept giving them the same prize. A free lesson for two, any time, any place.',
    reply: 'Found the tickets. They’ve written “forever” on the back.',
    after:
      'The twins have collected the neighbourhood’s faulty tops in a laundry basket. We take them in pairs. At the bottom of the basket is another ticket for a free lesson.',
  },
  {
    title: 'The last customer',
    entry:
      'The twins helped us push the cart up the last hill. Grandmaster Keng stands by the gong with a bundle wrapped in old cloth. Beside him is Ah Ma, pretending she hasn’t been following us since breakfast.',
    reply: 'That explains the fish.',
    after:
      'Keng lifts the gong mallet and the sky vibrates. One last order. We only have to tune the biggest, loudest piece of bronze in Singapore. Enzo puts on the gloves.',
  },
  {
    title: 'Open for repairs',
    entry:
      'Inside the bundle is the Crown, polished bright. Ah Ma slips a little key into my paw. It turns in the side of the cart. The roof swings wide, the workbench folds down and the whole route is there, carved into the wood. Seven old friends, two new names. Dora & Enzo, travelling top makers.',
    reply: 'Our first customer is here. It’s Ah Ma. She wants a rematch.',
    after:
      'A single clear note rings out across the rooftops. The last prototype spins to a peaceful stop. By sunrise, the cart stands at Uncle Teo’s again. Twenty-eight little tops sit neatly on the counter. Enzo has written a sign. “Open daily, except today.”',
  },
];
