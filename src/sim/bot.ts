/** Plays the game the way a careful beginner would. The tests use it to finish runs, and the sweep to see how hard they are. */
import { byKind, canRank } from './cards';
import { ringOf } from './calls';
import { away } from './combat';
import { allCards, dropPrice, rankPrice } from './dawn';
import { FOES } from './foes';
import { route, wallOn } from './ground';
import { pairOf } from './guests';
import { cover, HEXES, steps, within } from './hex';
import { T } from '../config/tuning';
import { benchMatch, can, costOf, matching, topCopy } from './orders';
import { roadsOf } from './threats';
import { barred, type Body, type Command, GROUND, type Side, type World } from './types';
import { folkOut, limitOf, mates } from './world';

const sideOf = (w: World, seat: number) => w.sides[w.seats[seat].side];
const danger = (t: World['sides'][0]['threat']) => t.groups.reduce((n, g) => n + (FOES[g.k].cost || 40) * g.n * (g.elite ? 3 : 1), 0) * (t.twist === 'moon' ? 1.25 : t.twist === 'fog' ? 1.1 : 1);

/** How much trouble will walk over each hex tonight. */
function heat(s: Side): number[] {
  const out = HEXES.map(() => 0);
  for (const g of s.threat.groups) for (const h of route(s, g.gate)) out[h] += (FOES[g.k].cost || 40) * g.n;
  return out;
}
const power = (c: { k: string; r: number }) => { const d = byKind[c.k]; return (d.cost * 10 + d.rare * 4 + 6) * [1, 1.8, 3][c.r - 1]; };

/** Where each of a player's folk would stand if everything went to plan. A friend's folk stay where they are. */
function posts(s: Side, seat: number, list: { id: number; k: string; r: number }[]): Map<number, number> {
  const theirs = s.placed.filter((p) => p.seat !== seat && byKind[p.card.k].sort === 'folk'), hot = heat(s), out = new Map<number, number>(), taken = new Set<number>([...s.placed.filter((p) => byKind[p.card.k].sort === 'work'), ...theirs].flatMap((p) => p.hexes));
  const melee = (k: string) => { const f = byKind[k].folk!; return !f.range || f.act === 'dash' || f.act === 'leap'; };
  const front: number[] = theirs.filter((p) => melee(p.card.k)).map((p) => p.hex);
  for (const c of [...list].sort((a, b) => Number(melee(b.k)) - Number(melee(a.k)) || power(b) - power(a) || a.id - b.id)) {
    const f = byKind[c.k].folk!, far = f.range ?? 0; let best = -1, score = -1e9;
    for (let h = 1; h < HEXES.length; h++) {
      if (taken.has(h) || barred(s.ground[h]) || HEXES[h].ring > 4) continue;
      let v = 0;
      if (melee(c.k)) { for (const n of within(h, 1)) v += hot[n] * (n === h ? 1 : 0.4); v *= [0, 0.8, 1.1, 1, 0.6][HEXES[h].ring]; v -= front.filter((o) => steps(o, h) < 2).length * v * 0.35; }
      else { const r = Math.max(1, far); for (const n of within(h, Math.min(5, r))) v += hot[n] * 0.12; v *= [0, 1.15, 1, 0.6, 0.3][HEXES[h].ring]; for (const o of front) if (steps(o, h) <= 2) v *= 1.06; }
      if (s.ground[h] === GROUND.high && far > 2) v *= 1.25; if (s.ground[h] === GROUND.spring && melee(c.k)) v *= 1.15;
      if (v > score) { score = v; best = h; }
    }
    if (best > 0) { out.set(c.id, best); taken.add(best); if (melee(c.k)) front.push(best); }
  }
  // Two guests want to be neighbours.
  const guests = list.filter((c) => byKind[c.k].tags.includes('guest'));
  if (guests.length > 1 && guests[0].k !== guests[1].k) { const a = out.get(guests[0].id)!, b = within(a, 1).find((h) => h > 0 && h !== a && !barred(s.ground[h]) && !taken.has(h)); if (b) out.set(guests[1].id, b); }
  return out;
}
const folkCards = (s: Side, seat: number) => s.placed.filter((p) => p.seat === seat && byKind[p.card.k].sort === 'folk').map((p) => p.card);

