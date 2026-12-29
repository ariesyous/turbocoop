import { describe, expect, it } from 'vitest';
import { countTags } from '../src/sim/bonds';
import { byKind } from '../src/sim/cards';
import { todoFor } from '../src/sim/dawn';
import { act, can, why } from '../src/sim/orders';
import { countOf, threatsFor } from '../src/sim/threats';
import { barred, type Command, type World } from '../src/sim/types';
import { createWorld, fingerprint, folkOut, limitOf } from '../src/sim/world';
import { playRun } from './play';

const pair = (o = {}) => createWorld({ seed: 11, pool: 18, warden: 'captain', friend: { warden: 'witch', name: 'Robin' }, ...o });
const give = (w: World, seat: number, k: string, r = 1) => { const c = { id: w.nextId++, k, r }; w.seats[seat].hand.push(c); w.seats[seat].embers = 99; return c.id; };
const free = (w: World) => w.sides[0].ground.findIndex((g, h) => h > 6 && !barred(g) && !w.sides[0].placed.some((p) => p.hexes.includes(h)));
const put = (w: World, seat: number, k: string, hex = free(w)) => { const card = give(w, seat, k); expect(why(w, seat, { c: 'play', card, hex })).toBe(''); act(w, seat, { c: 'play', card, hex }); return { card, hex }; };
/** To the morning after tonight, without a fight. */
const toDawn = (w: World, prize: World['sides'][0]['threat']['prize'] = { k: 'coins', n: 1 }) => { w.phase = 'dawn'; w.sides[0].threat.prize = prize; w.sides[0].options = threatsFor(w.seed, w.hard, w.night + 1, 'valley', 2); w.seats.forEach((p, i) => { p.vote = -1; p.todo = todoFor(w, i); }); };

