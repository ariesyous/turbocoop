/** Hurting, healing and falling. Everything that changes anybody's health goes through here. */
import { T } from '../config/tuning';
import { at, byKind } from './cards';
import { has } from './charms';
import { FOES } from './foes';
import { D, HEXES } from './hex';
import { nextRandom } from './rng';
import { reroute } from './ground';
import type { Body, EvKind, Side, Work, World, Zone } from './types';

/** One side of the fight for one step, with everybody sorted. */
export interface Ctx { w: World; s: Side; side: number; folk: Body[]; foes: Body[]; /** How many monsters each of your folk is keeping busy, by id. */ held?: Map<number, number>; /** Who is being shot at, and by which monster. */ calls?: { by: Body; to: Body }[] }

export function emit(w: World, side: number, k: EvKind, x = 0, z = 0, n = 0, s = '') { w.events.push({ k, x, z, n, s, side }); }
export const away = (a: { x: number; z: number }, b: { x: number; z: number }) => { const x = a.x - b.x, z = a.z - b.z; return Math.sqrt(x * x + z * z); };
export const tagged = (b: Body, tag: string) => !b.foe && (byKind[b.k]?.tags as string[] | undefined)?.includes(tag) === true;
export const near = (list: Body[], x: number, z: number, r: number) => list.filter((b) => b.hp > 0 && away(b, { x, z }) <= r + FAT(b));
/** Big things are easier to hit. */
const FAT = (b: Body) => (b.foe ? FOES[b.k].wide * 0.6 : 0.2);

/** How much harder than usual somebody hits. */
export function might(c: Ctx, b: Body, to?: Body): number {
  if (b.foe) return 1 + Math.max(0, c.s.t - T.late) * 0.03;
  let n = has(c.s, 'whetstone') ? 1.12 : 1;
  for (const q of c.s.works) if (q.k === 'fieldforge' && q.hp > 0 && HEXES[q.hex] && away(b, HEXES[q.hex]) <= 2.4 * D) { n *= 1 + at(byKind.fieldforge.n, q.r) / 100; break; }
  if (c.s.power === 'outlaw' && c.s.powerT > 0) n *= 2;
  if (to && to.hp >= to.max && (c.s.bonds.outlaw === 2 || (c.s.bonds.outlaw === 1 && tagged(b, 'outlaw')))) n *= 2;
  return n;
}

/** Whoever is hit remembers who did it. With archers on both sides they stay with one of them, or they would turn to and fro and reach neither. */
function mind(c: Ctx, b: Body, by: Body) {
  const was = b.mindT > 0 && b.foeId !== by.id ? c.foes.find((q) => q.id === b.foeId && q.hp > 0) : undefined;
  if (!was || away(by, b) < away(was, b) - 0.5) b.foeId = by.id;
  b.mindT = T.minds;
}

/** `src` is the card that did it, when that is not whoever struck. */
export function hurt(c: Ctx, b: Body, n: number, by: Body | null, quiet = false, src = by && !by.foe ? by.k : '') {
  if (b.hp <= 0 || n <= 0) return;
  const s = c.s; if (by?.foe && !b.foe) mind(c, b, by);
  if (b.weakT > 0) n *= 2;
  if (!b.foe) { const g = s.bonds.guard, own = tagged(b, 'guard'); n *= g === 2 ? (own ? 0.6 : 0.75) : g === 1 && own ? 0.8 : 1; }
  if (b.foe && FOES[b.k].shield && b.n > 0 && !quiet) { b.n--; emit(c.w, c.side, 'block', b.x, b.z); return; }
  if (b.ward > 0) { const q = Math.min(b.ward, n); b.ward -= q; n -= q; if (n <= 0) { if (!quiet) emit(c.w, c.side, 'block', b.x, b.z); return; } }
  if (b.foe && src) s.dealt[src] = (s.dealt[src] ?? 0) + Math.min(n, b.hp);
  b.hp -= n; if (!quiet) { b.hurtT = 0.2; emit(c.w, c.side, b.weakT > 0 ? 'crit' : 'hit', b.x, b.z, Math.round(n), b.k); }
  if (by && by.hp > 0) {
    if (by.foe ? FOES[by.k].drains : s.bonds.wild === 2 && tagged(by, 'wild')) heal(c, by, n * (by.foe ? 1 : 0.25), true);
  }
  if (b.hp <= 0) fall(c, b);
}

export function heal(c: Ctx, b: Body, n: number, quiet = false) {
  if (b.hp <= 0 || b.hp >= b.max) return;
  if (!b.foe && c.s.bonds.hearth === 2) n *= 1.5;
  b.hp = Math.min(b.max, b.hp + n); if (!quiet) emit(c.w, c.side, 'heal', b.x, b.z, Math.round(n));
}

