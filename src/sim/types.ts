/** Everything the game is made of. A World is plain JSON: it is saved, copied and one day sent to a friend as it stands. */

/** One step of the night. Twenty a second is plenty, because the drawing glides between them. */
export const TICK = 0.05;
export const NIGHTS = 15;
/** The hearth's id, wherever something is aimed at by number. */
export const HEARTH = 1;

export type Tag = 'guard' | 'hunter' | 'hearth' | 'forge' | 'wild' | 'outlaw' | 'guest';
export const TAGS: Tag[] = ['guard', 'hunter', 'hearth', 'forge', 'wild', 'outlaw', 'guest'];

export interface Card { id: number; k: string; /** 1 to 3. */ r: number }

/** A card that is out on the map. */
export interface Placed { card: Card; seat: number; /** Where it was put. Folk come back here. */ hex: number; rot: number; /** Everything it covers. */ hexes: number[] }

/** Anything that walks, on either side. */
export interface Body {
  id: number; k: string; foe: boolean;
  /** Whose card it is, and which. Monsters and summoned things have card 0. */
  seat: number; card: number; home: number; r: number;
  x: number; z: number; /** Where it was a step ago. */ px: number; pz: number; /** Which way it faces. */ fx: number; fz: number;
  hp: number; max: number; dmg: number;
  /** Seconds until it can strike again, and until the blow it has begun lands. */
  cd: number; wind: number;
  /** What it is after: the id of a body or a work, HEARTH, or 0. */
  aim: number;
  walking: boolean; /** How long it has been pushing against something. */ stuck: number;
  hurtT: number; stunT: number; slowT: number; burnT: number; burnD: number; /** The card that set it alight. */ burnK: string; hasteT: number; /** Takes double while this lasts. */ weakT: number;
  /** Damage it can still shrug off. */
  ward: number;
  /** Who hurt it last, and for how much longer it minds. */
  foeId: number; mindT: number;
  /** For whatever is special about it: a counter and a clock. */
  n: number; t: number;
  elite: boolean; boss: boolean;
}

export interface Work { id: number; k: string; card: number; seat: number; hex: number; r: number; hp: number; max: number; cd: number; n: number; hurtT: number }

export interface Shot {
  id: number; k: string; foe: boolean; x: number; z: number; /** Where it was loosed. */ ox: number; oz: number;
  to: number; tx: number; tz: number; speed: number; dmg: number; splash: number; burn: number; slow: number; /** Who loosed it. */ by: number;
}

/** A patch of ground where something is happening, or is about to. */
export interface Zone {
  id: number; k: string; /** Made by monsters, so it hurts folk. */ foe: boolean; x: number; z: number; r: number;
  /** Seconds left, and how long it had. */
  t: number; life: number;
  /** While it lasts. */
  dps: number; slow: boolean;
  /** When it runs out. */
  dmg: number; stun: number; burn: number;
}

/** One monster still to come tonight. */
export interface Coming { t: number; k: string; gate: number; elite: boolean }

export type Twist = '' | 'moon' | 'fog' | 'swarm' | 'alpha' | 'rain' | 'quiet';
export type Prize = { k: 'coins'; n: number } | { k: 'card' } | { k: 'charm' } | { k: 'forge' } | { k: 'heal'; n: number };
export interface Threat { night: number; land: string; twist: Twist; boss: string; prize: Prize; /** Monsters, which road they take, and when. */ groups: { k: string; n: number; gate: number; t: number; gap: number; elite: boolean }[] }

/** Something a player still has to choose at dawn. */
export type Todo =
  | { k: 'card'; cards: { k: string; r: number }[]; rare: boolean }
  | { k: 'charm'; charms: string[] }
  | { k: 'forge' }
  | { k: 'trade'; stock: { sort: 'card' | 'charm'; k: string; r: number; price: number; sold: boolean }[]; dropped: boolean; ranked: boolean };

