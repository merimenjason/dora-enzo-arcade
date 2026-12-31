// Hand-authored coast, encounter tells and the two recoveries from each species.
// One ID is shared by a species, fishing ground, keepsake and local spirit.
export type Move = 'slam' | 'rush' | 'sweep' | 'spit' | 'wave' | 'rain' | 'fury' | 'dive' | 'pulse' | 'twin';
export const moveName: Record<Move, string> = {
  slam: 'Hammer drop',
  rush: 'Headlong rush',
  sweep: 'Tail sweep',
  spit: 'Broadside',
  wave: 'Breaker',
  rain: 'Depth charges',
  fury: 'Cannon wheel',
  dive: 'High dive',
  pulse: 'Rip current',
  twin: 'Double fault',
};

export const weapons = [
  {
    name: 'Iron anchor',
    short: 'Anchor',
    skill: 'Counterweight',
    desc: 'Hold J to wind up. Release after the gold spark for a crushing blow. L throws the hook and drags you to the quarry. Hold L to guard after landing.',
  },
  {
    name: 'Twin cleavers',
    short: 'Cleavers',
    skill: 'Sky cut',
    desc: 'Hold J to build a four-cut string. Cut during a vault for a critical hit. L launches a spinning aerial combo and takes extra parts while the plate is open.',
  },
  {
    name: 'Castaway rod',
    short: 'Rod',
    skill: 'Net trap',
    desc: 'Hold J to harpoon from afar. Shots add tension to the cable. L lays a net at your feet. Lead a charging giant into it to knock it flat.',
  },
];
export const islands = ['Sambal Sound', 'Rootwater', 'The Teeth'];
export const tides = ['Low water', 'High water', 'Black squall'];
export const modifiers = [
  'Shallows expose the pilings. Learn the tell and haul when the cable turns gold.',
  'A current pulls east and west. The quarry has a second attack pattern and deeper armour.',
  'A rogue tide and falling lightning. Only one lunch left and no second chance.',
];

