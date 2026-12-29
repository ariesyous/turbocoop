import { describe, expect, it } from 'vitest';
import { botMove } from '../src/sim/bot';
import { SEEDS, readCode, writeCode } from '../src/sim/code';
import { byKind, CARDS, canRank, LOCKED, openCards, textOf } from '../src/sim/cards';
import { CHARMS } from '../src/sim/charms';
import { monster } from '../src/sim/combat';
import { allCards, todoFor } from '../src/sim/dawn';
import { BOSSES, FOES } from '../src/sim/foes';
import { stand } from '../src/sim/guests';
import { cover, GATES, HEXES, hexAt, hexOf, NEXT, steps, within } from '../src/sim/hex';
import { LANDS } from '../src/sim/lands';
import { act, can, why } from '../src/sim/orders';
import { nextRandom, pick, roll } from '../src/sim/rng';
import { threatsFor } from '../src/sim/threats';
import { barred, type Command, type World } from '../src/sim/types';
import { WARDENS } from '../src/sim/wardens';
import { createWorld, dusk, fingerprint, step } from '../src/sim/world';
import { playRun } from './play';
import SEEDED from './saves/seeds.json';

/** The source of the simulation, to check what it uses. */
const CODE = import.meta.glob(['../src/sim/*.ts', '../src/config/tuning.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const fresh = (o = {}) => createWorld({ seed: 7, pool: 18, ...o });
/** Put a card straight into the hand, with embers to spare. */
function give(w: World, k: string, r = 1) { const c = { id: w.nextId++, k, r }; w.seats[0].hand.push(c); w.seats[0].embers = 99; return c.id; }
const clear = (w: World, from = 7) => HEXES.findIndex((_, h) => h >= from && !barred(w.sides[0].ground[h]) && !w.sides[0].placed.some((p) => p.hexes.includes(h)));
function put(w: World, k: string, hex = clear(w), r = 1) { const card = give(w, k, r), o: Command = { c: 'play', card, hex, rot: 0 }; if (!act(w, 0, o)) throw new Error(`${k}: ${why(w, 0, o)}`); return card; }
/** Send a few monsters in and play the night out. */
function night(w: World, foes: string[], each: (w: World) => void = () => {}) {
  w.sides[0].threat = { ...w.sides[0].threat, twist: '', boss: '', groups: foes.map((k, i) => ({ k, n: 1, gate: i % 6, t: 0, gap: 0, elite: false })) };
  if (w.phase === 'day') dusk(w);
  let n = 0; while (w.phase === 'night') { step(w); each(w); if (++n > 20 * 300) throw new Error('The night never ends'); }
  return n / 20;
}

describe('the map', () => {
  it('numbers hexes from the hearth outwards and finds them again', () => {
    expect(HEXES).toHaveLength(127);
    HEXES.forEach((h, i) => { expect(hexOf(h.q, h.r)).toBe(i); expect(hexAt(h.x + 0.4, h.z - 0.4)).toBe(i); for (const n of NEXT[i]) if (n >= 0) expect(steps(i, n)).toBe(1); });
    expect(within(0, 2)).toHaveLength(19); expect(cover('line', 0, 1)).toHaveLength(3);
  });
  it('always leaves a way in from every road', () => { for (let seed = 1; seed < 150; seed++) { const s = createWorld({ seed }).sides[0]; for (const g of GATES) { expect(barred(s.ground[g])).toBe(false); expect(s.far[g]).toBeLessThan(12); } } });
});

describe('the same run twice', () => {
  it('uses no maths that browsers may round differently', () => {
    expect(Object.keys(CODE).length).toBeGreaterThan(18);
    for (const [f, text] of Object.entries(CODE)) expect(text.match(/Math\.(?!sqrt|imul|round|floor|ceil|abs|min|max)\w+|[\w)\]] ?\*\*|\bDate\b|performance\./g), f).toBeNull();
  });
  it('comes out the same from the same seed, even when saved in the middle of a night', () => {
    const run = (reload: boolean) => { let w = fresh({ seed: 99 }); const marks: number[] = [];
      for (let i = 0; i < 9000 && w.phase !== 'over'; i++) { const o = botMove(w); if (o) act(w, 0, o); if (w.phase === 'night') step(w); if (reload && i % 237 === 0) w = JSON.parse(JSON.stringify(w)); if (i % 100 === 0) marks.push(fingerprint(w)); }
      return marks; };
    const a = run(false); expect(a.length).toBeGreaterThan(30); expect(run(true)).toEqual(a);
  });
  it('brings the same threats and offers however the fights go', () => {
    const at = (night: number) => JSON.stringify(threatsFor(5, 1, night, 'mire')); expect(at(8)).toBe(at(8));
    const a = fresh({ seed: 5 }), b = fresh({ seed: 5 }); put(a, 'knight'); night(a, ['wolf']); night(b, ['wolf', 'wolf']);
    expect(a.seats[0].todo).toEqual(b.seats[0].todo); expect(a.sides[0].options).toEqual(b.sides[0].options);
  });
});

