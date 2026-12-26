/** Every card in the game. Numbers in the text come from the same place as the numbers in the fight, so they cannot drift apart. */
import { T } from '../config/tuning';
import type { Shape } from './hex';
import type { Tag } from './types';

/** How folk fight. */
export type Act = 'strike' | 'cleave' | 'shoot' | 'lob' | 'heal' | 'chain' | 'beam' | 'slam' | 'dash' | 'leap' | 'none';
export interface Folk {
  hp: number; dmg: number; /** Seconds between blows. */ every: number; act: Act;
  /** For those who fight from afar, in hexes. */
  range?: number;
  /** How far from home they go after something, in metres. */
  leash?: number;
  speed?: number; /** How much room they take up. */ wide?: number;
  /** Radius of blows that hit everything near, in metres. */
  area?: number;
  burn?: number; slow?: number; stun?: number;
  /** How many monsters they can keep busy at once. The rest walk on by. One, unless it says so, and one more with each rank. */
  holds?: number;
  /** Which target they like best. */
  likes?: 'first' | 'strong';
}
export interface Built {
  hp: number; shape: Shape;
  /** Walked over instead of round. */
  trap?: boolean;
  dmg?: number; every?: number; /** In hexes. */ range?: number;
}
/** `aim` says what a call needs: a hex anywhere, one of your folk, or nothing. */
export interface Call { aim: 'hex' | 'folk' | 'none'; /** Radius in metres. */ r?: number; /** Only by day, or only by night. */ when?: 'day' | 'night'; /** Gone for good once played. */ once?: boolean }
export interface CardDef {
  k: string; name: string; sort: 'folk' | 'work' | 'call'; cost: number; /** Common, uncommon, rare, guest. */ rare: 0 | 1 | 2 | 3; tags: Tag[];
  /** {n} and {m} are filled in from the numbers for its rank. */
  text: string; n?: [number, number, number]; m?: [number, number, number];
  folk?: Folk; work?: Built; call?: Call;
}

const LIST: CardDef[] = [];
const folk = (k: string, name: string, cost: number, rare: CardDef['rare'], tags: Tag[], f: Folk, text: string, o: Partial<CardDef> = {}) => LIST.push({ k, name, sort: 'folk', cost, rare, tags, text, folk: f, ...o });
const work = (k: string, name: string, cost: number, rare: CardDef['rare'], w: Built, text: string, o: Partial<CardDef> = {}) => LIST.push({ k, name, sort: 'work', cost, rare, tags: [], text, work: w, ...o });
const call = (k: string, name: string, cost: number, rare: CardDef['rare'], c: Call, text: string, o: Partial<CardDef> = {}) => LIST.push({ k, name, sort: 'call', cost, rare, tags: [], text, call: c, ...o });