/** A village: its hearth, its ground, and everybody on it. */
export interface Side {
  hearth: number; hearthMax: number;
  /** What each hex is: see GROUND. */
  ground: number[];
  /** The way to the hearth from every hex, and how far that is. */
  flow: number[]; far: number[];
  placed: Placed[]; bodies: Body[]; works: Work[]; shots: Shot[]; zones: Zone[]; coming: Coming[];
  threat: Threat; /** What to choose from at dawn. */ options: Threat[];
  charms: string[]; bonds: Record<Tag, number>;
  /** Seconds since dusk, and whether the last monster is gone. */
  t: number; done: boolean;
  /** Folk who fell tonight. */
  fallen: Placed[]; /** Parts of a coin not yet paid out. */ purse: number;
  /** Seconds left of whatever the warden set going, and which it was. */
  powerT: number; power: string;
  /** Two guests fused into one, and for how much longer. */
  fused: { body: number; t: number; cards: number[] } | null; fusedTonight: boolean;
  lashCd: number; /** How many charms have been won, so players on the same side can take turns with them. */ gifts: number;
  /** Damage done tonight, by kind of card. */ dealt: Record<string, number>;
  kills: number; leaks: number; bosses: number;
}

/** A player: their deck and their purse. */
export interface Seat {
  side: number; name: string; warden: string;
  draw: Card[]; hand: Card[]; discard: Card[];
  /** Folk who wait beside the village. They take no room and do not fight. */
  bench: Card[];
  embers: number; trickle: number; coins: number;
  ready: boolean; usedPower: boolean; todo: Todo[];
  /** Which threat they would like next, or -1. */ vote: number;
  /** Tonight: whether they have yet to play a call, and whether the witch has already stood somebody back up. */
  firstCall: boolean; stood: boolean;
  played: number; earned: number;
}

export interface World {
  v: 1; seed: number; /** Alone, or two players around one hearth. */ mode: 'solo' | 'coop'; /** 0 to 3, gentle to brutal. */ hard: number;
  /** How many of the locked cards and charms had been unlocked when it began. */
  pool: number;
  tick: number; night: number; phase: 'day' | 'night' | 'dawn' | 'over'; won: boolean;
  rng: number; nextId: number;
  sides: Side[]; seats: Seat[]; events: Ev[];
}

/** What just happened, for whoever draws it, plays it or writes about it. */
export interface Ev { k: EvKind; x: number; z: number; n: number; s: string; side: number }
export type EvKind =
  | 'hit' | 'crit' | 'block' | 'shoot' | 'lob' | 'slam' | 'burst' | 'beam' | 'chain' | 'heal' | 'fall' | 'slain' | 'bossDown' | 'bite' | 'lash'
  | 'burn' | 'stun' | 'chill' | 'charge' | 'dash' | 'leap' | 'howl' | 'raise' | 'smash' | 'wallHit' | 'bell' | 'spikes'
  | 'place' | 'rank' | 'move' | 'pickup' | 'call' | 'power' | 'fuse' | 'unfuse' | 'coin' | 'draw' | 'ember'
  | 'dusk' | 'dawn' | 'day' | 'boss' | 'late' | 'pick' | 'buy' | 'revive' | 'won' | 'lost';

/** Everything a player can do. Nothing else changes the world, apart from the night going by. */
export type Command =
  | { c: 'play'; card: number; hex: number; rot?: number }
  | { c: 'move'; card: number; hex: number }
  | { c: 'take'; card: number }
  /** To the bench, from the hand or the map. `onto` is the one there to combine it with. */
  | { c: 'bench'; card: number; onto?: number }
  /** A spare copy of a rank 3 card leaves the deck for coins. */
  | { c: 'cash'; card: number }
  | { c: 'ready'; on?: boolean }
  | { c: 'power'; hex?: number }
  | { c: 'fuse' }
  | { c: 'pick'; n: number }
  | { c: 'buy'; n: number }
  | { c: 'drop'; card: number }
  | { c: 'rank'; card: number }
  | { c: 'leave' }
  | { c: 'threat'; n: number };

export const GROUND = { clear: 0, woods: 1, pond: 2, high: 3, spring: 4, iron: 5 } as const;
/** Nobody walks or builds here. */
export const barred = (g: number) => g === GROUND.woods || g === GROUND.pond;