/** A number that changes if anything in it does. */
const mark = (v: unknown) => { let h = 7; for (const c of JSON.stringify(v)) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return h; };
describe('run codes from the first release', () => {
  // If this fails, codes people have passed on bring different nights than they did. That can be worth it, but not by accident.
  it('still bring the same map, nights and offers', () => {
    for (const o of SEEDED) {
      const w = createWorld({ seed: o.seed, hard: o.hard, pool: o.hard * 10 }); expect(mark(w.sides[0].ground)).toBe(o.map);
      for (let n = 1; n <= 15; n++) { expect(mark(LANDS.map((l) => threatsFor(o.seed, o.hard, n, l.k))), `night ${n}`).toBe(o.nights[n - 1]); w.night = n; w.sides[0].threat.prize = { k: n % 2 ? 'charm' : 'card' }; expect(mark(todoFor(w, 0)), `offers ${n}`).toBe(o.offers[n - 1]); }
    }
  });
});

describe('cards', () => {
  it('are always in exactly one place, whatever anybody does', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const w = fresh({ seed, warden: WARDENS[seed % 3].k, hard: 0 }), dice = { rng: seed };
      for (let i = 0; i < 6000 && w.phase !== 'over'; i++) {
        const p = w.seats[0], s = w.sides[0], cards = [...p.hand, ...s.placed.map((q) => q.card)], any = cards.length ? pick(dice, cards).id : 0, before = new Set(allCards(w, 0).map((c) => c.id)), ranks = allCards(w, 0).reduce((n, c) => n + c.r, 0);
        const o = pick<Command>(dice, [{ c: 'play', card: any, hex: roll(dice, 127), rot: roll(dice, 6) }, { c: 'play', card: any, hex: roll(dice, 40), rot: 0 }, { c: 'move', card: any, hex: roll(dice, 127) }, { c: 'take', card: any }, { c: 'power' }, { c: 'fuse' }, { c: 'pick', n: roll(dice, 5) - 1 }, { c: 'buy', n: roll(dice, 7) }, { c: 'drop', card: any }, { c: 'rank', card: any }, { c: 'leave' }, { c: 'threat', n: roll(dice, 3) }, ...(nextRandom(dice) < 0.1 ? [{ c: 'ready' } as const] : [])]);
        const legal = can(w, 0, o), copy = legal ? '' : JSON.stringify(w); expect(act(w, 0, o)).toBe(legal); if (!legal) expect(JSON.stringify(w)).toBe(copy);
        if (w.phase === 'night') { step(w); step(w); }
        const ids = allCards(w, 0).map((c) => c.id); expect(new Set(ids).size).toBe(ids.length);
        for (const id of before) if (!ids.includes(id)) expect(['play', 'drop']).toContain(o.c); // merged, used up or sold
        if (legal && o.c === 'play' && ids.length < before.size) expect(allCards(w, 0).reduce((n, c) => n + c.r, 0)).toBeLessThanOrEqual(ranks);
        for (const q of s.placed) { if (byKind[q.card.k].sort === 'folk' && w.phase === 'day') expect(s.bodies.filter((b) => b.card === q.card.id)).toHaveLength(1); expect(q.hexes.every((h) => h > 0)).toBe(true); }
      }
    }
  });
  it('swap with one of the same sort, even when the village is full', () => {
    const w = fresh(), hex = clear(w, 20), out = put(w, 'guard', hex), wall = put(w, 'palisade', 40); while (can(w, 0, { c: 'play', card: give(w, 'archer'), hex: clear(w) })) put(w, 'archer'); const n = w.sides[0].placed.length, card = give(w, 'healer'); w.seats[0].ready = true;
    expect(why(w, 0, { c: 'play', card, hex: clear(w) })).toMatch(/No room/); expect(act(w, 0, { c: 'play', card, hex })).toBe(true); expect(w.sides[0].placed).toHaveLength(n); expect(w.sides[0].placed.find((p) => p.hexes.includes(hex))!.card.id).toBe(card); expect(w.sides[0].bodies.filter((b) => b.home === hex)).toHaveLength(1);
    expect(w.seats[0].discard.map((c) => c.id)).toContain(out); expect(w.seats[0].ready).toBe(false);
    // Folk do not push out walls, nor the other way round, and nobody makes way for their own kind.
    const on = w.sides[0].placed.find((p) => p.card.id === wall)!.hexes[0]; expect(why(w, 0, { c: 'play', card: give(w, 'guard'), hex: on })).toMatch(/in the way/); expect(can(w, 0, { c: 'play', card: give(w, 'tower'), hex })).toBe(false); expect(can(w, 0, { c: 'play', card: give(w, 'tower'), hex: on })).toBe(true);
    w.sides[0].placed.find((p) => p.card.id === card)!.card.r = 3; expect(why(w, 0, { c: 'play', card: give(w, 'healer'), hex })).toMatch(/any stronger/);
  });
  describe('on the bench', () => {
    const at = (w: World) => w.seats[0], ids = (w: World) => at(w).bench.map((c) => c.id), sit = (w: World, k: string, r = 1) => { const card = give(w, k, r); expect(act(w, 0, { c: 'bench', card })).toBe(true); return card; };
    it('wait for free, take no room, and are still there days later', () => {
      const w = fresh(), room = w.sides[0].placed.length, card = give(w, 'guard'), deck = allCards(w, 0).length; at(w).embers = 0; at(w).ready = true; expect(why(w, 0, { c: 'bench', card })).toBe(''); act(w, 0, { c: 'bench', card });
      expect(at(w).hand.some((c) => c.id === card)).toBe(false); expect(at(w).ready).toBe(false); expect(w.sides[0].placed).toHaveLength(room); expect(allCards(w, 0)).toHaveLength(deck); expect(why(w, 0, { c: 'bench', card })).toMatch(/Already/);
      put(w, 'guard'); night(w, ['wolf']); expect(w.phase).toBe('dawn'); expect(ids(w)).toEqual([card]); while (at(w).todo.length) act(w, 0, botMove(w)!); act(w, 0, { c: 'threat', n: 0 }); expect([w.phase, w.night]).toEqual(['day', 2]); expect(ids(w)).toEqual([card]);
    });
    it('are folk, three at most, and only by day', () => {
      const w = fresh(); for (const k of ['tower', 'palisade', 'firebomb']) expect(why(w, 0, { c: 'bench', card: give(w, k) })).toMatch(/only for folk/); for (const k of ['guard', 'archer', 'healer']) sit(w, k);
      expect(why(w, 0, { c: 'bench', card: give(w, 'smith') })).toMatch(/full/); const late = give(w, 'guard'); dusk(w); for (const o of [{ c: 'bench', card: late, onto: ids(w)[0] }, { c: 'bench', card: late }, { c: 'take', card: ids(w)[0] }, { c: 'cash', card: late }, { c: 'play', card: ids(w)[0], hex: clear(w) }] as Command[]) expect(why(w, 0, o)).toBe('Only by day.');
      expect(why(fresh(), 0, { c: 'bench', card: 99999 })).toMatch(/not in your hand/);
    });
    it('combine for the same embers as on the map', () => {
      const w = fresh(), one = sit(w, 'knight'), cost = byKind.knight.cost, two = give(w, 'knight'), other = sit(w, 'archer'); expect(why(w, 0, { c: 'bench', card: two, onto: other })).toMatch(/same/); expect(why(w, 0, { c: 'bench', card: one, onto: one })).toMatch(/Nobody/); expect(why(w, 0, { c: 'bench', card: two, onto: 99999 })).toMatch(/Nobody/);
      at(w).embers = cost - 1; expect(why(w, 0, { c: 'bench', card: two, onto: one })).toBe('Not enough embers.'); at(w).embers = cost; expect(act(w, 0, { c: 'bench', card: two, onto: one })).toBe(true); expect(at(w).embers).toBe(0); expect(at(w).bench.find((c) => c.id === one)!.r).toBe(2);
      // Two who both sit there can be put together as well, and then there is nothing left to gain.
      const three = sit(w, 'knight'); at(w).embers = cost; act(w, 0, { c: 'bench', card: three, onto: one }); expect(at(w).bench.map((c) => [c.k, c.r])).toEqual([['knight', 3], ['archer', 1]]); expect(why(w, 0, { c: 'bench', card: give(w, 'knight'), onto: one })).toMatch(/any stronger/);
    });
    it('come off the map, alone or onto their match', () => {
      const w = fresh(), hex = clear(w, 20), card = put(w, 'guard', hex, 2); at(w).embers = 0; expect(act(w, 0, { c: 'bench', card })).toBe(true); expect(ids(w)).toEqual([card]); expect(w.sides[0].bodies.some((b) => b.card === card)).toBe(false); expect(at(w).discard.some((c) => c.id === card)).toBe(false);
      const more = put(w, 'guard', hex); at(w).embers = 0; expect(act(w, 0, { c: 'bench', card: more, onto: card })).toBe(true); expect(at(w).bench).toEqual([{ id: card, k: 'guard', r: 3 }]); expect(w.sides[0].placed.some((p) => p.hex === hex)).toBe(false);
    });
    it('are played from there, and trade places with whoever they land on', () => {
      const w = fresh(), hex = clear(w, 20), out = put(w, 'guard', hex), card = sit(w, 'knight', 2); at(w).embers = byKind.knight.cost; expect(act(w, 0, { c: 'play', card, hex })).toBe(true); expect(at(w).embers).toBe(0); expect(ids(w)).toEqual([out]); expect(at(w).discard.some((c) => c.id === out)).toBe(false); expect(w.sides[0].placed.find((p) => p.hex === hex)!.card.id).toBe(card);
      const twin = sit(w, 'knight'); act(w, 0, { c: 'play', card: twin, hex }); expect(at(w).embers).toBeLessThan(99); expect(w.sides[0].placed.find((p) => p.hex === hex)!.card.r).toBe(3); expect(ids(w)).toEqual([out]);
      expect(act(w, 0, { c: 'take', card: out })).toBe(true); expect(ids(w)).toEqual([]); expect(at(w).discard.map((c) => c.id)).toContain(out);
    });
    it('can be made better or parted with at the trader', () => {
      const w = fresh(), card = sit(w, 'guard'), all = allCards(w, 0).length; w.phase = 'dawn'; at(w).coins = 99; at(w).todo = [{ k: 'trade', dropped: false, ranked: false, stock: [] }]; expect(act(w, 0, { c: 'rank', card })).toBe(true); expect(at(w).bench[0].r).toBe(2); expect(act(w, 0, { c: 'drop', card })).toBe(true); expect(ids(w)).toEqual([]); expect(allCards(w, 0)).toHaveLength(all - 1);
    });
  });
  it('are traded in once there is one of rank 3, on the map or on the bench', () => {
    const w = fresh(), p = w.seats[0], hex = clear(w, 20), spare = give(w, 'guard'), no = /spare copy/; expect(why(w, 0, { c: 'cash', card: spare })).toMatch(no); const top = put(w, 'guard', hex, 2); expect(why(w, 0, { c: 'cash', card: spare })).toMatch(no);
    w.sides[0].placed.find((q) => q.card.id === top)!.card.r = 3; const had = p.coins, all = allCards(w, 0).length; p.embers = 0; expect(act(w, 0, { c: 'cash', card: spare })).toBe(true); expect(p.coins).toBe(had + 2); expect(allCards(w, 0)).toHaveLength(all - 1); expect(allCards(w, 0).some((c) => c.id === spare)).toBe(false);
    // The rarer and the better, the more. Neither the rank 3 one itself nor a second of them can go by accident.
    const twin = give(w, 'guard', 3); expect(why(w, 0, { c: 'cash', card: twin })).toMatch(no); act(w, 0, { c: 'take', card: top }); expect(why(w, 0, { c: 'cash', card: give(w, 'guard') })).toMatch(no); act(w, 0, { c: 'bench', card: twin });
    const two = give(w, 'guard', 2); act(w, 0, { c: 'cash', card: two }); expect(p.coins).toBe(had + 6); act(w, 0, { c: 'bench', card: give(w, 'quickstep', 3) }); act(w, 0, { c: 'cash', card: give(w, 'quickstep') }); expect(p.coins).toBe(had + 11);
    const v = fresh(), q = v.seats[0]; q.draw = []; q.discard = []; q.hand = []; act(v, 0, { c: 'bench', card: give(v, 'guard', 3) }); for (let i = 0; i < 4; i++) give(v, 'guard'); expect(why(v, 0, { c: 'cash', card: q.hand[0].id })).toMatch(/at least 5/); give(v, 'archer'); expect(can(v, 0, { c: 'cash', card: q.hand[0].id })).toBe(true);
  });
  it('are never lost or doubled by a bot, whatever it does with them', () => {
    let used = 0, cashed = 0; for (const [seed, warden] of [[7, 'captain'], [8, 'witch'], [9, 'outlaw']] as const) playRun({ seed, pool: 18, warden, hard: 0 }, () => false, (w) => {
      const all = allCards(w, 0), o = botMove(w); expect(new Set(all.map((c) => c.id)).size).toBe(all.length); expect(w.seats[0].bench.length).toBeLessThanOrEqual(3); expect(w.seats[0].bench.every((c) => byKind[c.k].sort === 'folk')).toBe(true); if (w.phase !== 'day' || !o) return o;
      const v = structuredClone(w); if (act(v, 0, o)) { const n = allCards(v, 0).length, merged = o.c === 'bench' && o.onto !== undefined, gone = o.c === 'cash' || merged ? 1 : 0; if (o.c !== 'play') expect(n, JSON.stringify(o)).toBe(all.length - gone); used += o.c === 'bench' ? 1 : 0; cashed += o.c === 'cash' ? 1 : 0; } return o;
    });
    expect(used).toBeGreaterThan(10); expect(cashed).toBeGreaterThan(0);
  }, 20000);
  it('say what they do, with no blanks left in', () => { for (const c of CARDS) for (const r of [1, 2, 3]) { expect(textOf(c.k, r)).not.toMatch(/[{}]/); expect(textOf(c.k, r).length).toBeGreaterThan(8); } expect(new Set(CARDS.map((c) => c.k)).size).toBe(CARDS.length); });
  it('have locked ones that exist, and enough open from the start', () => { for (const k of LOCKED) expect(byKind[k], k).toBeTruthy(); expect(openCards(0).length).toBe(CARDS.length - LOCKED.length); expect(openCards(0).filter((c) => c.rare === 0).length).toBeGreaterThan(12); });
  it('get stronger when played onto their match, up to rank 3', () => {
    for (const c of CARDS.filter((q) => q.sort !== 'call' && canRank(q.k))) {
      const w = fresh(), hex = clear(w, 20), id = put(w, c.k, hex), size = () => (c.sort === 'folk' ? w.sides[0].bodies.find((b) => b.card === id)!.max : w.sides[0].works.find((q) => q.card === id)!.max), was = size();
      put(w, c.k, hex); expect(w.sides[0].placed).toHaveLength(1); expect(w.sides[0].placed[0].card.r).toBe(2); if (!c.work?.trap) expect(size()).toBeGreaterThan(was); put(w, c.k, hex); expect(can(w, 0, { c: 'play', card: give(w, c.k), hex, rot: 0 })).toBe(false);
    }
  });
});