// Folk of the village.
folk('guard', 'Village Guard', 1, 0, ['guard'], { hp: 120, dmg: 8, every: 1, act: 'strike', holds: 3 }, 'Sturdy. Keeps up to {n} monsters busy, so they do not walk on to the hearth.', { n: [3, 4, 5] });
folk('archer', 'Lookout', 1, 0, ['hunter'], { hp: 45, dmg: 9, every: 1.1, act: 'shoot', range: 4 }, 'Shoots whatever is closest to the hearth.');
folk('woodcutter', 'Woodcutter', 2, 0, ['forge'], { hp: 105, dmg: 14, every: 1.4, act: 'cleave', area: 2.1, holds: 2 }, 'Every swing hits everything in front.');
folk('healer', 'Herb Healer', 2, 0, ['hearth'], { hp: 55, dmg: 9, every: 1.4, act: 'heal', range: 3 }, 'Heals whoever is hurt most.');
folk('farmer', 'Farmer', 1, 0, ['hearth'], { hp: 70, dmg: 6, every: 1.1, act: 'strike' }, 'Earns {n} coins at dawn if still standing.', { n: [2, 3, 5] });
folk('wolf', 'Tamed Wolf', 1, 0, ['wild'], { hp: 55, dmg: 7, every: 0.7, act: 'strike', speed: 4.6, leash: 8 }, 'Fast. Runs a long way out to meet trouble.');
folk('bandit', 'Hired Bandit', 1, 0, ['outlaw'], { hp: 68, dmg: 16, every: 1, act: 'strike', leash: 4.8 }, 'Hits hard, falls easily.');
folk('smith', 'Smith', 2, 0, ['forge', 'guard'], { hp: 110, dmg: 9, every: 1.3, act: 'strike', holds: 2 }, 'Mends works within 2 hexes, {n} health a second.', { n: [6, 10, 16] });
folk('poacher', 'Poacher', 2, 0, ['outlaw', 'hunter'], { hp: 50, dmg: 8, every: 1.3, act: 'shoot', range: 4, burn: 4 }, 'Poisoned arrows do {n} more a second for 4 seconds.', { n: [4, 7, 11] });
folk('pedlar', 'Pedlar', 1, 1, ['outlaw', 'hearth'], { hp: 50, dmg: 0, every: 9, act: 'none' }, 'Does not fight. Monsters that fall within 3 hexes pay {n}% more.', { n: [100, 175, 275] });
folk('tusker', 'Tame Tusker', 2, 1, ['wild', 'guard'], { hp: 150, dmg: 12, every: 1.4, act: 'strike', speed: 3.4, leash: 6, holds: 3 }, 'Charges. The first blow of each fight does {n} times the damage and stuns.', { n: [3, 3, 3] });
folk('horn', 'Horn Blower', 2, 1, ['guard', 'hearth'], { hp: 70, dmg: 0, every: 9, act: 'none' }, 'Does not fight. Folk within 2 hexes strike {n}% faster.', { n: [25, 40, 60] });
folk('miner', 'Old Miner', 2, 1, ['forge', 'outlaw'], { hp: 70, dmg: 16, every: 2.1, act: 'lob', range: 3, area: 2 }, 'Lobs powder kegs that hit everything where they land.');
folk('imp', 'Cinder Imp', 2, 1, ['wild', 'forge'], { hp: 50, dmg: 8, every: 1.6, act: 'lob', range: 3, area: 1.4, burn: 5 }, 'Throws fire. Whatever it hits burns for {n} a second.', { n: [5, 8, 13] });
folk('longbow', 'Longbow', 3, 1, ['hunter', 'guard'], { hp: 55, dmg: 38, every: 2.6, act: 'shoot', range: 6, likes: 'strong' }, 'Shoots a very long way, at whatever has the most health.');
folk('knight', 'Barrow Knight', 3, 1, ['guard'], { hp: 330, dmg: 20, every: 1.5, act: 'strike', speed: 2.2, wide: 0.55, holds: 9 }, 'Every monster within 2 hexes goes for the knight, however many there are.');
folk('keeper', 'Wolf Keeper', 3, 1, ['wild', 'hunter'], { hp: 60, dmg: 9, every: 1.2, act: 'shoot', range: 3 }, 'Two wolves of rank {n} come along each night.', { n: [1, 2, 3] });
folk('witch', 'Snow Witch', 3, 1, ['hearth', 'wild'], { hp: 55, dmg: 10, every: 1.5, act: 'chain', range: 4, slow: 2 }, 'Frost leaps between {n} monsters and slows them.', { n: [3, 4, 5] });
folk('redcloak', 'Red Cloak', 3, 2, ['guard', 'outlaw'], { hp: 170, dmg: 20, every: 0.9, act: 'strike', speed: 3.6, leash: 5.5, area: 2.6, holds: 3 }, 'A hero. Every third blow strikes everything around, twice as hard.');
folk('brute', 'Snow Brute', 4, 2, ['wild', 'forge'], { hp: 330, dmg: 26, every: 2.2, act: 'slam', area: 2.7, wide: 0.7, speed: 2.2, stun: 0.6, holds: 4 }, 'Slams the ground, stunning everything near.');
// Guests, from another game entirely.
folk('quickstep', 'Quickstep', 3, 3, ['guest', 'wild'], { hp: 120, dmg: 15, every: 0.8, act: 'dash', range: 4, speed: 5, holds: 2 }, 'Dashes from monster to monster and hits everything on the way.');
folk('tonnage', 'Tonnage', 4, 3, ['guest', 'guard'], { hp: 340, dmg: 42, every: 2.8, act: 'leap', range: 4, area: 3, wide: 0.65, speed: 2.2, stun: 1, holds: 5 }, 'Leaps on the thickest crowd. The landing stuns.');
folk('plumbline', 'Plumbline', 4, 3, ['guest', 'forge'], { hp: 85, dmg: 20, every: 1.5, act: 'beam', range: 6 }, 'A ruled beam goes through everything in a line.');

