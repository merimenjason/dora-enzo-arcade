// Block 88: the people. What each home does, how loud it is, what it might want, the words that give it away, and what becomes
// of it. Words only; the rules are in lib/block-88-game.ts.

export type Who = 'records' | 'wok' | 'piano' | 'bass' | 'erhu' | 'sewing' | 'kettle' | 'baby' | 'kompang' | 'tabla' | 'shower' | 'mahjong' | 'teh' | 'birds' | 'uke' | 'rope';
/** what a home sends through its walls */
export type Trait = 'strings' | 'song' | 'beat' | 'cooking' | 'child' | 'clatter' | 'elder';
export const TRAITS: Trait[] = ['strings', 'song', 'beat', 'cooking', 'child', 'clatter', 'elder'];
/** one word for each, used everywhere: in the notes, on the card and by Dora */
export const TRAIT: Record<Trait, { name: string; meh: string[] }> = {
  strings: { name: 'strings', meh: ['Nice strings. Not what I was missing.', 'Pretty. I still feel like the only one here.'] },
  song: { name: 'singing', meh: ['Nice voice. Wrong song.', 'I know all the words now. I didn’t want to.'] },
  beat: { name: 'drumming', meh: ['Good beat. My foot likes it. I don’t.', 'Boom boom. Okay. And then?'] },
  cooking: { name: 'cooking', meh: ['Smells good. Now I’m hungry and lonely.', 'They gave me a plate. Very kind. Still not it.'] },
  child: { name: 'children', meh: ['Sweet kid. Took one of my slippers.', 'The small one waved at me. Eleven times.'] },
  clatter: { name: 'clatter', meh: ['Click, clack. I’ve heard worse.', 'Very steady. Like living next to a clock.'] },
  elder: { name: 'old folks', meh: ['Told me about 1965 for an hour.', 'I got advice. I didn’t ask, but I got it.'] },
};
/** a thing they say. `or` is the other way a sensible person could read it; the careful bot doubts itself the same way */
export type Line = { t: string; or: Trait };
/** what an evening is told with: the neighbour, their sound, which way it came and when. Capitals start a sentence */
export type Told = { by: string; By: string; snd: string; Snd: string; via: string; when: string; When: string; /** the first good neighbour, if they have moved away */ old: string; Old: string };
type Tale = (o: Told) => string;
export type Family = {
  name: string; short: string; plays: string; gives: Trait[]; loud: boolean; c: string; wall: string;
  /** what anyone can see, in one line: enough to work out what they bring */ is: string; /** what Enzo hears them doing, and how others speak of it */ act: string; snd: string; /** what is heard instead before their good evening */ early?: { act: string; snd: string };
  alone: string; likes: Partial<Record<Trait, Line>>;
  /** the first good evening, by what they had been missing */ first: Partial<Record<Trait, Tale>>; /** a later evening: that neighbour is still there, or has moved */ stay: Tale; moved: Tale;
  /** the small thing they do, once, for a neighbour who needed them */ kind: string; /** what they say the moment the right neighbour is next door */ yes: string; /** why they want somebody straight above or below them */ ask: (o: Told & { where: 'above' | 'below' }) => string;
  /** what is true instead once their good evening has come */ since: { is?: string; alone: string; sad: string };
  /** why their hours change, if they do */ shift: string;
  /** New Year's Eve, one short line: with a good neighbour, or without */ end: Tale; sad: string; /** the last word on them */ after: Tale;
};
const L = (t: string, or: Trait): Line => ({ t, or });

