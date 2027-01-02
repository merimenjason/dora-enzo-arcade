// The arcade menu's game icons. Each lives at public/arcade/icons/<slug>.png, a 512x512 transparent illustration
// displayed with smooth scaling so its detail stays sharp on high-density screens. <slug> is the
// game's route without the slash; scripts/arcade-icons.py draws them from the pictures in art/arcade-icons. A game not
// listed here (or whose file fails to load) shows the shared cabinet frame with its emoji instead, so a new game
// needs nothing here until its icon exists. To add one: draw public/arcade/icons/<slug>.png and add the slug below.
export const ICONS = new Set([
 'fighter', 'checkpoint-remake', 'checkpoint', 'escape', 'adventure', 'chin-x-pit', 'survival', 'kart',
 'soccer', 'hop', 'dust-bath', 'mountain-retreat', 'paw-buster', 'burrow-town', 'dusty-hollow', 'fluff-forge',
 'fluffstevania', 'clash', 'hay-maze', 'chinchillas-vs-zombies', 'scribble', 'tactics', 'barrage', 'summit',
 'poof', 'express', 'moonlight', 'pinball', 'detectives', 'frontier', 'moonpond', 'saga',
 'kitchen', 'acorn-hand', 'whisker-ware', 'brawl', 'trek', 'cave', 'hunt', 'putt',
 'roll', 'pawhaven', 'disco', 'pebble', 'safari', 'dungeon', 'command', 'hayloft',
 'parade', 'prism', 'seedstorm', 'driftwood', 'ropeclimb', 'echo', 'snowdrift', 'meadow',
 'bridges', 'pottery', 'stars', 'orbit', 'pips', 'fold', 'fort', 'curl',
 'honey', 'powder', 'cubby', 'kite', 'shadow', 'clatter', 'market', 'band',
 'tide', 'rally', 'pass', 'smash', 'deep', 'skate', 'balloon', 'glider',
 'clocktower', 'tether', 'frame', 'order', 'coin', 'smith', 'combo', 'space',
 'rulebook', 'snowball', 'league', 'misprint', 'clinic', 'bellspire', 'overclock', 'cloudsteel',
 'salt-dust', 'brinelight', 'above-and-below', 'every-creature', 'after-dark', 'highburrow', 'cloudpop', 'straits',
 'jade-street', 'tembusu', 'lookout-ridge', 'kopi', 'dragon-playground', 'moth-hoop', 'tambak', 'neon-lane',
 'jong', 'squall', 'durian-runtuh', 'cosmic-odyssey', 'lapis', 'still-warm', 'chope', 'skyline', 'iron-whisker', 'whiskerwatch', 'whisker-smash', 'critter-cup', 'velvet-drift', 'bullet-slice', 'gourd-fever', 'andes-wings', 'ancient-gourd', 'takraw', 'the-ship', 'haw-par', 'court-clerk', 'lost-and-found', 'otter-defence', 'karung-guni', 'shadow-parade', 'battle-chins', 'nine-lives-high', 'hawker-heights', 'platform-pals', 'same-rain', 'matchbox', 'block-88', 'merlion', 'black-ice', 'sunspoke', 'lotus-leap', 'claw-current', 'bao-belt', 'copper-canyon', 'road-has-teeth', 'halleys-backhand',
 'kelong', 'borrowed-trouble', 'estate-sale', 'last-jam', 'two-tonne', 'lend-me-your-thunder', 'crown-of-the-gasing', 'nice-quiet-hill', 'goldvein', 'definitely-not-sheep', 'silkspine', 'prismkeep', 'tinkervale',
]);

export const slugOf = (href: string) => href.replace(/^\//, '');
export const iconFor = (href: string) => (ICONS.has(slugOf(href)) ? `/arcade/icons/${slugOf(href)}.png` : null);

// The menu's subtitle names the collection's size in words ("One hundred and twelve ways to play."), worked out from
// GAMES so adding a game never means editing it.
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export function inWords(n: number): string {
 if (n < 20) return ONES[n];
 if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
 if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' and ' + inWords(n % 100) : '');
 return String(n);
}