describe('the night', () => {
  it('ends for every monster, with or without a village to fight', () => { for (const k of Object.keys(FOES)) { const w = fresh({ seed: 3 }); const t = night(w, [k, k]); expect(t, k).toBeLessThan(200); } });
  it('ends when the hearth is walled in', () => {
    for (const k of Object.keys(FOES).filter((q) => !FOES[q].boss)) {
      const w = fresh({ seed: 11 }); for (const h of within(0, 2).filter((q) => HEXES[q].ring === 2)) w.sides[0].placed.push({ card: { id: w.nextId++, k: 'stonewall', r: 3 }, seat: 0, hex: h, rot: 0, hexes: [h] });
      expect(night(w, [k, k, k]), k).toBeLessThan(200);
    }
  });
  it('is survivable by nobody: a hearth on its own falls sooner or later', () => { const { w } = playRun({ seed: 4, pool: 0 }, undefined, (q) => (q.phase === 'day' ? { c: 'ready' } : botMove(q))); expect(w.won).toBe(false); expect(w.night).toBeGreaterThan(2); });
  it('lets every one of the folk do something about it', () => {
    for (const c of CARDS.filter((q) => q.sort === 'folk')) {
      const w = fresh({ seed: 21 }), seen = new Set<string>(); put(w, c.k, clear(w, 3)); put(w, 'guard', clear(w, 4)); const quiet = fresh({ seed: 21 }); put(quiet, 'guard', clear(quiet, 4));
      const go = (q: World) => { let n = 0; night(q, ['bandit', 'bandit', 'bandit', 'dire', 'dire', 'hollow'], (x) => { for (const e of x.events) { if (x === w) seen.add(e.k); if (e.k === 'hit' || e.k === 'crit') n += e.n; } }); return n; };
      const a = go(w), b = go(quiet); expect(a !== b || w.seats[0].coins > quiet.seats[0].coins, c.k).toBe(true);
    }
  });
  it('lets every work do something about it', () => {
    for (const c of CARDS.filter((q) => q.sort === 'work')) {
      const run = (k: string) => { const w = fresh({ seed: 21 }); const path = [...Array(6).keys()].map((g) => { let h = GATES[g]; while (HEXES[h].ring > 3) h = w.sides[0].flow[h]; return h; }); put(w, 'guard', path[1]); if (k) for (const h of path) { if (k && [0, 1, 2, 3, 4, 5].some((rot) => { const o: Command = { c: 'play', card: give(w, k), hex: h, rot }; return can(w, 0, o) && act(w, 0, o); })) continue; }
        const t = night(w, ['dire', 'dire', 'bandit', 'bandit', 'hollow', 'dire', 'bandit']); return `${t.toFixed(2)} ${w.sides[0].hearth} ${w.sides[0].kills}`; };
      expect(run(c.k), c.k).not.toBe(run(''));
    }
  });
  it('lets every call do something', () => {
    for (const c of CARDS.filter((q) => q.sort === 'call')) for (const r of [1, 3]) {
      const w = fresh({ seed: 8 }); put(w, 'guard', 1); put(w, 'archer', 2); w.sides[0].hearth = 20; w.sides[0].threat = { ...w.sides[0].threat, groups: [{ k: 'dire', n: 4, gate: 0, t: 0, gap: 0, elite: false }] };
      if (c.call!.when !== 'day') { dusk(w); for (let i = 0; i < 20 * 5; i++) step(w); }
      if (c.k === 'getup') { const b = w.sides[0].bodies.find((q) => q.k === 'archer')!; b.hp = 1; b.burnT = 1; b.burnD = 100; step(w); expect(w.sides[0].fallen).toHaveLength(1); }
      w.sides[0].bodies.filter((b) => !b.foe).forEach((b) => { b.hp = b.max / 2; });
      const foe = w.sides[0].bodies.find((b) => b.foe), id = give(w, c.k, r), hex = c.call!.aim === 'folk' ? 1 : foe ? hexAt(foe.x, foe.z) : 1, before = JSON.stringify([w.sides[0], w.seats[0].hand.length, w.seats[0].embers, w.seats[0].coins]);
      expect(why(w, 0, { c: 'play', card: id, hex })).toBe(''); act(w, 0, { c: 'play', card: id, hex }); expect(JSON.stringify([w.sides[0], w.seats[0].hand.length + 1, w.seats[0].embers, w.seats[0].coins])).not.toBe(before); expect(w.events.some((e) => e.k === 'call')).toBe(true);
      if (w.phase === 'night') for (let i = 0; i < 40; i++) step(w);
    }
  });
  it('gives every warden a power that works', () => { for (const q of WARDENS) { const w = fresh({ warden: q.k }); put(w, 'guard', 1); dusk(w); for (let i = 0; i < 60; i++) step(w); w.sides[0].bodies.find((b) => b.card)!.hp /= 2; const was = JSON.stringify(w.sides[0]); expect(act(w, 0, { c: 'power' })).toBe(true); expect(JSON.stringify(w.sides[0])).not.toBe(was); expect(act(w, 0, { c: 'power' })).toBe(false); } });
  it('fuses two guests, once, and hands them back', () => {
    const w = fresh(); put(w, 'quickstep', 1); put(w, 'tonnage', 2); dusk(w); step(w); expect(act(w, 0, { c: 'fuse' })).toBe(true); expect(w.sides[0].bodies.filter((b) => !b.foe).map((b) => b.k)).toEqual(['freight']);
    for (let i = 0; i < 20 * 11 && w.phase === 'night'; i++) step(w); expect(w.sides[0].bodies.filter((b) => b.card).map((b) => b.k).sort()).toEqual(['quickstep', 'tonnage']); expect(can(w, 0, { c: 'fuse' })).toBe(false);
  });
});