describe('two players around one hearth', () => {
  it('have a deck, a hand, embers and room for folk each', () => {
    const w = pair(), [a, b] = w.seats; expect(w.mode).toBe('coop'); expect(w.sides).toHaveLength(1); expect([a.side, b.side]).toEqual([0, 0]); expect([a.warden, b.warden, b.name]).toEqual(['captain', 'witch', 'Robin']);
    const all = [...a.draw, ...a.hand, ...b.draw, ...b.hand].map((c) => c.id); expect(new Set(all).size).toBe(all.length); expect([a.hand.length, b.hand.length]).toEqual([5, 5]);
    for (let i = 0; i < limitOf(w, 0); i++) put(w, 0, 'guard'); expect(why(w, 0, { c: 'play', card: give(w, 0, 'archer'), hex: free(w) })).toMatch(/No room/); put(w, 1, 'archer'); expect([folkOut(w, 0), folkOut(w, 1)]).toEqual([limitOf(w, 0), 1]);
  });
  it('have a bench each', () => {
    const w = pair(), a = give(w, 0, 'guard'), b = give(w, 1, 'guard'), more = give(w, 1, 'guard'); act(w, 0, { c: 'bench', card: a }); act(w, 1, { c: 'bench', card: b }); expect(w.seats.map((p) => p.bench.map((c) => c.id))).toEqual([[a], [b]]);
    for (const o of [{ c: 'bench', card: more, onto: a }, { c: 'take', card: a }, { c: 'play', card: a, hex: free(w) }] as Command[]) expect(can(w, 1, o), o.c).toBe(false);
    // A friend's match is still a match, but only your own rank 3 one makes a copy spare. Theirs may be all you ever get to see of it.
    const { hex } = put(w, 0, 'archer'), up = give(w, 1, 'archer'); act(w, 1, { c: 'bench', card: up }); expect(act(w, 1, { c: 'play', card: up, hex })).toBe(true); const p = w.sides[0].placed.find((q) => q.hex === hex)!; expect([p.seat, p.card.r]).toEqual([0, 2]); p.card.r = 3; expect(can(w, 1, { c: 'cash', card: give(w, 1, 'archer') })).toBe(false); expect(can(w, 0, { c: 'cash', card: give(w, 0, 'archer') })).toBe(true);
  });
  it('cannot swap out each other’s folk', () => { const w = pair(), { hex } = put(w, 1, 'guard'); expect(can(w, 0, { c: 'play', card: give(w, 0, 'archer'), hex })).toBe(false); expect(can(w, 1, { c: 'play', card: give(w, 1, 'archer'), hex })).toBe(true); });
  it('make bonds together, and can make each other’s folk stronger', () => {
    const w = pair(), g = put(w, 0, 'guard'); put(w, 1, 'knight'); expect(countTags(w.sides[0]).guard).toBe(2); expect(w.sides[0].bonds.guard).toBe(1);
    const gift = give(w, 1, 'guard'); expect(act(w, 1, { c: 'play', card: gift, hex: g.hex })).toBe(true); const p = w.sides[0].placed.find((q) => q.card.id === g.card)!; expect([p.card.r, p.seat]).toEqual([2, 0]);
  });
  it('cannot move or take back what is not theirs', () => { const w = pair(), g = put(w, 0, 'guard'); expect(can(w, 1, { c: 'take', card: g.card })).toBe(false); expect(can(w, 1, { c: 'move', card: g.card, hex: free(w) })).toBe(false); expect(can(w, 0, { c: 'take', card: g.card })).toBe(true); });
  it('light the night when both are ready, and not before', () => {
    const w = pair(); act(w, 0, { c: 'ready' }); expect(w.phase).toBe('day'); act(w, 0, { c: 'ready', on: false }); act(w, 1, { c: 'ready' }); expect(w.phase).toBe('day'); act(w, 0, { c: 'ready' }); expect(w.phase).toBe('night');
    const v = pair(); act(v, 0, { c: 'ready' }); put(v, 0, 'guard'); expect(v.seats[0].ready, 'still busy').toBe(false);
  });
  it('have to agree on what comes next', () => {
    const w = pair(); toDawn(w); for (const i of [0, 1]) { expect(why(w, i, { c: 'threat', n: 0 })).toBe('Something else first.'); act(w, i, { c: 'pick', n: -1 }); if (!i) { act(w, 0, { c: 'threat', n: 1 }); expect(w.phase).toBe('dawn'); } }
    act(w, 1, { c: 'threat', n: 0 }); expect([w.phase, w.seats[0].vote, w.seats[1].vote]).toEqual(['dawn', 1, 0]); const want = w.sides[0].options[0]; act(w, 0, { c: 'threat', n: 0 }); expect([w.phase, w.night]).toEqual(['day', 2]); expect(w.sides[0].threat).toEqual(want); expect(w.seats.map((p) => p.vote)).toEqual([-1, -1]);
  });
  it('take turns with charms, and never end up with the same one twice', () => {
    const w = pair(), who = () => w.seats.map((p) => p.todo.some((t) => t.k === 'charm')); toDawn(w, { k: 'charm' }); expect(who()).toEqual([true, false]); w.sides[0].gifts = 1; toDawn(w, { k: 'charm' }); expect(who()).toEqual([false, true]);
    const t = w.seats[1].todo[0]; if (t.k !== 'charm') throw new Error('No charm'); w.sides[0].charms = [t.charms[0]]; expect(why(w, 1, { c: 'pick', n: 0 })).toMatch(/already/); expect(can(w, 1, { c: 'pick', n: 1 })).toBe(true);
    w.night = 3; toDawn(w); for (const p of w.seats) p.coins = 99; const shop = (i: number) => { while (w.seats[i].todo[0].k !== 'trade') act(w, i, { c: 'pick', n: -1 }); return w.seats[i].todo[0] as Extract<World['seats'][0]['todo'][0], { k: 'trade' }>; };
    const a = shop(0), b = shop(1), n = a.stock.findIndex((q) => q.sort === 'charm'); b.stock[n].k = a.stock[n].k; expect(act(w, 0, { c: 'buy', n })).toBe(true); expect(why(w, 1, { c: 'buy', n })).toMatch(/already/);
  });
  it('meet more monsters than somebody alone, of the same sort', () => {
    for (let night = 1; night < 15; night++) { const one = threatsFor(5, 1, night, 'valley')[0], two = threatsFor(5, 1, night, 'valley', 2)[0], n = (t: typeof one) => countOf(t).reduce((q, g) => q + g.n, 0); expect(two.land).toBe(one.land); if (!one.boss) expect(n(two)).toBeGreaterThan(n(one)); expect(two.groups.every((g) => Number.isInteger(g.n))).toBe(true); }
  });
  it('keep their own powers and gifts', () => {
    const w = pair({ friend: { warden: 'outlaw', name: '' } }); put(w, 0, 'guard'); act(w, 0, { c: 'ready' }); act(w, 1, { c: 'ready' }); expect(act(w, 1, { c: 'power' })).toBe(true); expect(act(w, 0, { c: 'power' })).toBe(true); expect([w.sides[0].power, w.sides[0].powerT > 0], 'the outlaw’s power lasts').toEqual(['outlaw', true]); expect(can(w, 1, { c: 'power' })).toBe(false);
  });
  it('see whole runs through, the same way every time', () => {
    for (const hard of [0, 2]) { const o = { seed: 77 + hard, hard, pool: 18, warden: 'captain', friend: { warden: 'witch', name: '' } }, a = playRun(o), b = playRun(o); expect(a.w.phase).toBe('over'); expect(fingerprint(a.w)).toBe(fingerprint(b.w)); expect(a.w.seats.every((p) => p.played > 5)).toBe(true); expect([...a.w.seats.flatMap((p) => [...p.draw, ...p.hand, ...p.discard])].every((c) => byKind[c.k])).toBe(true); }
  }, 20000);
});