function spotFor(s: Side, k: string): { hex: number; rot: number } | null {
  const def = byKind[k].work!, hot = heat(s); let best: { hex: number; rot: number } | null = null, score = 0;
  for (let h = 1; h < HEXES.length; h++) for (let rot = 0; rot < (def.shape === 'one' ? 1 : def.shape === 'line' ? 3 : 6); rot++) {
    const on = cover(def.shape, h, rot); if (!on.every((q) => q > 0 && !barred(s.ground[q]) && !s.placed.some((p) => p.hexes.includes(q)))) continue;
    const ring = HEXES[h].ring; let v = 0;
    if (def.trap) v = on.reduce((n, q) => n + hot[q], 0) * (ring > 1 && ring < 6 ? 1 : 0.4);
    else if (def.shape === 'line') v = ring === 4 || ring === 5 ? on.reduce((n, q) => n + hot[q], 0) * 0.5 : 0;
    else if (k === 'lamp' || k === 'fieldforge') v = within(h, 2).filter((q) => s.placed.some((p) => p.hex === q && byKind[p.card.k].sort === 'folk')).length * 20 * (hot[h] ? 0.3 : 1);
    else if (ring > 0 && ring < 5) { for (const q of within(h, Math.min(4, def.range ?? 2))) v += hot[q] * 0.2; v *= hot[h] ? 0.25 : [0, 0.8, 1.2, 1.1, 0.7][ring]; }
    if (v > score) { score = v; best = { hex: h, rot }; }
  }
  return best;
}

function day(w: World, seat: number): Command | null {
  const p = w.seats[seat], s = sideOf(w, seat), room = limitOf(w, seat) - folkOut(w, seat); if (p.ready) return null;
  const save = w.night > 1 && p.hand.some((c) => byKind[c.k].call?.when === 'night') ? 1 : 0;
  let best: { v: number; o: Command } | null = null;
  const offer = (v: number, o: Command) => { if ((!best || v > best.v) && can(w, seat, o)) best = { v, o }; };
  for (const c of [...p.hand, ...p.bench]) {
    const def = byKind[c.k], cost = def.cost, left = p.embers - cost;
    if (def.sort === 'call') {
      if (c.k === 'kindling' || c.k === 'barter') offer(200, { c: 'play', card: c.id, hex: 0 });
      if (c.k === 'supplies' && left >= 1) offer(90, { c: 'play', card: c.id, hex: 0 });
      if (c.k === 'stoke' && s.hearthMax - s.hearth >= 9) offer(120, { c: 'play', card: c.id, hex: 0 });
      continue;
    }
    if (left < save && !(cost === 1 && p.embers === 1 && w.night < 3)) continue;
    const same = s.placed.find((q) => matching(w, seat, c, q.hex) === q);
    if (same) { offer(def.sort === 'folk' ? 70 + power(c) : 34, { c: 'play', card: c.id, hex: same.hex }); continue; }
    if (def.sort === 'folk') {
      if (room > 0) { const at = posts(s, seat, [...folkCards(s, seat), c]).get(c.id); if (at && !s.placed.some((q) => q.hexes.includes(at))) offer(50 + power(c), { c: 'play', card: c.id, hex: at }); continue; }
      const weak = folkCards(s, seat).sort((a, b) => power(a) - power(b))[0]; if (weak && power(weak) < power(c) * 0.72) offer(48 + power(c), { c: 'take', card: weak.id });
      continue;
    }
    const spot = spotFor(s, c.k), many = s.placed.filter((q) => q.card.k === c.k).length;
    if (spot) offer(30 + def.cost * 8 - many * 9, { c: 'play', card: c.id, ...spot });
  }
  if (best) return (best as { o: Command }).o;
  const later = tidy(w, seat, save); if (later) return later;
  // Two bots making room for each other could go on for ever, so whoever sits first settles down first.
  if (mates(w, seat).some((q) => q !== p && !q.ready && w.seats.indexOf(q) < seat)) return null;
  for (const [id, hex] of posts(s, seat, folkCards(s, seat))) { const q = s.placed.find((c) => c.card.id === id)!; if (q.hex !== hex && can(w, seat, { c: 'move', card: id, hex })) return { c: 'move', card: id, hex }; }
  return { c: 'ready' };
}