describe('charms, lands and bosses', () => {
  it('has every charm change something', () => {
    for (const c of CHARMS) {
      const code = Object.entries(CODE).filter(([f]) => !/(charms|bot)\.ts$/.test(f)).map(([, text]) => text).join('\n'); expect(code.includes(`'${c.k}'`), c.k).toBe(true); expect(c.text.length).toBeGreaterThan(10);
    }
  });
  it('has lands whose monsters exist', () => { for (const l of LANDS) for (const k of [...l.mobs, ...l.bosses]) expect(FOES[k], k).toBeTruthy(); expect(new Set(LANDS.flatMap((l) => l.bosses)).size).toBe(BOSSES.length); });
  it('has bosses that do their own thing', () => { for (const k of BOSSES) { const w = fresh({ seed: 2 }); put(w, 'knight', 1, 3); put(w, 'archer', 2, 3); put(w, 'brute', 3, 3); const seen = new Set<string>(); night(w, [k], (q) => { for (const e of q.events) seen.add(e.k); }); expect(seen.has('boss'), k).toBe(true); expect(seen.has('howl') || seen.has('raise') || seen.has('stun'), k).toBe(true); } });
  it('makes monsters tougher as nights and difficulty go up', () => { const a = fresh({ hard: 0 }), b = fresh({ hard: 3 }); b.night = 9; expect(monster(b, 'wolf', 0, 0).max).toBeGreaterThan(monster(a, 'wolf', 0, 0).max * 1.8); });
});

