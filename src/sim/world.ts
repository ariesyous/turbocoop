/** The run as a whole: making a world, and moving it from day to night to dawn. */
import { T } from '../config/tuning';
import { apart, foeStep, folkStep } from './bodies';
import { tally } from './bonds';
import { bossStep } from './bosses';
import { at, byKind } from './cards';
import { pack } from './calls';
import { has } from './charms';
import { type Ctx, emit, monster } from './combat';
import { todoFor } from './dawn';
import { drawCards } from './deck';
import { makeGround, reroute } from './ground';
import { fusedStep, stand } from './guests';
import { NEXT } from './hex';
import { DECK, shuffle, stream } from './rng';
import { arrivals, outside, threatsFor } from './threats';
import { type Card, NIGHTS, type Seat, type Side, TAGS, TICK, type World } from './types';
import { wardenOf } from './wardens';
import { raise, shotsStep, worksStep, zonesStep } from './works';

export interface Setup { seed: number; warden?: string; hard?: number; pool?: number; name?: string; /** Who else is at the same hearth. */ friend?: { warden: string; name: string } }

export function createWorld(o: Setup): World {
  const hard = o.hard ?? 1, party = [{ warden: o.warden ?? 'captain', name: o.name ?? '' }, ...(o.friend ? [o.friend] : [])];
  const w: World = { v: 1, seed: o.seed, mode: party.length > 1 ? 'coop' : 'solo', hard, pool: o.pool ?? 0, tick: 0, night: 1, phase: 'day', won: false, rng: stream(o.seed, DECK).rng, nextId: 10, sides: [], seats: [], events: [] };
  const hearth = T.hearth + [25, 0, 0, -10][hard], threat = threatsFor(o.seed, hard, 1, 'valley', party.length)[0];
  const side: Side = {
    hearth, hearthMax: hearth, ground: makeGround(o.seed), flow: [], far: [], placed: [], bodies: [], works: [], shots: [], zones: [], coming: [], threat, options: [], charms: [],
    bonds: Object.fromEntries(TAGS.map((t) => [t, 0])) as Side['bonds'], t: 0, done: false, fallen: [], purse: 0, powerT: 0, power: '', fused: null, fusedTonight: false, lashCd: 0, gifts: 0, dealt: {}, kills: 0, leaks: 0, bosses: 0,
  };
  w.sides.push(side); reroute(side);
  for (const { warden: k, name } of party) {
    const warden = wardenOf(k).k, deck: Card[] = wardenOf(k).deck.map((c) => ({ id: w.nextId++, k: c, r: 1 }));
    const seat: Seat = { side: 0, name, warden, draw: shuffle(w, deck), hand: [], discard: [], bench: [], embers: 0, trickle: 0, coins: T.coins.start + (warden === 'outlaw' ? 6 : 0), ready: false, usedPower: false, todo: [], vote: -1, firstCall: true, stood: false, played: 0, earned: 0 };
    // Nobody should have to start with a hand they cannot use: folk come up first.
    seat.draw.sort((a, b) => Number(byKind[a.k].sort === 'folk') - Number(byKind[b.k].sort === 'folk'));
    const top = seat.draw.splice(-3), rest = shuffle(w, seat.draw); seat.draw = [...rest, ...top];
    w.seats.push(seat);
  }
  startDay(w);
  return w;
}

/** Everybody defending the same hearth as this seat, themselves included. */
export const mates = (w: World, seat: number) => w.seats.filter((p) => p.side === w.seats[seat].side);
/** How many folk a player can have out at once. Two players get fewer each, or there would be no room left to walk. */
export const limitOf = (w: World, seat: number) => (mates(w, seat).length > 1 ? T.pair.limit : T.limit)(w.night) + (has(w.sides[w.seats[seat].side], 'table') ? 1 : 0);
export const folkOut = (w: World, seat: number) => w.sides[w.seats[seat].side].placed.filter((p) => p.seat === seat && byKind[p.card.k].sort === 'folk').length;

/** After anything on the map changes by day: count the bonds again, put works right, and find the roads. */
export function settle(w: World, s: Side) { tally(s); for (const p of s.placed) if (byKind[p.card.k].sort === 'work') raise(w, s, p); reroute(s); }

function startDay(w: World) {
  w.phase = 'day'; emit(w, 0, 'day', 0, 0, w.night);
  for (const s of w.sides) { s.options = []; s.t = 0; settle(w, s); }
  w.seats.forEach((p, i) => { p.ready = false; p.vote = -1; p.usedPower = false; p.trickle = 0; p.embers = T.embers(w.night); drawCards(w, i, T.hand + (has(w.sides[p.side], 'satchel') ? 1 : 0)); });
}

export const ctxOf = (w: World, side: number): Ctx => { const s = w.sides[side]; return { w, s, side, folk: s.bodies.filter((b) => !b.foe && b.hp > 0), foes: s.bodies.filter((b) => b.foe && b.hp > 0) }; };

