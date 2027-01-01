import type { GoldveinState } from './goldvein-game.js';
import { roleFor } from './goldvein-camp.js';

// Dialogue uses a separate hash so playing another line cannot reroll a chamber.
const lines = {
  enter: [
    'Dora, according to my calculations, that is a wall.|Was.',
    'I packed a change of trousers.|For the drill?',
    'Left is west. Right is east.|Down is lunch.',
    'Two miners went in here last year.|And?|Three came out. Lovely wedding.',
    'If we see any fossils, try to leave them in one piece.',
    'Remember our emergency signal?|You screaming my name?',
    'These tunnels are perfectly safe.|Enzo, we haven’t made them yet.',
    'My compass points at buried things.|It’s pointing at your sandwich.',
    'The warranty covers light gardening.|Excellent. Find me a root.',
    'I have a good feeling about this.|That’s the spare fuel tank leaking.',
    'There’s a lovely mineral smell down here.|That’s my brakes.',
    'You marked this bit “deeply suspicious”.|It was shallower yesterday.',
  ],
  critical: [
    'Excellent. We have one extremely important piece of hull left.',
    'Do not sneeze. That rivet is structural.',
    'The gauges all say one.|Optimists.',
    'I can see the outside through the inside.',
    'If I let go of this screw, we become pedestrians.',
    'I’m holding us together with both paws. Could you steer?',
  ],
  hurt: [
    'Were we using that wheel?|Less and less.',
    'Something just fell off.|Lose the receipt.',
    'Small dent. Very local. Most of the left side.',
    'That was the good teacup.',
    'There goes our no-claims bonus.',
    'I think I swallowed a bolt.|Was it brass? We need those.',
    'Is that noise normal?|It is now.',
    'I felt that in my ancestors.',
    'I shall put that under travel expenses.',
    'The left gauge has stopped complaining.|It’s gone, Enzo.',
  ],
  heat: [
    'The seat is toasting my tail.|Take your paw off boost.',
    'Release boost. My lunch just cooked itself.',
    'The thermometer has gone bald.',
    'A short swim would do the boiler wonders.',
    'Cooling down. Please enjoy the smell of hot whiskers.',
  ],
  secret: [
    'A find! I shall label it carefully.|You wrote “thing”.',
    'Treasure!|Give it a minute. Could be a bill.',
    'This belongs in a museum.|So does our drill.',
    'We’re rich!|We owe the workshop four hundred.',
    'It was buried for a reason.|Now it’s in your pocket for a reason.',
    'I felt that in the compass before I heard it.',
    'Bag it, tag it, try not to sit on it.',
    'I love a good hole with something in it.',
    'I told you to turn here.|You told me twelve turns ago.',
    'It’s older than it looks.|Be polite, it can hear you.',
  ],
  mole: [
    'Did that mole just tip us?|Hush money.',
    'A golden mole! Write that down.|He took my pencil.',
    'He’s got a tiny watch.|We made him late.',
  ],
  clear: [
    'We can dig a little longer.|Just one more tunnel.',
    'No survivors.|Enzo, we’re right here.',
    'That went exactly as planned.|Show me the plan.',
    'Listen. Silence.|Your compass is ringing.',
    'Any loot we leave becomes archaeology.',
    'A perfectly tidy job.|There’s a hole in the sky.',
    'All clear. I checked twice.|You blinked twice.',
    'The bill for this is going to be spectacular.',
    'How do we get back?|Back?',
    'Time for tea?|Through a straw, at speed.',
    'Mark the safe route on the map.|You mean the big hole?',
    'Just us, the dirt, and whatever is making that noise.',
  ],
};
const skills = {
  prospector: [
    'I hear something shiny.',
    'That glint is practically shouting.',
    'Compass says yes!',
    'The gold is over there. All of there.',
  ],
  engineer: [
    'That should hold. No sudden movements.',
    'Tightened everything except the budget.',
    'New parts, same noises.',
    'I have repaired the repair.',
  ],
  stormcaller: [
    'Excellent weather for indoor lightning.',
    'I ordered a small cloud.',
    'My ears are picking up radio again.',
    'Grounded! Technically we all are.',
  ],
  naturalist: [
    'Just asking the roots for a small favour.',
    'Mind the seedlings.',
    'Hold still. The garden is thinking.',
    'I knew those seeds would take.',
  ],
  demolitionist: [
    'Tiny, controlled explosion.|Define tiny.',
    'That was the short fuse.',
    'Good news. We have a window.',
    'I made us some elbow room.',
  ],
  gambler: [
    'Double or nothing!|My share too?',
    'Heads we win. Tails we dig harder.',
    'Lucky whiskers, do your thing.',
    'I have a system. Close your eyes.',
  ],
};
const places = [
  ['That tree has a basement.', 'Mind the roots. They hold hands.', 'The stag collects dents.'],
  ['The fish have learned plumbing.', 'Our hull is waterproof, yes?', 'Those scales look expensive.'],
  ['It’s a bit loud for a library.', 'I can hear colours.', 'The wings are tuning up.'],
  ['Hot clay. Mind the pottery.', 'The kiln is still on.', 'Count the scales, Dora.'],
  ['That light has teeth.', 'Something down here is fishing.', 'We’re below the bottom of the sea.'],
  ['That clock is watching us.', 'We are inside a very large watch.', 'Those gears are still turning.'],
  ['The walls have a pulse.', 'Listen to the stone.', 'We found the oldest sound.'],
];
const replies = [
  'Eyes on the map.',
  'Hang on to your hat.',
  'I’ll take the low road.',
  'Tell it we’re visiting.',
  'I’ve got the wheel.',
  'You wanted a field trip.',
];
export function banter(s: GoldveinState, event: keyof typeof lines | 'skill') {
  const n = Math.imul((s.seed ^ s.nextId ^ Math.floor(s.elapsed * 997)) >>> 0, 2654435761) >>> 0;
  if (event === 'enter' && n % 3 === 0)
    return places[s.biomeIndex][(n >>> 8) % 3] + '|' + replies[(n >>> 15) % replies.length];
  const pool = event === 'skill' ? skills[roleFor(s)] : lines[event];
  return pool[(n >>> 8) % pool.length];
}