describe('whole runs', () => {
  for (const q of WARDENS) it(`can be played to the end as ${q.name}`, () => { let far = 0; for (let seed = 1; seed <= 4; seed++) { const r = playRun({ seed: seed * 7919, warden: q.k, hard: 0, pool: 18 }); expect(r.w.phase).toBe('over'); expect(r.longest).toBeLessThan(200); far = Math.max(far, r.w.night); } expect(far).toBe(15); });
});

describe('run codes', () => {
  it('bring back the same run', () => { for (const q of WARDENS) for (let i = 0; i < 40; i++) { const c = { seed: (i * 26843543 + 5) % SEEDS, warden: q.k, hard: i % 4, pool: i % (LOCKED.length + 1) }; expect(readCode(writeCode(c))).toEqual(c); expect(readCode(` ${writeCode(c).toLowerCase().replace('-', '')} `)).toEqual(c); } });
  it('notice typing mistakes', () => { const code = writeCode({ seed: 123456, warden: 'captain', hard: 1, pool: 3 }); let caught = 0; for (let i = 0; i < code.length; i++) if (code[i] !== '-') caught += Number(readCode(code.slice(0, i) + (code[i] === '7' ? '8' : '7') + code.slice(i + 1)) === null); expect(caught).toBeGreaterThanOrEqual(9); expect(readCode('hello')).toBeNull(); });
});