interface Bestiary {
  name: string;
  title: string;
  ground: string;
  island: number;
  tag: string;
  attacks: Move[];
  night: Move[];
  weak: string;
  tip: string;
  rumour: string;
  boast: string;
  reply: string;
  gear: string;
  perk: string;
  favor: string;
  pair: string;
  oath: string;
  bottle: [string, string];
  relic: string;
  storm: string;
}
// Low and high water tell two halves of the story. Clues are optional and found inside the tide pools.
export const coast: Bestiary[] = [
  {
    name: 'Uncle Wok',
    title: 'The temperamental landlord',
    ground: 'Tin Roof Pier',
    island: 0,
    tag: 'Crab',
    attacks: ['slam', 'rush', 'slam', 'sweep'],
    night: ['sweep', 'slam', 'rush', 'twin', 'slam'],
    tip: 'The red disc follows until the last flash. Vault past the claw as it lands. A tight line rips the wok free.',
    weak: 'Wok claw',
    rumour:
      'Uncle left us his fishing house, twenty unpaid bills and one note. “If the crab comes back, don’t let it see the wok.”',
    boast: 'Dora, the wok is moving.',
    reply: 'Enzo, the wok is collecting rent.',
    gear: 'Wok shield',
    perk: 'While ready, a vault parries for another 12 frames.',
    favor: 'Start every hunt with a full technique gauge.',
    pair: 'Each clean vault heals 5 health.',
    oath: 'Crack the sea wall and let the old catch through.',
    bottle: [
      'Debt 01. Return the wok. I thought it was a lid. Apparently it was a wedding present.',
      'The crab has punched a hole in the sea wall. I can see a row of abandoned nets beyond it.',
    ],
    relic: 'A blackened handle. The wok goes back into service tonight.',
    storm: 'Cast iron',
  },
  {
    name: 'Mrs Teo',
    title: 'The prickly neighbourhood watch',
    ground: 'Blowfish Market',
    island: 0,
    tag: 'Puffer',
    attacks: ['spit', 'slam', 'fury', 'rush'],
    night: ['fury', 'dive', 'spit', 'wave', 'slam'],
    weak: 'Spiny crown',
    tip: 'Wait between the needles or vault straight through them. Her round belly is slow after a volley.',
    rumour: 'Mrs Teo swallowed the market scales. She fines everyone for being underweight.',
    boast: 'We could feed the whole island.',
    reply: 'She has already eaten it.',
    gear: 'Porcupine coat',
    perk: 'Take a hit and return three times the damage.',
    favor: 'Meals also recharge 35 technique.',
    pair: 'Your ricochet leaves the quarry stunned for a moment.',
    oath: 'Let her guard the dried fish stalls.',
    bottle: [
      'Debt 02. Every market stall got a weight shaped like a little bell. All from the same ship.',
      'Brass batch 82. It hums in the current. Mrs Teo got bigger every time it rang.',
    ],
    relic: 'Rows of loose needles. Please do not sit on this bag.',
    storm: 'Balloon tax',
  },
  {
    name: 'Two Punch Lim',
    title: 'Southpaw of the straits',
    ground: 'Boxing Jetty',
    island: 0,
    tag: 'Shrimp',
    attacks: ['rush', 'twin', 'rush', 'slam', 'wave'],
    night: ['twin', 'rush', 'dive', 'twin', 'spit'],
    weak: 'Hammer shell',
    tip: 'Those mitts throw two punches. Linger outside both rings. The anchor hook can get you back in quickly.',
    rumour: 'A prizefighter with a glass jaw. Unfortunately it belongs to everyone else.',
    boast: 'He offered me a free lesson.',
    reply: 'That was the free lesson.',
    gear: 'Hammer wraps',
    perk: 'Deal 22% more damage at close range.',
    favor: 'Keep a hit string alive twice as long.',
    pair: 'Every fourth hit deals a second hammer blow.',
    oath: 'Sign Lim up to repair the broken pilings.',
    bottle: [
      'Debt 03. The boxing jetty was built for Lim. He tried his first uppercut on a piling. The needle inside rang.',
      'One bell under every pier. I found the shipping register. It had my own signature on the last page.',
    ],
    relic: 'One shed glove. Proprietor accepts no responsibility for holes in furniture.',
    storm: 'The rematch',
  },
  {
    name: 'Sister Stilt',
    title: 'Her royal highness of low tide',
    ground: 'The Reed Chapel',
    island: 1,
    tag: 'Heron',
    attacks: ['dive', 'spit', 'rush', 'dive', 'wave'],
    night: ['rain', 'dive', 'fury', 'rush', 'pulse'],
    weak: 'Flight crest',
    tip: 'She vanishes above the trees to dive. Move on the whistle. A line stays hooked even when she takes off.',
    rumour: 'An egret was elected mayor yesterday. Sister Stilt has demanded a recount.',
    boast: 'That bird is targeting me!',
    reply: 'You did vote for the egret.',
    gear: 'Reed runners',
    perk: 'Move 17% faster and vault 20% further.',
    favor: 'A clean vault resets the vault timer.',
    pair: 'Three seconds of extra attack speed after a clean vault.',
    oath: 'Make Sister Stilt the minister of airways.',
    bottle: [
      'Debt 04. It was easy money fixing bells to the undertow gates. No one asked why a floodgate needed to sing.',
      'From the top of the chapel I saw a shape under the reef. I should have run to get help then.',
    ],
    relic: 'A flight feather that catches the wind even indoors.',
    storm: 'Red election',
  },
  {
    name: 'Copperwire',
    title: 'A live wire, literally',
    ground: 'Lantern Gorge',
    island: 1,
    tag: 'Eel',
    attacks: ['rush', 'pulse', 'rain', 'rush', 'twin'],
    night: ['rain', 'pulse', 'rush', 'wave', 'rain', 'rush'],
    weak: 'Storm fin',
    tip: 'The pulse hits everywhere except the small calm centre. Hang close and use the quiet to charge your anchor.',
    rumour: 'The mains went out after a thunderstorm. One extremely smug eel still has power.',
    boast: 'What’s that burning smell?',
    reply: 'Your hat. Hold still.',
    gear: 'Storm tooth',
    perk: 'Recover 50% more technique from hits.',
    favor: 'Technique attacks hit 30% harder.',
    pair: 'Using a technique calls a lightning strike for 48.',
    oath: 'Run a line from the eel to the night market.',
    bottle: [
      'Debt 05. My little generator went under yesterday. I borrowed some current from a passing eel.',
      'The bells aren’t keeping ships away. They are calling something home. I have to turn them off.',
    ],
    relic: 'A fin that powers the kettle. Hot tea for the first time in weeks.',
    storm: 'Blackout',
  },
  {
    name: 'Admiral Eight',
    title: 'Flagship, captain and crew',
    ground: 'The Sawtooth Wreck',
    island: 1,
    tag: 'Octopus',
    attacks: ['rain', 'spit', 'sweep', 'wave', 'dive'],
    night: ['dive', 'rain', 'pulse', 'fury', 'rain', 'twin'],
    weak: 'Quarterdeck',
    tip: 'Ink drops mark where you were standing. Keep moving until they burst. A broken plate cancels the next cast.',
    rumour: 'A whole fleet went missing on Tuesday. It has been found on a single head.',
    boast: 'He’s asking us to surrender.',
    reply: 'Which hand do I shake?',
    gear: 'Eight-knot braid',
    perk: 'The gold cable window opens at 30 tension instead of 45.',
    favor: 'Enzo can reset a broken cable in half the time.',
    pair: 'Cable breaks trip the quarry for an extra second.',
    oath: 'Ask the Admiral to ferry the schoolchildren.',
    bottle: [
      'Debt 06. I took a diving bell from the wreck. The Admiral sent me a very stern letter in ink.',
      'There is room for one person in the diving bell. Tell Dora and Enzo to stay ashore.',
    ],
    relic: 'A coil of cable thin enough to thread eight needles.',
    storm: 'Mutiny',
  },
  {
    name: 'Pulau',
    title: 'The island that walked away',
    ground: 'Old Customs House',
    island: 2,
    tag: 'Turtle',
    attacks: ['wave', 'rush', 'slam', 'sweep', 'pulse'],
    night: ['pulse', 'rain', 'rush', 'wave', 'twin', 'sweep'],
    weak: 'Coral keel',
    tip: 'The shell shrugs off most hits. Pull a tight line during a charge to expose the keel, then spend your technique.',
    rumour: 'The map says we should be standing on land. The land says it needs a holiday.',
    boast: 'What if it rolls over?',
    reply: 'Then we need a new postcode.',
    gear: 'Banyan buckle',
    perk: 'Start with 35 extra health.',
    favor: 'Each lunch restores 18 extra health.',
    pair: 'Once per fight, survive a lethal hit with 30 health.',
    oath: 'Give the old island a permanent berth.',
    bottle: [
      'Debt 07. The diving bell has a leak. I am writing this in a very small air pocket.',
      'The little island pulled me up for one breath. I saw the dragon caught in my last net. I have a knife.',
    ],
    relic: 'A slab of polished bark. The customs officer has stamped it twice.',
    storm: 'Landfall',
  },
  {
    name: 'The Red Regent',
    title: 'Sovereign of the drowned bells',
    ground: 'Crown of the Deep',
    island: 2,
    tag: 'Dragon',
    attacks: ['rush', 'rain', 'pulse', 'dive', 'fury', 'twin', 'wave'],
    night: ['fury', 'twin', 'pulse', 'rain', 'rush', 'dive', 'wave'],
    weak: 'Bell collar',
    tip: 'After the roar the Regent chains patterns. Save your vault for the last moment of a charge. A tight cable silences the collar.',
    rumour: 'There is a tiny brass diving bell caught in that mane. Someone inside is knocking.',
    boast: 'Those knocks spell “help”.',
    reply: 'Wait. Now he’s asking for coffee.',
    gear: 'Regent scale',
    perk: 'Deal 35% extra damage against an open plate.',
    favor: 'Start with one extra meal.',
    pair: 'Plate breaks refill the technique gauge.',
    oath: 'Let the Regent guard her own sea.',
    bottle: [
      'Debt 08. The knife broke. All I have is a wooden spoon and the racket from this bell.',
      'If you can read this I owe you an apology. And a great deal of rent. Please bring the good coffee.',
    ],
    relic: 'One scale shed in the current. The last bell is finally quiet.',
    storm: 'Coronation',
  },
];
export const prizes = [
  'The wake is safe. The stallkeepers have removed you from the specials board.',
  'Three bronze weights, a fistful of spines and one more unpaid bill.',
  'Lim clears a passage through the roots. Beyond, a bell rings without a rope.',
  'The minister permits flights to the gorge. Someone has left a kettle boiling there.',
  'In the glow of a thousand lamps a wreck rises from the mangroves.',
  'One of the wreck’s cracks is wide enough for a skiff. Set course for the Teeth.',
  'The island turns to face open sea. In the distance, a last bell tolls.',
  'You haul Uncle out of his diving bell. He hugs you both, orders two coffees and quietly hands you the bill.',
];