/** What to do with folk who are left over at the end of a day: trade in spares, put two of a kind together, and keep the best of the rest for tomorrow. */
function tidy(w: World, seat: number, save: number): Command | null {
  const p = w.seats[seat], all = allCards(w, seat), left = p.hand.filter((c) => byKind[c.k].sort === 'folk');
  for (const c of [...left, ...p.bench]) if (can(w, seat, { c: 'cash', card: c.id })) return { c: 'cash', card: c.id };
  for (const c of [...left, ...p.bench]) { const to = benchMatch(w, seat, c), o: Command = { c: 'bench', card: c.id, onto: to?.id }; if (to && p.embers - byKind[c.k].cost >= save && can(w, seat, o)) return o; }
  // Somebody with a twin elsewhere in the deck is worth waiting for.
  const worth = (c: { id: number; k: string; r: number }) => power(c) * (!topCopy(w, seat, c) && all.some((q) => q.id !== c.id && q.k === c.k) ? 1.5 : 1), by = (a: { id: number; k: string; r: number }, b: typeof a) => worth(b) - worth(a) || a.id - b.id;
  const top = left.sort(by)[0], low = [...p.bench].sort(by).pop(); if (!top) return null;
  return p.bench.length < T.bench ? { c: 'bench', card: top.id } : low && worth(top) > worth(low) * 1.2 ? { c: 'take', card: low.id } : null;
}

function night(w: World, seat: number): Command | null {
  if (w.tick % 8) return null;
  const p = w.seats[seat], s = sideOf(w, seat), foes = s.bodies.filter((b) => b.foe && Math.sqrt(b.x * b.x + b.z * b.z) < 14), folk = s.bodies.filter((b) => !b.foe); if (!foes.length) return null;
  const worth = (b: Body) => (b.boss ? 40 : (FOES[b.k].cost || 1) * (b.elite ? 3 : 1)), all = foes.reduce((n, b) => n + worth(b), 0), close = foes.filter((b) => away(b, { x: 0, z: 0 }) < 5), usual = 10 + w.night * 2.2;
  const crowd = (r: number) => { let at = foes[0], n = 0; for (const b of foes) { const v = foes.reduce((q, o) => q + (away(o, b) <= r ? worth(o) : 0), 0); if (v > n) { n = v; at = b; } } return { at, n }; };
  const hexBy = (b: { x: number; z: number }) => HEXES.reduce((a, h, i) => (away(h, b) < away(HEXES[a], b) ? i : a), 0), missing = folk.reduce((n, b) => n + b.max - b.hp, 0), total = folk.reduce((n, b) => n + b.max, 0) || 1;
  if (!p.usedPower && (missing > total * 0.35 || close.reduce((n, b) => n + worth(b), 0) > usual * 0.5 || (all > usual * 1.4 && p.warden === 'outlaw'))) return { c: 'power' };
  if (all > usual * 0.6 && pairOf(s)) return { c: 'fuse' };
  for (const c of [...p.hand].sort((a, b) => byKind[b.k].cost - byKind[a.k].cost)) {
    const def = byKind[c.k]; if (def.sort !== 'call' || p.embers < costOf(w, seat, c.k)) continue;
    const r = ringOf(s.charms, c.k), go = (hex: number): Command | null => { const o: Command = { c: 'play', card: c.id, hex }; return can(w, seat, o) ? o : null; }; let o: Command | null = null;
    switch (c.k) {
      case 'kindling': case 'barter': case 'supplies': o = go(0); break;
      case 'firebomb': case 'arrows': case 'dawnfall': { const q = crowd(r); if (q.n > usual * (def.cost === 1 ? 0.28 : 0.45)) o = go(hexBy(q.at)); break; }
      case 'roots': case 'frost': { const q = crowd(r); if (q.n > usual * 0.42 && away(q.at, { x: 0, z: 0 }) < 9) o = go(hexBy(q.at)); break; }
      case 'mend': { let top: Body | null = null, n = 0; for (const b of folk) { const v = folk.reduce((q, f) => q + (away(f, b) <= r ? Math.min(f.max - f.hp, 70 * c.r) : 0), 0); if (v > n) { n = v; top = b; } } if (top && n > 85 * c.r) o = go(hexBy(top)); break; }
      case 'rally': if (all > usual * 0.7 && folk.filter((b) => b.aim).length >= 2) o = go(0); break;
      case 'shield': { const b = folk.find((q) => q.card && q.hp < q.max * 0.55 && q.hurtT > 0); if (b) o = go(b.home); break; }
      case 'trick': if (foes.some((b) => b.boss || b.elite || b.hp > 160)) o = go(0); break;
      case 'howl': if (all > usual * 0.5) { const h = within(0, 2).find((q) => q > 6 && !barred(s.ground[q]) && !wallOn(s, q)); if (h) o = go(h); } break;
      case 'getup': o = go(0); break;
      case 'storm': if (all > usual * 0.7) o = go(0); break;
      case 'stoke': if (s.hearthMax - s.hearth >= 9) o = go(0); break;
    }
    if (o) return o;
  }
  return null;
}