describe('mornings', () => {
  it('never offer a charm twice', () => { for (let seed = 1; seed <= 12; seed++) { const { w } = playRun({ seed: seed * 101, hard: 0, pool: 18 }); const c = w.sides[0].charms; expect(new Set(c).size).toBe(c.length); } });
});

describe('holding monsters', () => {
  /** One guard in the way of a crowd of slow monsters: how many ever stop for the guard at once. */
  it('stops no more than somebody can keep busy', () => {
    const w = fresh({ hard: 0 }), s = w.sides[0]; s.threat = { ...s.threat, groups: [{ k: 'bandit', n: 9, gate: 0, t: 0, gap: 0.05, elite: false }] };
    w.seats[0].hand = [{ id: 900, k: 'guard', r: 1 }]; act(w, 0, { c: 'play', card: 900, hex: HEXES.findIndex((h) => h.q === 2 && h.r === 0) }); act(w, 0, { c: 'ready' });
    let most = 0; for (let i = 0; i < 900 && w.phase === 'night'; i++) { step(w); const g = s.bodies.find((b) => b.card === 900); if (g) most = Math.max(most, s.bodies.filter((b) => b.foe && b.aim === g.id).length); } expect(most).toBe(3); expect(s.leaks).toBeGreaterThan(0);
  });
});