export function dusk(w: World) {
  w.phase = 'night'; emit(w, 0, 'dusk', 0, 0, w.night);
  w.sides.forEach((s, i) => {
    Object.assign(s, { t: 0, done: false, coming: arrivals(s.threat), shots: [], zones: [], fallen: [], powerT: 0, power: '', fused: null, fusedTonight: false, lashCd: 0, dealt: {} });
    settle(w, s); const c = ctxOf(w, i);
    for (const b of c.folk) { b.ward += [0, 25, 70][s.bonds.hearth]; b.n = 0; if (has(s, 'drum')) b.hasteT = 10; if (b.k === 'keeper') pack(c, b.home, 2, at(byKind.keeper.n, b.r), b.seat); }
    if (has(s, 'whistle')) pack(c, NEXT[0].find((h) => !s.placed.some((p) => p.hexes.includes(h))) ?? 1, 2, w.night > 7 ? 2 : 1);
  });
  for (const p of w.seats) { p.firstCall = true; p.stood = false; }
  for (const p of w.seats) if (has(w.sides[p.side], 'coal')) p.embers = Math.min(T.emberCap, p.embers + 2);
}

/** One twentieth of a second of night. By day there is nothing to do: only commands change anything. */
export function step(w: World) {
  w.events = []; if (w.phase !== 'night') return;
  w.tick++;
  for (const p of w.seats) if (!w.sides[p.side].done && p.embers < T.emberCap) { p.trickle += TICK; if (p.trickle >= T.trickle) { p.trickle = 0; p.embers++; emit(w, p.side, 'ember', 0, 0, 1); } }
  w.sides.forEach((s, i) => { if (!s.done) sideStep(w, i); });
  if (w.sides.every((s) => s.done)) dawn(w);
}

function sideStep(w: World, side: number) {
  const s = w.sides[side]; s.t += TICK; s.powerT = Math.max(0, s.powerT - TICK);
  for (const b of s.bodies) { b.px = b.x; b.pz = b.z; }
  while (s.coming.length && s.coming[0].t <= s.t) {
    const o = s.coming.shift()!, p = outside(w, o.gate), b = monster(w, o.k, p.x, p.z, o.elite); b.home = o.gate; s.bodies.push(b);
    if (b.boss) emit(w, side, 'boss', b.x, b.z, 0, b.k);
  }
  if (s.t > T.late && s.t - TICK <= T.late) emit(w, side, 'late');
  const c = ctxOf(w, side);
  // Lists grow while they are walked, so a howl can bring wolves who act at once.
  for (const b of [...c.folk]) if (b.hp > 0) folkStep(c, b);
  for (const b of [...c.foes]) if (b.hp > 0) { if (b.boss) bossStep(c, b); foeStep(c, b); }
  worksStep(c); zonesStep(c); shotsStep(c); fusedStep(c); apart(c);
  s.bodies = s.bodies.filter((b) => b.hp > 0);
  if (s.hearth <= 0 || (!s.coming.length && !s.bodies.some((b) => b.foe))) { fusedStep(ctxOf(w, side), true); s.done = true; }
}

function dawn(w: World) {
  if (w.sides.every((s) => s.hearth <= 0)) { w.phase = 'over'; w.won = false; emit(w, 0, 'lost'); return; }
  emit(w, 0, 'dawn', 0, 0, w.night);
  for (const s of w.sides) {
    s.shots = []; s.zones = [];
    if (s.threat.boss) s.hearth = Math.min(s.hearthMax, s.hearth + T.bossHeal);
    if (s.threat.prize.k === 'heal') s.hearth = Math.min(s.hearthMax, s.hearth + s.threat.prize.n);
    s.options = w.night < NIGHTS ? threatsFor(w.seed, w.hard, w.night + 1, s.threat.land, w.seats.filter((p) => w.sides[p.side] === s).length) : [];
  }
  for (const p of w.seats) {
    const s = w.sides[p.side]; let pay = T.coins.dawn + (has(s, 'purse') ? 3 : 0) + (s.threat.prize.k === 'coins' ? s.threat.prize.n : 0);
    for (const q of s.placed) if (q.card.k === 'farmer' && w.seats[q.seat] === p) pay += at(byKind.farmer.n, q.card.r);
    p.coins += pay; p.earned += pay; p.discard.push(...p.hand); p.hand = [];
  }
  if (w.night >= NIGHTS) { w.phase = 'over'; w.won = true; emit(w, 0, 'won'); return; }
  for (const s of w.sides) { s.bodies = []; for (const p of s.placed) if (byKind[p.card.k].sort === 'folk') stand(w, s, p); settle(w, s); }
  w.phase = 'dawn'; w.seats.forEach((p, i) => { p.todo = todoFor(w, i); });
  for (const s of w.sides) if (s.threat.prize.k === 'charm') s.gifts++;
}

/** Everybody has chosen, so on to the next day. */
export function nextDay(w: World) { w.night++; startDay(w); }

/** Enough of the world to notice when two copies of it disagree. */
export function fingerprint(w: World): number {
  let h = 7; const add = (v: number) => { h = (Math.imul(h, 31) + Math.round(v * 1000)) | 0; };
  add(w.tick); add(w.rng % 1e6); add(w.nextId); add(w.night);
  for (const s of w.sides) { add(s.hearth); add(s.t); for (const b of s.bodies) { add(b.id); add(b.x); add(b.z); add(b.hp); } for (const q of s.works) { add(q.id); add(q.hp); } }
  for (const p of w.seats) { add(p.embers); add(p.coins); for (const c of [...p.hand, ...p.draw, ...p.discard]) add(c.id * 4 + c.r); for (const c of p.bench) add(-c.id * 4 - c.r); }
  return h;
}