function fall(c: Ctx, b: Body) {
  const { w, s } = c; b.hp = 0;
  if (b.foe) {
    const f = FOES[b.k];
    if (f.rises && !b.elite && b.n === 0) { b.n = 1; b.hp = b.max * 0.5; b.stunT = 1.2; emit(w, c.side, 'raise', b.x, b.z); return; }
    s.kills++; if (b.boss) s.bosses++;
    emit(w, c.side, b.boss ? 'bossDown' : 'slain', b.x, b.z, 0, b.k);
    if (f.blast) { emit(w, c.side, 'burst', b.x, b.z, 2.4); for (const o of near(c.folk, b.x, b.z, 2.2)) hurt(c, o, f.blast, null); }
    // More players bring more monsters, but nobody should get rich by it.
    let pay = b.boss ? 8 : (f.cost * T.coins.perCost * (b.elite ? 3 : 1)) / crowdOf(w);
    if ((b.boss || b.elite) && has(s, 'bounty')) pay *= 3;
    if (s.bonds.outlaw === 2) pay *= 1.5;
    let best = 0; for (const p of c.folk) if (p.k === 'pedlar' && p.hp > 0 && away(p, b) <= 3.4 * D) best = Math.max(best, at(byKind.pedlar.n, p.r));
    s.purse += pay * (1 + best / 100);
    while (s.purse >= 1) { s.purse -= 1; for (const p of w.seats) if (w.sides[p.side] === s) { p.coins++; p.earned++; } emit(w, c.side, 'coin', b.x, b.z, 1); }
    return;
  }
  emit(w, c.side, 'fall', b.x, b.z, 0, b.k);
  if (has(s, 'grave')) { emit(w, c.side, 'burst', b.x, b.z, 2.6); for (const o of near(c.foes, b.x, b.z, 2.6)) hurt(c, o, 50, null); }
  if (!b.card) return;
  const own = w.seats[b.seat]; if (own?.warden === 'witch' && !own.stood) { own.stood = true; b.hp = b.max / 2; b.stunT = 0.6; emit(w, c.side, 'revive', b.x, b.z); return; }
  lose(w, s, b.card);
}

/** A card comes off the map and goes to its owner's discard pile. */
export function lose(w: World, s: Side, card: number) {
  const i = s.placed.findIndex((p) => p.card.id === card); if (i < 0) return;
  const [p] = s.placed.splice(i, 1); w.seats[p.seat].discard.push(p.card);
  if (byKind[p.card.k].sort === 'folk') s.fallen.push(p);
}

export function harm(c: Ctx, q: Work, n: number, by: Body | null) {
  if (q.hp <= 0) return;
  q.hp -= n; q.hurtT = 0.2; const h = HEXES[q.hex]; emit(c.w, c.side, 'wallHit', h.x, h.z, Math.round(n));
  if (by && has(c.s, 'thorns')) hurt(c, by, 9, null);
  if (q.hp > 0) return;
  q.hp = 0; emit(c.w, c.side, 'smash', h.x, h.z, 0, q.k);
  if (q.k === 'hives') zone(c, { k: 'bees', x: h.x, z: h.z, r: 3, t: 6, dps: at(byKind.hives.n, q.r) * 1.4 });
  c.s.works = c.s.works.filter((o) => o !== q);
  if (!c.s.works.some((o) => o.card === q.card)) lose(c.w, c.s, q.card);
  reroute(c.s);
}

export function zone(c: Ctx, o: Partial<Zone> & { k: string; x: number; z: number; r: number; t: number }) {
  c.s.zones.push({ id: c.w.nextId++, foe: false, life: o.t, dps: 0, slow: false, dmg: 0, stun: 0, burn: 0, ...o });
}
/** Throw everything near a point outwards. */
export function shove(list: Body[], x: number, z: number, r: number, by: number) {
  for (const b of near(list, x, z, r)) { if (b.boss) continue; const d = away(b, { x, z }) || 1; b.x += ((b.x - x) / d) * by; b.z += ((b.z - z) / d) * by; b.wind = 0; }
}
export const burn = (b: Body, dps: number, src = '', t = 4) => { if (dps * t > b.burnD * b.burnT) { b.burnD = dps; b.burnT = t; b.burnK = src; } };
export const stun = (b: Body, t: number) => { b.stunT = Math.max(b.stunT, b.boss ? t * 0.35 : t); b.wind = 0; };

/** Put somebody on the map. */
export function spawn(w: World, o: Partial<Body> & { k: string; foe: boolean; x: number; z: number; hp: number }): Body {
  return { id: w.nextId++, seat: -1, card: 0, home: 0, r: 1, px: o.x, pz: o.z, fx: 0, fz: -1, max: o.hp, dmg: 0, cd: nextRandom(w) * 0.5, wind: 0, aim: 0, walking: false, stuck: 0,
    hurtT: 0, stunT: 0, slowT: 0, burnT: 0, burnD: 0, burnK: '', hasteT: 0, weakT: 0, ward: 0, foeId: 0, mindT: 0, n: 0, t: 0, elite: false, boss: false, ...o };
}
/** How many times bigger the nights are for this many players around one hearth. */
export const crowdOf = (w: World) => (w.mode === 'solo' ? 1 : T.pair.crowd(w.night));
/** How tough the night makes a monster. There is only ever one boss, so for two players it has to be tougher instead. */
export function toughness(w: World, k: string, elite = false): { hp: number; dmg: number } {
  const f = FOES[k], hard = [0.87, 1.06, 1.24, 1.46][w.hard], night = f.boss ? 1 : w.night;
  return { hp: Math.round(f.hp * T.growHp(night) * hard * (elite ? 3 : 1) * (w.mode === 'solo' ? 1 : f.boss || elite ? T.pair.boss : T.pair.tough)), dmg: f.dmg * T.growDmg(night) * (0.5 + hard / 2) * (elite ? 1.5 : 1) * (w.mode === 'solo' ? 1 : T.pair.dmg) };
}
export function monster(w: World, k: string, x: number, z: number, elite = false): Body {
  const f = FOES[k];
  return spawn(w, { k, foe: true, x, z, ...toughness(w, k, elite), n: f.shield ?? 0, elite, boss: !!f.boss });
}