export const FAMILIES: Record<Who, Family> = {
  records: {
    name: 'Mdm Rosnah', short: 'Mdm Rosnah', plays: 'old records', gives: ['song', 'elder'], loud: false, c: '#e8894a', wall: '#a98bc4', is: 'Seventy-two. Love songs on vinyl.', act: 'Love songs', snd: 'Mdm Rosnah’s love songs', alone: 'Plays side A. Never side B.',
    likes: { strings: L('My husband used to strum along to this one.', 'song'), beat: L('These are for dancing. Nobody taps their feet any more.', 'child'), child: L('My grandchildren are in Perth. So quiet now.', 'elder') },
    first: {
      strings: o => `${o.When} Mdm Rosnah heard ${o.snd} through the ${o.via}, and turned the record over. Side B. She hadn’t played it since the wedding.`,
      beat: o => `${o.Snd} came through the ${o.via}. Mdm Rosnah’s foot tapped. Then the other foot. She put on side B and danced both parts.`,
      child: o => `${o.When} Mdm Rosnah turned the record down to hear ${o.snd} through the ${o.via}. Then she turned it over. Side B.`,
    },
    stay: o => `Mdm Rosnah wrote to Perth: “I have a neighbour now.” There were four pages about ${o.by}.`, moved: o => `Mdm Rosnah opened all her windows and played side B as loud as it goes, so ${o.old} could still hear it.`,
    kind: 'Mdm Rosnah asked which song to play next.',
    yes: 'Aiyah, my foot is moving by itself.', ask: o => `My good ear is the one that points to the ${o.via}. Let me have ${o.by} right ${o.where} me.`, since: { alone: 'Side B is on, turned down low.', sad: 'Side B, turned down low. She left the door open.' },
    shift: 'My programme moved. So I moved.', end: o => `Side B, for ${o.by}. All night.`, sad: 'Side A again. Nobody asked for the other side.', after: o => `Mdm Rosnah is teaching ${o.by} the cha-cha.`,
  },
  wok: {
    name: 'The Lims', short: 'The Lims', plays: 'the wok', gives: ['cooking', 'child'], loud: true, c: '#d8573a', wall: '#e3a94f', is: 'Fried rice, and one small boy.', act: 'Frying', snd: 'the Lims’ wok', alone: 'The boy won’t come to the table.',
    likes: { child: L('Our boy won’t eat. He says nobody to play with.', 'song'), song: L('We cook better with the radio on. The radio died.', 'strings'), beat: L('Stir, stir, toss. Somebody must keep time.', 'clatter') },
    first: {
      child: o => `The Lims’ boy heard ${o.snd} through the ${o.via}. He shouted hello. Somebody shouted back. He had two bowls.`,
      song: o => `${o.Snd} came through the ${o.via} ${o.when}. The Lims threw out the dead radio, and the boy asked for seconds.`,
      beat: o => `${o.When} the Lims tossed the rice in time with ${o.snd}. Not one grain fell. The boy clapped, then ate.`,
    },
    stay: o => `The Lims’ boy carried a covered plate to ${o.by}. He only ate a little of it on the way.`, moved: o => `The Lims’ boy asked where ${o.old} went. He left a bowl out, in case they came back.`,
    kind: 'The Lims came round with a plate. Then a bigger plate.',
    yes: 'Hear that? No, no, don’t stop eating!', ask: o => `Our boy knocks on the ${o.via} with a spoon, hoping. Put ${o.by} right ${o.where} us, so somebody knocks back.`, since: { alone: 'The boy keeps checking the door.', sad: 'The boy tossed the rice. He wanted somebody to see it.' },
    shift: 'We’ve got a stall now. New hours!', end: o => `The boy tosses the rice. ${o.By} counted him in.`, sad: 'The boy ate two spoonfuls and went to bed.', after: o => `The Lims’ boy can fry an egg. ${o.By} ate the first eleven.`,
  },
  piano: {
    name: 'Chloe', short: 'Chloe', plays: 'piano practice', gives: ['child'], loud: false, c: '#6b5fd0', wall: '#d987a0', is: 'Nine years old. One piano book.', act: 'Piano', snd: 'Chloe’s piano', alone: 'One scale. Stops at the same wrong note.',
    likes: { elder: L('My teacher left. I need somebody patient.', 'strings'), strings: L('Mummy says I can stop when somebody plays with me.', 'child'), clatter: L('I keep speeding up. I need something that ticks.', 'beat') },
    first: {
      elder: o => `Chloe hit the wrong note. Through the ${o.via}, ${o.by} said, “Again. Slowly.” She did it again, slowly. It was the right note.`,
      strings: o => `Chloe stopped at the wrong note, like always. Then ${o.snd} came through the ${o.via} and played the right one for her.`,
      clatter: o => `${o.Snd} kept time through the ${o.via}. Chloe slowed down to match, and walked straight past the wrong note.`,
    },
    stay: o => `Chloe has a second book now. She played page one for ${o.by}, twice, because the first time she forgot to breathe.`, moved: o => `Chloe played her scale down the lift shaft, for ${o.old}. A long way off, somebody clapped.`,
    kind: 'Chloe came round with a picture she drew of the two flats.',
    yes: 'I’m not stuck any more!', ask: o => `With ${o.by} right ${o.where} me, I can knock on the ${o.via} when I get it right.`, since: { alone: 'Plays her piece, then waits for a knock.', sad: 'No wrong note. She looked round to see who heard.' },
    shift: 'School holidays! New practice time.', end: o => `No wrong note. ${o.By} heard every one.`, sad: 'Still stops at the same wrong note.', after: o => `Chloe passed Grade 3. ${o.By} dressed up for it.`,
  },
  bass: {
    name: 'Jun Wei', short: 'Jun Wei', plays: 'bass guitar', gives: ['strings'], loud: true, c: '#4f8a4a', wall: '#8fb56a', is: 'Four fat strings and a very big amp.', act: 'Bass guitar', snd: 'Jun Wei’s bass', alone: 'Army bag still packed by the door.',
    likes: { song: L('Bass alone is just boom, boom. I need a melody.', 'strings'), beat: L('No drummer, no band.', 'clatter'), cooking: L('Two years of camp food. I want to smell a real dinner.', 'elder') },
    first: {
      song: o => `Jun Wei turned his amp to face the ${o.via} and played along to ${o.snd}. Then he unpacked his army bag.`,
      beat: o => `${o.When} Jun Wei found the beat in ${o.snd}, through the ${o.via}, and stayed on it for an hour. Band found. Bag unpacked.`,
      cooking: o => `The smell came through the ${o.via}. Jun Wei followed it to the door of ${o.by}, with his own spoon. Then he unpacked his army bag.`,
    },
    stay: o => `Jun Wei wrote a song. It has two notes. He says the rest of it is ${o.by}.`, moved: o => `Jun Wei turned the amp to face the lift, so ${o.old} would know he was in.`,
    kind: 'Jun Wei fixed the doorbell. It plays a bass line now.',
    yes: 'Eh. That fits. That really fits.', ask: o => `A bass goes straight up and down, not sideways. I want ${o.by} right ${o.where} me, to catch it.`, since: { alone: 'Unpacked. Playing both parts himself.', sad: 'Unpacked, in tune, and playing to the fridge.' },
    shift: 'Got a job! New hours.', end: o => `Bag unpacked. He and ${o.by} have a band name.`, sad: 'Army bag still packed. Still by the door.', after: o => `Jun Wei and ${o.by} played the void deck. Nine people came. Two stayed.`,
  },
  erhu: {
    name: 'Uncle Seng', short: 'Uncle Seng', plays: 'the erhu', gives: ['strings', 'elder'], loud: false, c: '#c23b3b', wall: '#e6b65c', is: 'Sixty-eight. Keeps his erhu in tune.', act: 'Erhu', snd: 'Uncle Seng’s erhu', early: { act: 'Tuning the erhu', snd: 'Uncle Seng’s tuning' }, alone: 'Tunes the erhu. Never plays it.',
    likes: { child: L('I don’t play already. Last time, I taught the small ones.', 'elder'), cooking: L('I don’t play already. She used to call me from the kitchen.', 'song'), song: L('I don’t play already. Nobody sings the old ones.', 'elder') },
    first: {
      child: o => `Uncle Seng hadn’t played since his wife passed. ${o.When} he listened to ${o.snd} through the ${o.via} for a long time. Then he picked it up.`,
      cooking: o => `${o.When} the smell came through the ${o.via} from ${o.by}, and for a second Uncle Seng thought she was calling him to eat. He picked up the erhu, to answer.`,
      song: o => `${o.Snd} came through the ${o.via}. It was an old one. Uncle Seng knew the second part. He picked up the erhu, and played it.`,
    },
    stay: o => `Uncle Seng put his wife’s photo on the side of the room that faces ${o.by}. “So she can listen also.”`, moved: o => `Uncle Seng played a little louder tonight. ${o.Old} moved, he said, but not so far.`,
    kind: 'Uncle Seng came round and tuned the doorbell.',
    yes: 'One more time. I’m listening.', ask: o => `My wife and I used to sit and listen to the ${o.via}. I’d like ${o.by} to be right ${o.where} me.`, since: { is: 'Sixty-eight. Plays the erhu.', alone: 'Plays, stops, and listens.', sad: 'He plays tonight, to the photo.' },
    shift: 'Old man, new habit. Don’t ask.', end: o => `He plays every evening now. Tonight, for ${o.by}.`, sad: 'The erhu is in tune. He didn’t play it.', after: o => `Uncle Seng takes one student. Ask ${o.by} who.`,
  },
  sewing: {
    name: 'Mrs Fernandez', short: 'Mrs Fernandez', plays: 'the sewing machine', gives: ['clatter', 'elder'], loud: true, c: '#5fa08c', wall: '#e0b562', is: 'Seventy-four. Her machine rattles.', act: 'Sewing', snd: 'Mrs Fernandez’s sewing machine', alone: 'Grey curtains, one after another.',
    likes: { song: L('Forty years I sew. The radio was my best friend.', 'clatter'), child: L('So many little dresses, and nobody little to try them.', 'elder'), cooking: L('When I sew I forget to eat. Somebody should remind me.', 'elder') },
    first: {
      song: o => `${o.Snd} came through the ${o.via}, and Mrs Fernandez put the grey cloth away. She cut something red, and hung it outside for everyone.`,
      child: o => `Mrs Fernandez heard ${o.snd} through the ${o.via}. Grey is no colour for a child, she said. She cut something red, and hung it outside.`,
      cooking: o => `${o.When} the smell came through the ${o.via} from ${o.by}. Mrs Fernandez stopped, and ate. Then she cut something red, and hung it outside for everyone.`,
    },
    stay: o => `Mrs Fernandez made ${o.by} a jacket. She guessed the size through the wall. It fits.`, moved: o => `Mrs Fernandez sewed one extra flag, and sent it to wherever ${o.old} lives now.`,
    kind: 'Mrs Fernandez hemmed the curtains without being asked.',
    yes: 'Now that is a proper neighbour.', ask: o => `My knees don’t do corridors. With ${o.by} right ${o.where} me, I can send things on a string.`, since: { alone: 'Sewing something red. Keeps looking at the wall.', sad: 'Flags on every floor. She hung them all herself.' },
    shift: 'Big order. Whole block of curtains.', end: o => `Flags on every floor. The best one is for ${o.by}.`, sad: 'Grey curtains. Very straight. Very grey.', after: o => `Mrs Fernandez has retired twice. ${o.By} found her new sign: OPEN.`,
  },
  kettle: {
    name: 'Popo Lim', short: 'Popo Lim', plays: 'the kettle', gives: ['cooking', 'elder'], loud: false, c: '#e07f9d', wall: '#8cc3ad', is: 'Eighty-one. Always steaming kueh.', act: 'Steaming kueh', snd: 'Popo Lim’s kettle', alone: 'Makes two cups. Drinks one.',
    likes: { elder: L('I always make two cups. Sixty years’ habit.', 'child'), clatter: L('My old flat was above a mahjong shop. I slept so well.', 'song'), child: L('Too much kueh, and nobody small to finish it.', 'cooking') },
    first: {
      elder: o => `Popo Lim made two cups and carried one to ${o.by}. She came back an hour later with an empty cup and a lot of news.`,
      clatter: o => `${o.Snd} came through the ${o.via}. Popo Lim said it sounded like home, and poured the second cup for whoever was making it.`,
      child: o => `Popo Lim followed ${o.snd} with a plate of kueh. There were twelve pieces. She came back with the plate.`,
    },
    stay: o => `Popo Lim doesn’t knock any more. She has her own chair with ${o.by}, and her own cup.`, moved: o => `Popo Lim took the lift with a cup in each hand, looking for ${o.old}.`,
    kind: 'Popo Lim came round with a cup of tea.',
    yes: 'Wait, wait. I’ll get the other cup.', ask: o => `I send tea by basket, out of the window. It only goes up and down, so ${o.by} must be right ${o.where} me.`, since: { alone: 'The second cup is poured, and waiting.', sad: 'Two cups, poured. She’s listening for the door.' },
    shift: 'I sleep less now. So, more kueh.', end: o => `Two cups. The other one is for ${o.by}.`, sad: 'Two cups. One is getting cold.', after: o => `Popo Lim bought a third cup. ${o.By} had brought a friend.`,
  },
  baby: {
    name: 'The Nairs', short: 'The Nairs', plays: 'the music box', gives: ['child'], loud: false, c: '#6fb3d9', wall: '#a9cbe0', is: 'One baby. One music box.', act: 'Music box', snd: 'the Nairs’ music box', alone: 'Awake. All of them. Since Tuesday.',
    likes: { strings: L('She sleeps if somebody plucks something soft. We can’t.', 'song'), song: L('She only sleeps when she’s sung to. We sing very badly.', 'strings'), elder: L('First baby. We need someone who knows what to do.', 'cooking') },
    first: {
      strings: o => `${o.Snd}, through the ${o.via}. Baby Nair yawned, and slept. Her parents sat on the floor and didn’t dare to move.`,
      song: o => `${o.Snd} came through the ${o.via}. The Nairs stopped singing, out of respect. Baby Nair was asleep before the chorus.`,
      elder: o => `${o.By} came to the door, looked at the baby, and turned her the other way up. She burped. She slept. The Nairs cried a bit.`,
    },
    stay: o => `Baby Nair laughed for the first time, at ${o.by}. Her parents have been trying to get her to do it again.`, moved: o => `Baby Nair kept looking at the ${o.via} where ${o.old} used to be. The Nairs waved for her.`,
    kind: 'The Nairs brought a photo of the baby. Then forty more.',
    yes: 'Shh. She’s smiling. Nobody move.', ask: o => `She lies on her back all day and listens to the ${o.via}. We’d love ${o.by} right ${o.where} us.`, since: { alone: 'Baby is awake again, looking for somebody.', sad: 'Baby’s first fireworks. She cried at every one.' },
    shift: 'She has decided on a new bedtime.', end: o => `Asleep, through all of this. Thank you, ${o.by}.`, sad: 'Awake. All of them. Still.', after: o => `Baby Nair’s first word was meant to be “Amma”. It was ${o.by}.`,
  },
  kompang: {
    name: 'The Rahmat cousins', short: 'The Rahmats', plays: 'kompang drums', gives: ['beat'], loud: true, c: '#d9a02c', wall: '#d77f8e', is: 'Two cousins, three drums.', act: 'Drumming', snd: 'the Rahmats’ drums', alone: 'The third drum is still in its bag.',
    likes: { cooking: L('Practise first, eat after. But where’s the eat?', 'elder'), clatter: L('We always go out of time. We need something steady.', 'beat'), beat: L('Two of us is not enough. We need another drummer.', 'clatter') },
    first: {
      cooking: o => `The third cousin quit in June, over lunch. ${o.When} he smelt what ${o.by} had on the stove, and picked up his drum.`,
      clatter: o => `The third cousin quit in June, over who was rushing. ${o.When} all three played to ${o.snd}, and nobody was. He’s back.`,
      beat: o => `${o.By} answered them through the ${o.via}. The third cousin heard it from the bus stop, and ran up to join in.`,
    },
    stay: o => `The Rahmats got booked for a wedding, their first. They tried the whole set on ${o.by}. Twice.`, moved: o => `The Rahmats drummed on the stairs, all the way to where ${o.old} lives now. Nobody complained.`,
    kind: 'The Rahmats carried a sofa up. All of it, in one go.',
    yes: 'Hear that? Get the drums!', ask: o => `Drums shake the pictures off a wall. A ${o.via} can take it. Put ${o.by} right ${o.where} us!`, since: { is: 'Three cousins, three drums.', alone: 'All three are home. Nobody to tell them when to start.', sad: 'All three drums, and nobody to dance.' },
    shift: 'Wedding season. New practice time!', end: o => `All three drums. Saturday’s wedding has a table for ${o.by}.`, sad: 'Two cousins. The third drum has a plant on it.', after: o => `The Rahmats have nine weddings booked. ${o.By} went to six.`,
  },
  tabla: {
    name: 'Arjun', short: 'Arjun', plays: 'the tabla', gives: ['beat'], loud: true, c: '#b8693a', wall: '#7fb7a2', is: 'Nineteen. An exam. Two tabla drums.', act: 'Tabla', snd: 'Arjun’s tabla', alone: 'Says “dha?” to the wall. Back to his notes.',
    likes: { beat: L('I drum, “Dha dhin dhin dha?” Nobody drums back.', 'clatter'), elder: L('My grandfather used to nod along. I play better then.', 'child'), strings: L('Tabla alone is only half the music.', 'song') },
    first: {
      beat: o => `Arjun put his notes away and asked the ${o.via}, “Dha dhin dhin dha?” ${o.Snd} answered. They argued like that for an hour, very happily.`,
      elder: o => `Arjun played his exam piece to the ${o.via}. ${o.By} listened to all of it, then said, “Faster at the end.” “Dha,” said Arjun. It means yes.`,
      strings: o => `${o.Snd} came through the ${o.via} ${o.when}. Arjun closed his notes. “Dha!” he told the ${o.via}. So that’s where the other half was.`,
    },
    stay: o => `Arjun’s exam was today. He pretended ${o.by} was next door, and said “dha” when he meant “good morning”. He passed.`, moved: o => `Arjun tapped “dha dhin dhin dha?” on the lift door, for ${o.old}. Three floors answered.`,
    kind: 'Arjun taught them to say hello in tabla. It’s “dha”.',
    yes: '“Dha dhin dhin dha!” That means yes.', ask: o => `I tap a question on the ${o.via}, and wait. Put ${o.by} right ${o.where} me, and I’ll get an answer.`, since: { is: 'Nineteen. Says hello in tabla.', alone: 'Asked the wall, “Dha?” The wall didn’t know.', sad: 'Exam over. “Dha,” he told the wall.' },
    shift: 'Exam moved. Everything moved.', end: o => `“Dha!” at midnight. ${o.By} said it back.`, sad: 'Exam tomorrow. He asked the wall, “Dha?”', after: o => `The postman, the lift man and ${o.by} all say “dha” now.`,
  },
  shower: {
    name: 'Mr Goh', short: 'Mr Goh', plays: 'singing in the shower', gives: ['song'], loud: true, c: '#4aa564', wall: '#6db4b8', is: 'Sings loudly. Only in the shower.', act: 'Shower singing', snd: 'Mr Goh’s singing', alone: 'Curtain shut. Stops if anyone walks past.',
    likes: { clatter: L('I only sing when there’s some noise to hide under.', 'beat'), beat: L('If somebody held the beat, maybe I’d sing out.', 'strings'), strings: L('I’m not a singer. Unless… got accompaniment?', 'beat') },
    first: {
      clatter: o => `Mr Goh sang under ${o.snd}, where nobody could hear. Then it stopped. He didn’t. He pulled the curtain open.`,
      beat: o => `${o.Snd} counted him in through the ${o.via}. Mr Goh pulled the curtain open and sang the last verse with both arms out.`,
      strings: o => `${o.When} ${o.snd} played the opening through the ${o.via}, and waited. So Mr Goh opened the curtain, and sang.`,
    },
    stay: o => `Mr Goh signed up for the community centre contest. He put ${o.by} down as next of kin.`, moved: o => `Mr Goh sang up the pipe tonight, all the way to ${o.old}. Requests came back down.`,
    kind: 'Mr Goh sang a birthday song at the door. It wasn’t anybody’s birthday.',
    yes: '♪ Oh! Is that for me? ♪', ask: o => `My shower pipe is the best microphone in the block. I want ${o.by} right ${o.where} me, on the other end.`, since: { is: 'Sings loudly. Curtain open now.', alone: 'Curtain open a little. Singing to the tiles.', sad: 'Curtain open. He sang to the shampoo.' },
    shift: 'New boss. New shower time.', end: o => `Curtain open, both arms out, with ${o.by} on backing.`, sad: 'Curtain shut. He stopped after one line.', after: o => `Mr Goh came second. ${o.By} had a word with the judges.`,
  },
  mahjong: {
    name: 'The Tan sisters', short: 'The Tans', plays: 'mahjong tiles', gives: ['clatter'], loud: true, c: '#7d6ab0', wall: '#93b98a', is: 'Three sisters. A score since 1988.', act: 'Mahjong', snd: 'the Tan sisters’ tiles', alone: 'Three sisters, four chairs. The score is on the wall.',
    likes: { song: L('Our games were so lively, with the old songs on.', 'elder'), cooking: L('Three hours of tiles, and nobody brings supper.', 'elder'), elder: L('Three sisters, four chairs. We miss the old rules.', 'clatter') },
    first: {
      song: o => `${o.Snd} came through the ${o.via}. It was their song. The youngest Tan rang the eldest, who left six years ago owing $4.40. “I have it in coins,” she said.`,
      cooking: o => `${o.By} brought supper for four. There were three of them. So the Tans rang the eldest, who left six years ago owing $4.40. She came. She brought the coins.`,
      elder: o => `${o.By} settled the argument about the East Wind. It was six years old, and worth $4.40. The eldest Tan came home that night, and paid.`,
    },
    stay: o => `The Tan sisters wrote ${o.by} on the wall, under the score. Nobody but a Tan has been on that wall since 1988.`, moved: o => `The Tan sisters kept a seat for ${o.old}. The lift takes four minutes. They waited.`,
    kind: 'The Tan sisters gave a mahjong lesson. It cost eleven dollars.',
    yes: 'Pong! Somebody write that down.', ask: o => `Our eldest used to live right ${o.where} us. It’s too quiet there now. Give it to ${o.by}.`, since: { is: 'Four sisters. A score since 1988.', alone: 'Four sisters, and nobody to show off to.', sad: 'Four sisters. They miss having someone to beat.' },
    shift: 'Sister’s knees. New game time.', end: o => `Four sisters. ${o.By} wrote tonight’s score on the wall.`, sad: 'Three sisters, four chairs.', after: o => `The Tans’ wall was painted over, except for the score. And ${o.by}.`,
  },
  teh: {
    name: 'Raju', short: 'Raju', plays: 'teh tarik', gives: ['cooking'], loud: false, c: '#b5743f', wall: '#d9a27a', is: 'Twenty-six. Fries roti, pulls teh.', act: 'Roti and teh', snd: 'Raju’s roti pan', alone: 'Pulls one glass, pours it away.',
    likes: { clatter: L('At my stall, always cups, spoons, tiles. Here, nothing.', 'song'), elder: L('The old uncles used to sit till closing.', 'child'), beat: L('Tea must be pulled to a beat. Higher, higher, higher!', 'clatter') },
    first: {
      clatter: o => `Raju shut his eyes. With ${o.snd} coming through the ${o.via}, it was his old stall again. He pulled a teh from floor to ceiling.`,
      elder: o => `${o.By} came for one teh and stayed for three. Raju wiped the table twice. It was already clean. He was just happy.`,
      beat: o => `${o.When} ${o.snd} came through the ${o.via}, and the tea went higher, higher, up to the ceiling. Not one drop fell.`,
    },
    stay: o => `Raju painted a sign: RAJU’S, OPEN. Under it, smaller: ${o.by}, reserved.`, moved: o => `Raju kept ${o.old}’s glass on the shelf. Nobody else may use it.`,
    kind: 'Raju already knows the usual order.',
    yes: 'Sit, sit! First glass is on me.', ask: o => `I send the tea by pulley. With ${o.by} right ${o.where} me, it arrives hot.`, since: { alone: 'One glass pulled, one stool wiped. Nobody yet.', sad: 'The stall is open. One stool, one glass.' },
    shift: 'Customers want supper. So, supper.', end: o => `Open till late. First glass to ${o.by}, on the house.`, sad: 'Pulls one glass. Pours it away.', after: o => `Raju’s now has six stools. The good one is for ${o.by}.`,
  },
  birds: {
    name: 'Pak Hamid', short: 'Pak Hamid', plays: 'his songbird, Manis', gives: ['song', 'elder'], loud: false, c: '#5d8f7a', wall: '#b9c98a', is: 'Seventy. Hums to his bird all day.', act: 'Birdsong', snd: 'Pak Hamid’s bird', early: { act: 'Humming to the bird', snd: 'Pak Hamid’s humming' }, alone: 'The cage is covered. He hums to it.',
    likes: { strings: L('Manis won’t sing here. Next door used to have a guitar.', 'song'), song: L('Manis only sings when something sings back.', 'strings'), child: L('Manis likes small voices. She thinks they’re birds.', 'song') },
    first: {
      strings: o => `Pak Hamid took the cloth off the cage. ${o.Snd} came through the ${o.via}. Manis put her head on one side, and sang.`,
      song: o => `${o.When} Manis heard ${o.snd} through the ${o.via}. She corrected one note. Then she sang the whole thing, to show how it goes.`,
      child: o => `Manis heard ${o.snd} through the ${o.via}. Pak Hamid took off the cloth. She sang as if she’d found her sisters.`,
    },
    stay: o => `Manis has learnt something new from ${o.by}. Pak Hamid says it’s music. It’s mostly the doorbell.`, moved: o => `Manis sang towards the ${o.via} for an hour. Pak Hamid carried her cage up and down until she found ${o.old}.`,
    kind: 'Pak Hamid brought one feather, for luck.',
    yes: 'Manis, did you hear that?', ask: o => `Manis sings to the ${o.via}. I want ${o.by} right ${o.where} me, so somebody hears all of it.`, since: { is: 'Seventy. He hums, his bird sings.', alone: 'Manis sings one line, and waits for the next.', sad: 'Manis sang. Then she put her head under her wing.' },
    shift: 'Manis wakes when she wants.', end: o => `Cage open. Manis sings with ${o.by}.`, sad: 'The cage is covered. Not a peep.', after: o => `Manis won at Kebun Baru. Pak Hamid thanked ${o.by} in the speech.`,
  },
  uke: {
    name: 'Nurse Wei Ling', short: 'Wei Ling', plays: 'the ukulele', gives: ['strings'], loud: false, c: '#7a8fd0', wall: '#9fa8d6', is: 'A nurse with a small ukulele.', act: 'Ukulele', snd: 'Wei Ling’s ukulele', alone: 'Off shift. Biscuits for dinner.',
    likes: { cooking: L('I come home from the ward and eat biscuits.', 'elder'), elder: L('I look after everybody’s grandma except mine.', 'child'), song: L('I know four chords. Someone else please do the tune.', 'strings') },
    first: {
      cooking: o => `There was a hot dinner outside Wei Ling’s door, from ${o.by}. She ate it standing up. Then she played all four chords. Then a fifth.`,
      elder: o => `${o.By} asked Wei Ling if she had eaten. Nobody had asked all week. She played four chords for them. Then a fifth.`,
      song: o => `${o.Snd} came through the ${o.via}. Wei Ling had the chords for it. All four. Then she found out it needed a fifth.`,
    },
    stay: o => `Wei Ling fell asleep in the middle of a song. ${o.By} finished it, very quietly.`, moved: o => `Wei Ling took the ukulele to work. The ward has now heard all about ${o.old}.`,
    kind: 'Wei Ling checked everybody’s blood pressure on the way in.',
    yes: 'I was going to sleep. I’ll stay up.', ask: o => `After a night shift I never know what time it is. With ${o.by} right ${o.where} me, I’d know by the ${o.via}.`, since: { alone: 'Five chords, and a biscuit.', sad: 'Five chords, and noodles for one.' },
    shift: 'New roster. Don’t talk to me about it.', end: o => `Off duty. Five chords, and ${o.by} on the tune.`, sad: 'Biscuits for dinner. On New Year’s Eve.', after: o => `Wei Ling plays for the ward on Fridays. ${o.By} taught her the ending.`,
  },
  rope: {
    name: 'Danish', short: 'Danish', plays: 'his skipping rope', gives: ['beat', 'child'], loud: true, c: '#e0683a', wall: '#8ec7c0', is: 'Ten years old. Skips like a drummer.', act: 'Skipping', snd: 'Danish’s skipping rope', alone: 'Counts to nine. Trips on ten.',
    likes: { beat: L('I need a beat for my double-unders!', 'clatter'), child: L('Nobody here is my size.', 'beat'), cooking: L('I can smell curry from the carpark. Which floor?', 'elder') },
    first: {
      beat: o => `${o.Snd} came through the ${o.via}. Danish skipped to it. Ten. Eleven. He got to eighty-eight, and lay on the floor, laughing.`,
      child: o => `Danish always trips on ten. ${o.When} he heard ${o.snd} through the ${o.via}, forgot to count, and got to eighty-eight.`,
      cooking: o => `Danish found the curry. It was ${o.by}. After two plates he skipped to eighty-eight, then had to lie down.`,
    },
    stay: o => `Danish is teaching ${o.by} to skip. It is going very badly, and nobody wants to stop.`, moved: o => `Danish skipped along every corridor in the block, until ${o.old} looked out.`,
    kind: 'Danish carried the shopping up. He only dropped the eggs.',
    yes: 'Did you see that? Watch again!', ask: o => `Somebody has to count my jumps through the ${o.via}. I pick ${o.by}! Right ${o.where} me!`, since: { alone: 'Got to forty. Nobody saw.', sad: 'Eighty-eight. He had to count them himself.' },
    shift: 'Competition coming! New training time!', end: o => `Eighty-eight, and ${o.by} counted every one.`, sad: 'Seven. Eight. Nine. Trips on ten.', after: o => `Danish came third in Tampines. He gave ${o.by} the medal, for safety.`,
  },
};
export const WHO = Object.keys(FAMILIES) as Who[];
/** what somebody shouts at a neighbour who is loud while they rest */
export const SHOUT: Record<Trait, string> = { strings: 'Turn that thing down!', song: 'Some people are sleeping!', beat: 'My ceiling is falling down!', cooking: 'Who fries at this hour?', child: 'No jumping at this hour!', clatter: 'Click, clack, at this hour!', elder: 'At this hour!' };