// Works.
work('palisade', 'Palisade', 1, 0, { hp: 90, shape: 'line' }, 'Three hexes of wall. Monsters go round if it is not far, or break through.');
work('spikes', 'Spike Trap', 1, 0, { hp: 0, shape: 'pair', trap: true, dmg: 12, every: 0.8 }, 'Two hexes. {n} damage to everything that crosses, again and again.', { n: [12, 20, 32] });
work('snare', 'Bog Snare', 1, 0, { hp: 0, shape: 'patch', trap: true }, 'Three hexes of mud. Monsters in it move at half speed.');
work('tower', 'Watchtower', 2, 0, { hp: 140, shape: 'one', dmg: 11, every: 1, range: 5 }, 'Shoots {n} damage at whatever is closest to the hearth.', { n: [11, 19, 30] });
work('scarecrow', 'Scarecrow', 1, 0, { hp: 130, shape: 'one' }, 'Monsters within 3 hexes attack it before anything else.');
work('brazier', 'Brazier', 2, 0, { hp: 120, shape: 'one', range: 2 }, 'Burns every monster within 2 hexes for {n} a second.', { n: [6, 10, 16] });
work('bell', 'Alarm Bell', 1, 1, { hp: 100, shape: 'one', range: 3 }, 'Rings once a night when monsters come close, stunning all within 3 hexes for {n} seconds.', { n: [2.5, 3.5, 5] });
work('hives', 'Beehives', 1, 1, { hp: 60, shape: 'one', range: 1 }, 'Stings monsters next to it for {n} a second. Break it and the bees come out.', { n: [7, 12, 19] });
work('stonewall', 'Stone Wall', 2, 1, { hp: 230, shape: 'line' }, 'Three hexes of thick wall.');
work('lamp', 'Old Lamp', 2, 1, { hp: 90, shape: 'one', range: 2 }, 'Folk within 2 hexes heal {n} a second.', { n: [4, 7, 11] });
work('fieldforge', 'Field Forge', 3, 1, { hp: 140, shape: 'one', range: 2 }, 'Folk within 2 hexes hit {n}% harder.', { n: [30, 45, 65] });
work('ballista', 'Ballista', 3, 2, { hp: 130, shape: 'one', dmg: 45, every: 3, range: 7 }, 'A huge bolt goes through everything in a line for {n} damage.', { n: [45, 76, 120] });

