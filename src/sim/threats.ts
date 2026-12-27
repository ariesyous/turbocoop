/** What comes in the night: which monsters, down which roads, and what it is worth to have beaten them. */
import { T } from '../config/tuning';
import { FOES } from './foes';
import { DIRS, GATES, HEXES } from './hex';
import { type Land, landOf, LANDS } from './lands';
import { LANDS_ORDER, pick, range, roll, shuffle, stream, THREAT, weighted } from './rng';
import type { Coming, Prize, Threat, Twist, World } from './types';

export const TWISTS: Record<Twist, { name: string; text: string }> = {
  '': { name: '', text: '' },
  quiet: { name: 'Quiet night', text: 'Fewer monsters.' },
  moon: { name: 'Blood moon', text: 'Every monster is 20% faster.' },
  fog: { name: 'Fog', text: 'Folk and towers see 1 hex less far.' },
  swarm: { name: 'Swarm', text: 'Many more, but only the small ones.' },
  alpha: { name: 'Marked', text: 'One of them has three times the health and hits far harder.' },
  rain: { name: 'Rain', text: 'Braziers will not burn.' },
};
export const bossNight = (night: number) => night % 5 === 0;
const actOf = (night: number) => Math.min(3, Math.ceil(night / 5));

/** The lands a run may meet, in the order its seed puts them. */
const landsFor = (seed: number, act: number): Land[] => shuffle(stream(seed, LANDS_ORDER, act), LANDS.filter((l) => l.act === act));

function threat(seed: number, hard: number, night: number, option: number, land: Land, twist: Twist, prize: Prize, players: number): Threat {
  const s = stream(seed, THREAT, night * 8 + option), boss = bossNight(night) ? pick(stream(seed, THREAT, night * 8 + 7), land.bosses) : '';
  const crowd = players > 1 ? T.pair.crowd(night) : 1, size = T.budget(night) * crowd, most = Math.round(9 * crowd);
  let left = size * [0.57, 1.05, 1.26, 1.46][hard] * (boss ? 0.5 : 1) * (twist === 'quiet' ? 0.78 : twist === 'swarm' ? 1.12 : twist === 'alpha' ? 0.72 : 1);
  const all = shuffle(s, [0, 1, 2, 3, 4, 5]), roads = all.slice(0, night < 4 ? 1 : night < 9 ? 2 : 2 + roll(s, 2)), mobs = land.mobs, groups: Threat['groups'] = [], rush = T.rush(night);
  // Small ones come most often at first; as the nights go on the larger ones take over.
  const third = ((night - 1) % 5) / 4, weight = mobs.map((k, i) => (FOES[k].cost > (left / crowd) * 0.45 ? 0 : twist === 'swarm' ? (i ? 0 : 1) : 1 + (1 - i / mobs.length) * 2 * (1 - third) + (i / mobs.length) * 2 * third));
  if (boss) groups.push({ k: boss, n: 1, gate: roads[0], t: 7, gap: 0, elite: false });
  if (twist === 'alpha') { const k = mobs[Math.min(mobs.length - 1, 1 + roll(s, mobs.length - 1))]; groups.push({ k, n: 1, gate: pick(s, roads), t: rush * 0.6, gap: 0, elite: true }); }
  for (let i = 0; left > FOES[mobs[0]].cost * 0.6 && i < 12; i++) {
    const k = mobs[weighted(s, weight)], c = FOES[k].cost, n = Math.max(1, Math.min(most, Math.round(Math.min(left, size * range(s, 0.22, 0.42)) / c)));
    left -= n * c; groups.push({ k, n, gate: roads[i % roads.length], t: Math.round(range(s, 0, rush) * (i ? 1 : 0.2)), gap: (k === mobs[0] ? 0.7 : 1.2) / crowd, elite: false });
  }
  // A few quick ones try a road of their own, so it is never enough to watch only one side.
  if (night > 2 && !boss && twist !== 'quiet') groups.push({ k: land.sneak, n: Math.max(2, Math.min(most, Math.round((size * T.sneaks) / FOES[land.sneak].cost))), gate: all[roads.length], t: Math.round(range(s, 3, rush * 0.7)), gap: 0.6 / crowd, elite: false });
  return { night, land: land.k, twist, boss, prize, groups: groups.sort((a, b) => a.t - b.t) };
}

/** What there is to choose from for a night, for this many players around one hearth. */
export function threatsFor(seed: number, hard: number, night: number, now: string, players = 1): Threat[] {
  const s = stream(seed, THREAT, night * 8 + 6), act = actOf(night), make = (option: number, land: Land, twist: Twist, prize: Prize) => threat(seed, hard, night, option, land, twist, prize, players);
  if (night === 1) return [make(0, landOf('valley'), '', { k: 'coins', n: 3 })];
  if (bossNight(night)) return [make(0, landOf(now), '', { k: 'charm' })];
  // A new third of the run: pick what moves in.
  if (night % 5 === 1) return landsFor(seed, act).map((l, i) => make(i, l, '', [{ k: 'charm' }, { k: 'forge' }, { k: 'card' }][i % 3] as Prize));
  const land = landOf(now), plain: Prize[] = [{ k: 'coins', n: 4 }, { k: 'forge' }, { k: 'heal', n: 6 }], good: Prize[] = [{ k: 'charm' }, { k: 'card' }, { k: 'coins', n: 9 }], twists = shuffle(s, ['moon', 'fog', 'swarm', 'alpha', 'rain'] as Twist[]);
  const out = [make(0, land, '', pick(s, plain)), make(1, land, twists[0], pick(s, good))];
  if (night > 3) out.push(make(2, land, night % 2 ? 'quiet' : twists[1], night % 2 ? { k: 'coins', n: 1 } : pick(s, good)));
  return out;
}

/** The night as a list of arrivals. */
export function arrivals(t: Threat): Coming[] {
  return t.groups.flatMap((g) => Array.from({ length: g.n }, (_, i) => ({ t: g.t + i * g.gap, k: g.k, gate: g.gate, elite: g.elite }))).sort((a, b) => a.t - b.t);
}
/** Where a road comes out of the dark. */
export function outside(w: World, gate: number): { x: number; z: number } {
  const g = HEXES[GATES[gate]], k = 1.45, side = range(w, -1.3, 1.3), [q, r] = DIRS[gate], dx = q + r / 2, dz = r * 0.866;
  return { x: g.x * k - dz * side, z: g.z * k + dx * side };
}
export const countOf = (t: Threat) => { const n: { k: string; n: number; elite: boolean }[] = []; for (const g of t.groups) { const had = n.find((o) => o.k === g.k && o.elite === g.elite); if (had) had.n += g.n; else n.push({ k: g.k, n: g.n, elite: g.elite }); } return n; };
export const roadsOf = (t: Threat) => [...new Set(t.groups.map((g) => g.gate))];
