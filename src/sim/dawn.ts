/** What a night leaves behind: a card to pick, a prize to take, and now and then a trader. */
import { T } from '../config/tuning';
import { byKind, canRank, openCards } from './cards';
import { CHARMS } from './charms';
import { CHARM, OFFER, pick, shuffle, stream, TRADE, weighted, nextRandom } from './rng';
import type { Card, Side, Todo, World } from './types';

/** Every card a player owns, wherever it is. */
export function allCards(w: World, seat: number): Card[] { const p = w.seats[seat]; return [...p.draw, ...p.hand, ...p.bench, ...p.discard, ...w.sides[p.side].placed.filter((q) => q.seat === seat).map((q) => q.card)]; }

function cards(w: World, s: { rng: number }, n: number, rare: boolean): { k: string; r: number }[] {
  const night = w.night, open = openCards(w.pool), out: { k: string; r: number }[] = [];
  const odds = rare ? [0, 55, 32 + night, 13] : [62 - night * 1.6, 30 + night * 0.4, 3 + night, 1.5 + night * 0.35];
  while (out.length < n) {
    const tier = weighted(s, odds), list = open.filter((c) => c.rare === tier && !out.some((o) => o.k === c.k)); if (!list.length) { if (rare) odds[0] = 1; if (out.length + 1 >= open.length) break; continue; }
    const c = pick(s, list), two = nextRandom(s) < (night >= 10 ? 0.3 : night >= 5 ? 0.14 : 0);
    out.push({ k: c.k, r: two && canRank(c.k) ? 2 : 1 });
  }
  return out;
}
const charms = (s: { rng: number }, side: Side, n: number, not: string[] = []) => shuffle(s, CHARMS.filter((c) => !side.charms.includes(c.k) && !not.includes(c.k)).map((c) => c.k)).slice(0, n);

/** Everything a player gets to choose this morning, in order. */
export function todoFor(w: World, seat: number): Todo[] {
  const p = w.seats[seat], side = w.sides[p.side], key = w.night * 8 + seat, out: Todo[] = [], prize = side.threat.prize, more = side.charms.includes('oldmap') ? 4 : 3;
  // A trader never sells what is on offer as a prize the same morning, or somebody could end up with two.
  // A charm helps everybody around the hearth, so players take turns to choose one.
  const group = w.seats.filter((q) => q.side === p.side), mine = group[side.gifts % group.length] === p, list = prize.k === 'charm' && mine ? charms(stream(w.seed, CHARM, key), side, 3) : [];
  if (list.length) out.push({ k: 'charm', charms: list });
  if (prize.k === 'card') out.push({ k: 'card', cards: cards(w, stream(w.seed, OFFER, key + 4), more, true), rare: true });
  if (prize.k === 'forge' && allCards(w, seat).some((c) => c.r < 3 && canRank(c.k))) out.push({ k: 'forge' });
  out.push({ k: 'card', cards: cards(w, stream(w.seed, OFFER, key), more, false), rare: false });
  if (w.night % T.trader === 0) {
    const s = stream(w.seed, TRADE, key), off = p.warden === 'outlaw' ? 0.75 : 1;
    const stock = [...cards(w, s, 3, false), ...cards(w, s, 1, true)].map((c) => ({ sort: 'card' as const, ...c, price: Math.round((T.price.card[byKind[c.k].rare] + (c.r - 1) * 5) * off), sold: false }));
    out.push({ k: 'trade', dropped: false, ranked: false, stock: [...stock, ...charms(s, side, 2, list).map((k) => ({ sort: 'charm' as const, k, r: 1, price: Math.round(T.price.charm * off), sold: false }))] });
  }
  return out;
}
export const dropPrice = (w: World, seat: number) => Math.round(T.price.drop * (w.seats[seat].warden === 'outlaw' ? 0.75 : 1));
export const rankPrice = (w: World, seat: number) => Math.round(T.price.rank * (w.seats[seat].warden === 'outlaw' ? 0.75 : 1));
/** What trading in a spare copy brings. */
export const sparePrice = (c: { k: string; r: number }) => T.price.spare[byKind[c.k].rare] * c.r;
export function gainCharm(s: Side, k: string) { s.charms.push(k); if (k === 'stone') { s.hearthMax += 15; s.hearth += 15; } }