// Calls.
call('firebomb', 'Firebomb', 1, 0, { aim: 'hex', r: 2.4, when: 'night' }, '{n} damage to everything in the ring, and it burns.', { n: [45, 72, 115] });
call('mend', 'Mend', 1, 0, { aim: 'hex', r: 4.6, when: 'night' }, 'Heals your folk in the ring for {n}.', { n: [70, 115, 180] });
call('roots', 'Grasping Roots', 1, 0, { aim: 'hex', r: 3, when: 'night' }, 'Holds every monster in the ring for {n} seconds.', { n: [3, 4.5, 6] });
call('rally', 'Rally', 1, 0, { aim: 'none', when: 'night' }, 'All your folk strike 40% faster for {n} seconds.', { n: [7, 10, 14] });
call('shield', 'Hearth Ward', 1, 0, { aim: 'folk' }, 'One of your folk shrugs off the next {n} damage.', { n: [110, 180, 290] });
call('supplies', 'Supplies', 1, 0, { aim: 'none' }, 'Draw {n} cards.', { n: [2, 3, 4] });
call('kindling', 'Kindling', 0, 0, { aim: 'none' }, 'Adds {n} to your embers.', { n: [1, 2, 3] });
call('trick', 'Dirty Trick', 1, 0, { aim: 'none', when: 'night' }, 'The healthiest monster is stunned for 2 seconds and takes double damage for {n}.', { n: [6, 9, 13] });
call('barter', 'Barter', 0, 1, { aim: 'none' }, 'Gain {n} coins.', { n: [2, 3, 5] });
call('howl', 'Howl', 1, 1, { aim: 'hex', when: 'night' }, '{n} wolves run in from the woods and stay for the night.', { n: [2, 3, 4] });
call('arrows', 'Rain of Arrows', 2, 1, { aim: 'hex', r: 3.4, when: 'night' }, '{n} damage a second in the ring, for 5 seconds.', { n: [18, 30, 48] });
call('frost', 'Cold Snap', 2, 1, { aim: 'hex', r: 4.6, when: 'night' }, 'Freezes every monster in the ring for {n} seconds, then slows them.', { n: [2.5, 3.5, 5] });
call('getup', 'On Your Feet', 1, 1, { aim: 'none', when: 'night' }, 'The last of your folk to fall stands up again with {n}% health.', { n: [60, 85, 100] });
call('stoke', 'Stoke the Fire', 2, 1, { aim: 'none', once: true }, 'The hearth gets {n} health back. Used up when played.', { n: [12, 18, 26] });
call('storm', 'Thunderstorm', 3, 2, { aim: 'none', when: 'night' }, 'Lightning strikes 10 times, {n} damage each.', { n: [40, 66, 105] });
call('dawnfall', 'Dawnfall', 3, 2, { aim: 'hex', r: 3.6, when: 'night' }, 'A pillar of light. {n} damage in the ring.', { n: [160, 260, 410] });

export const CARDS = LIST;
export const byKind: Record<string, CardDef> = Object.fromEntries(LIST.map((c) => [c.k, c]));
/** Things that fight for you without being cards. */
export const EXTRAS: Record<string, Folk & { name: string }> = {
  freight: { name: 'Freight Train', hp: 900, dmg: 60, every: 0.7, act: 'dash', range: 8, speed: 7, wide: 0.8, area: 2.2, holds: 9 },
};

export const RARITY = ['Common', 'Uncommon', 'Rare', 'Guest'];
export const at = (list: readonly number[] | undefined, r: number) => list?.[r - 1] ?? 0;
export const scaled = (n: number, r: number) => Math.round(n * T.rank[r - 1]);
export const textOf = (k: string, r: number) => { const c = byKind[k]; return c.text.replace('{n}', String(at(c.n, r))).replace('{m}', String(at(c.m, r))); };
/** Whether playing one copy onto another makes it stronger. Mud is mud. */
export const canRank = (k: string) => k !== 'snare';

/** Not there from the start. They make runs more varied and not easier: `npm run sweep` with 0 and with 18 of them should come out about the same. Each bit of renown opens the next. Only add to the end: run codes hold how many are open. */
export const LOCKED = ['tusker', 'bell', 'horn', 'howl', 'tonnage', 'pedlar', 'arrows', 'imp', 'lamp', 'hives', 'plumbline', 'getup', 'knight', 'barter', 'dawnfall', 'frost', 'fieldforge', 'brute'];
export const openCards = (pool: number) => { const shut = new Set(LOCKED.slice(pool)); return LIST.filter((c) => !shut.has(c.k)); };