const LIKES = ['table', 'whetstone', 'satchel', 'coal', 'cloaks', 'salt', 'stew', 'quiver', 'whistle', 'drum', 'nails', 'iron', 'stone', 'tinderbox', 'thorns', 'purse', 'grave', 'echo', 'oldmap', 'bounty'];
/** How much a card would add to a deck. */
function wants(w: World, seat: number, c: { k: string; r: number }): number {
  const mine = allCards(w, seat), def = byKind[c.k], folk = mine.filter((o) => byKind[o.k].sort === 'folk').length, same = mine.filter((o) => o.k === c.k && o.r < 3).length;
  let v = power(c) * (def.sort === 'folk' ? 1 : def.sort === 'work' ? 0.75 : 0.8);
  if (def.sort === 'folk') v += folk < limitOf(w, seat) + 2 ? 14 : 0;
  if (same && canRank(c.k)) v += def.sort === 'folk' ? 16 : 5;
  for (const t of def.tags) v += mine.some((o) => o.k !== c.k && byKind[o.k].tags.includes(t)) ? 5 : 0;
  if (c.k === 'pedlar' || c.k === 'farmer') v -= 6;
  return v - Math.max(0, mine.length - 18) * 3;
}
function dawn(w: World, seat: number): Command | null {
  const p = w.seats[seat], s = sideOf(w, seat), todo = p.todo[0], bestCard = () => allCards(w, seat).filter((c) => c.r < 3 && canRank(c.k)).sort((a, b) => Number(byKind[b.k].sort === 'folk') - Number(byKind[a.k].sort === 'folk') || power(b) - power(a) || a.id - b.id)[0];
  // Whoever sits first says what comes next, and the rest agree. If a friend would rather have something else, that is fine too.
  if (!todo) { const said = mates(w, seat).find((q) => q !== p && q.vote >= 0); if (said) return said.vote === p.vote ? null : { c: 'threat', n: said.vote }; if (p.vote >= 0 || mates(w, seat)[0] !== p) return null; const n = s.options.map((t) => danger(t) * (t.prize.k === 'charm' ? 0.72 : t.prize.k === 'card' || t.prize.k === 'forge' ? 0.82 : t.prize.k === 'heal' && s.hearth < s.hearthMax - 5 ? 0.8 : 1) * (roadsOf(t).length > 2 ? 1.1 : 1)); return { c: 'threat', n: n.indexOf(Math.min(...n)) }; }
  if (todo.k === 'card') { const v = todo.cards.map((c) => wants(w, seat, c)), top = Math.max(...v); return { c: 'pick', n: top > 14 ? v.indexOf(top) : -1 }; }
  if (todo.k === 'charm') return { c: 'pick', n: todo.charms.map((k, i) => ({ i, v: s.charms.includes(k) ? 99 : LIKES.indexOf(k) })).sort((a, b) => a.v - b.v)[0].i };
  if (todo.k === 'forge') { const c = bestCard(); return c ? { c: 'rank', card: c.id } : { c: 'leave' }; }
  const c = bestCard(); if (!todo.ranked && c && p.coins >= rankPrice(w, seat)) return { c: 'rank', card: c.id };
  const buy = todo.stock.map((q, i) => ({ i, v: q.sold || q.price > p.coins || (q.sort === 'charm' && s.charms.includes(q.k)) ? -1 : q.sort === 'charm' ? 60 - LIKES.indexOf(q.k) : wants(w, seat, q) - q.price })).sort((a, b) => b.v - a.v)[0];
  if (buy && buy.v > 18) return { c: 'buy', n: buy.i };
  const junk = allCards(w, seat).filter((q) => q.r === 1).sort((a, b) => power(a) - power(b))[0];
  if (!todo.dropped && junk && w.night > 4 && p.coins >= dropPrice(w, seat) + 4 && can(w, seat, { c: 'drop', card: junk.id })) return { c: 'drop', card: junk.id };
  return { c: 'leave' };
}
/** What it would do now, or nothing if it would rather watch. */
export function botMove(w: World, seat = 0): Command | null { return w.phase === 'day' ? day(w, seat) : w.phase === 'night' ? night(w, seat) : w.phase === 'dawn' ? dawn(w, seat) : null; }