/** every duet has a name */
export const NAMED: Record<string, string> = {
  'baby+bass': 'Low Lullaby', 'baby+birds': 'Dawn Feed', 'baby+erhu': 'Two Strings to Sleep', 'baby+kettle': 'Popo Knows', 'baby+kompang': 'She was JUST asleep',
  'baby+mahjong': 'PONG!', 'baby+piano': 'Twinkle', 'baby+records': 'Lullaby, Side B', 'baby+rope': 'Small and Smaller', 'baby+sewing': 'Very Small Dresses',
  'baby+shower': 'Lullaby with Echo', 'baby+uke': 'Night Nurse', 'baby+wok': 'First Solid Food', 'bass+birds': 'Perch and Pluck', 'bass+erhu': 'Low and Lonely',
  'bass+kettle': 'Home from Camp', 'bass+kompang': 'Block Party', 'bass+piano': 'Left Hand, Right Hand', 'bass+records': 'Slow Dance', 'bass+rope': 'Jump on One',
  'bass+shower': 'Tenor and Bass', 'bass+tabla': 'Rhythm Section', 'bass+teh': 'Teh and a Low E', 'bass+uke': 'Big String, Small String', 'bass+wok': 'Cookhouse Blues',
  'birds+erhu': 'Two Old Birds', 'birds+kettle': 'Whistle Whistle', 'birds+mahjong': 'Sparrow Tiles', 'birds+piano': 'Bird Practice', 'birds+records': 'Early Radio',
  'birds+rope': 'Skip and Tweet', 'birds+sewing': 'Feathers and Thread', 'birds+shower': 'The Two Tenors', 'birds+tabla': 'Raga for a Small Bird', 'birds+teh': 'Kopitiam Chorus',
  'birds+uke': 'Morning Song', 'birds+wok': 'Early Birds', 'erhu+kettle': 'Tea for Two', 'erhu+mahjong': 'Sad song, loud tiles', 'erhu+piano': 'The Lesson',
  'erhu+records': 'The Old Ones', 'erhu+rope': 'Slow, Slow, Skip', 'erhu+shower': 'Two lead singers', 'erhu+tabla': 'Bow and Drum', 'erhu+teh': 'Teh for the Teacher',
  'erhu+uke': 'Six Strings Between Them', 'erhu+wok': 'Dinner Bell', 'kettle+kompang': 'Drum Roll, Kueh', 'kettle+mahjong': 'The Old Flat', 'kettle+piano': 'Kueh After Scales',
  'kettle+records': 'Two Cups, One Record', 'kettle+rope': 'Kueh Run', 'kettle+sewing': 'Steam and Iron', 'kettle+shower': 'Who used the hot water?', 'kettle+tabla': 'Eat First, Study Later',
  'kettle+teh': 'The Tea Dispute', 'kettle+uke': 'Eat, Nurse, Eat', 'kettle+wok': 'Supper’s Ready', 'kompang+mahjong': 'Drums and Dragons', 'kompang+piano': 'Lost the beat',
  'kompang+records': 'Wedding Album', 'kompang+rope': 'Drum and Jump', 'kompang+sewing': 'Boom and Bobbin', 'kompang+shower': 'Enter the Groom', 'kompang+tabla': 'Drum Talk',
  'kompang+teh': 'Pull and Pound', 'kompang+wok': 'Wedding Lunch', 'mahjong+piano': 'Tick, Tock, Tile', 'mahjong+records': 'Golden Oldies Table', 'mahjong+sewing': 'Click and Stitch',
  'mahjong+shower': 'Winning Hand', 'mahjong+teh': 'Supper Break', 'mahjong+wok': 'Four Plates, Four Sisters', 'piano+records': 'Side A', 'piano+rope': 'Playtime',
  'piano+sewing': 'The Metronome', 'piano+uke': 'Little Fingers', 'piano+wok': 'Play and Eat', 'records+rope': 'Cha-Cha Jump', 'records+sewing': 'The needle skips',
  'records+shower': 'Old Favourites', 'records+tabla': 'Bollywood Matinee', 'records+teh': 'Stall Radio', 'records+uke': 'Song for Mr Rosnah', 'records+wok': 'Radio Kitchen',
  'rope+sewing': 'Growing Pains', 'rope+shower': 'Encore, Uncle!', 'rope+tabla': 'Double Under', 'rope+teh': 'One Teh, Extra Jump', 'rope+wok': 'Two Bowls Each',
  'sewing+shower': 'Hum and Hem', 'sewing+tabla': 'Needle Raga', 'sewing+teh': 'Eat, Then Sew', 'sewing+uke': 'Mending Song', 'sewing+wok': 'Stir and Stitch',
  'shower+tabla': 'Shower Raga', 'shower+uke': 'Bathroom Unplugged', 'shower+wok': 'Steam and Sizzle', 'tabla+teh': 'Pull to Sixteen', 'tabla+uke': 'The Other Half', 'tabla+wok': 'Stir-Fry Solo',
  'teh+uke': 'Supper After Shift', 'teh+wok': 'Two Cooks', 'uke+wok': 'Hot Dinner',
};
export const NAMED_ROW: Record<string, string> = {
  'records+sewing': 'The needle skips', 'baby+kompang': 'She was JUST asleep', 'baby+mahjong': 'PONG!', 'erhu+mahjong': 'Sad song, loud tiles', 'erhu+shower': 'Two lead singers', 'kompang+piano': 'Lost the beat', 'kettle+shower': 'Tea and a tenor', 'bass+uke': 'Off duty, off key',
};