describe('being shot at', () => {
  /** Folk round the hearth, and one archer who stands where none of them would reach it from their post. */
  const scene = (folk: string[], foe = 'bowman') => {
    const w = fresh({ hard: 0 }), s = w.sides[0]; s.ground = s.ground.map(() => 0); folk.forEach((k, i) => put(w, k, i + 1)); act(w, 0, { c: 'ready' });
    s.coming = []; const b = s.bodies.find((q) => q.home === 1)!, f = monster(w, foe, b.x * 5, b.z * 5); s.bodies.push(f); return { w, s, f };
  };
  const out = (w: World) => w.sides[0].bodies.filter((b) => !b.foe && Math.hypot(b.x - HEXES[b.home].x, b.z - HEXES[b.home].z) > 0.8).map((b) => b.k);
  it('makes a fighter go after whoever did it, and come home again', () => {
    const { w, s, f } = scene(['guard']); let far = false; for (let i = 0; i < 1500 && w.phase === 'night'; i++) { step(w); far ||= out(w).includes('guard'); }
    expect(far).toBe(true); expect(f.hp).toBeLessThanOrEqual(0); expect(s.leaks).toBe(0); expect(w.phase).toBe('dawn');
  });
  it('makes a fighter finish one archer before the next, with some on both sides', () => {
    for (const k of ['guard', 'redcloak', 'knight', 'woodcutter']) {
      const { w, s } = scene([k]), me = s.bodies.find((b) => !b.foe)!; me.hp = me.max = 5000;
      // Just out of reach of the post, two on either side, and shooting in turn.
      const foes = [0, 1, 2, 3].map((i) => { const b = monster(w, 'bowman', me.x + 1 + (i > 1 ? 1 : 0), me.z + (i % 2 ? -6.3 : 6.3)); b.cd = i * 0.45; return b; }); s.bodies = [me, ...foes];
      let aim = 0, turns = 0;
      for (let i = 0; i < 20 * 30 && !s.kills && w.phase === 'night'; i++) { step(w); if (me.aim && me.aim !== aim) { if (foes.some((b) => b.id === aim && b.hp > 0)) turns++; aim = me.aim; } }
      expect(turns, k).toBeLessThan(2); expect(s.kills, k).toBe(1);
    }
  });
  it('brings the neighbours, on foot or with a bow', () => {
    const { w, s } = scene(['guard', 'woodcutter'], 'spitter'), bow = { card: { id: 950, k: 'archer', r: 1 }, seat: 0, hex: 4, rot: 0, hexes: [4] }; s.placed.push(bow); stand(w, s, bow); const helped = new Set<string>(); for (let i = 0; i < 1500 && w.phase === 'night'; i++) { step(w); for (const k of out(w)) helped.add(k); } expect(helped.size).toBe(3);
  });
  it('does not empty the village: whoever has a monster at hand stays with it', () => {
    const { w, s } = scene(['guard', 'woodcutter']), b = s.bodies.find((q) => q.k === 'woodcutter')!, near = monster(w, 'hollow', b.x + 1.5, b.z); near.hp = near.max = 5000; s.bodies.push(near);
    for (let i = 0; i < 160 && w.phase === 'night'; i++) step(w); expect(b.aim).toBe(near.id);
  });
});
