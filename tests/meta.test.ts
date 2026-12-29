import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LOCKED } from '../src/sim/cards';
import { act } from '../src/sim/orders';
import { createWorld, fingerprint, step } from '../src/sim/world';
import { botMove } from '../src/sim/bot';
import { WARDENS } from '../src/sim/wardens';
import { type World } from '../src/sim/types';
import { playRun } from './play';
import atDawn from './saves/v1-dawn.json';
import byDay from './saves/v1-day.json';
import byNight from './saves/v1-night.json';

/** The browser's store, or as much of it as saves need. */
const kept = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
vi.stubGlobal('matchMedia', () => ({ matches: false }));
const load = async () => { vi.resetModules(); return import('../src/meta'); };
beforeEach(() => kept.clear());

const on = (w: World) => { const o = botMove(w); if (o) act(w, 0, o); if (w.phase === 'night') step(w); w.events = []; };

describe('a saved run', () => {
  it('carries on exactly where it was, even in the middle of a night', async () => {
    const m = await load(), { w } = playRun({ seed: 7919, hard: 1, pool: 18 }, (q) => q.night === 4 && q.phase === 'night' && q.sides[0].t > 5);
    m.keepRun(w); const back = (await load()).savedRun()!; w.events = []; expect(back).toEqual(w);
    for (let i = 0; i < 3000; i++) { on(w); on(back); } expect(fingerprint(back)).toBe(fingerprint(w));
  });
  it('carries on in this version, though the one that saved it knew nothing of co-op', async () => {
    const now = createWorld({ seed: 1 }), m = await load();
    for (const [old, phase] of [[byDay, 'day'], [byNight, 'night'], [atDawn, 'dawn']] as const) {
      kept.set('en.run', JSON.stringify(old)); const w = m.savedRun()!; expect(w.phase).toBe(phase); expect(w.night).toBe(old.night);
      for (const k of Object.keys(now.seats[0])) expect(w.seats[0], k).toHaveProperty(k); for (const k of Object.keys(now.sides[0])) expect(w.sides[0], k).toHaveProperty(k);
      for (let i = 0; i < 60000 && w.phase !== 'over'; i++) on(w); expect(w.phase).toBe('over'); JSON.stringify(w, (k, v) => { if (typeof v === 'number') expect(Number.isFinite(v), k).toBe(true); return v; });
    }
  });
  it('is kept apart from one with a friend', async () => {
    const m = await load(), one = createWorld({ seed: 3 }), two = createWorld({ seed: 4, friend: { warden: 'witch', name: 'Robin' } }); m.keepRun(one); m.keepRun(two);
    expect(m.savedRun()!.seed).toBe(3); expect(m.savedRun('coop')!.seats[1].name).toBe('Robin'); m.dropRun('coop'); expect(m.savedRun()!.seed).toBe(3); expect(m.savedRun('coop')).toBeNull();
  });
  it('is put aside if it is over, broken, or knows a card this version does not', async () => {
    const m = await load(), w = createWorld({ seed: 3 }); m.keepRun({ ...w, phase: 'over' }); expect(m.savedRun()).toBeNull();
    kept.set('en.run', '{"v":1,'); expect(m.savedRun()).toBeNull(); kept.set('en.run', '{"v":1}'); expect(m.savedRun()).toBeNull();
    const odd = JSON.parse(JSON.stringify(w)) as World; odd.seats[0].draw[0].k = 'dragon'; m.keepRun(odd); expect(m.savedRun()).toBeNull();
    const sits = JSON.parse(JSON.stringify(w)) as World; sits.seats[0].bench = [{ id: 900, k: 'dragon', r: 1 }]; m.keepRun(sits); expect(m.savedRun()).toBeNull();
    m.keepRun(w); expect(m.savedRun()).not.toBeNull(); m.dropRun(); expect(m.savedRun()).toBeNull();
  });
});

describe('renown', () => {
  it('opens every card and warden in the end, and is remembered', async () => {
    const m = await load(), w = createWorld({ seed: 3 }), opened: string[] = []; expect(m.pool()).toBe(0); expect(WARDENS.filter((q) => m.wardenOpen(q.k)).length).toBe(1);
    w.phase = 'over'; w.won = true; w.night = 15; for (let i = 0; i < 4; i++) opened.push(...m.bank(w));
    expect(new Set(opened).size).toBe(LOCKED.length + WARDENS.length - 1); expect(m.nextUp()).toBeNull(); expect(m.save.wins).toBe(4);
    const again = await load(); expect(again.save.renown).toBe(m.save.renown); expect(again.pool()).toBe(LOCKED.length); expect(again.save.best['captain.1']).toBe(16);
  });
  it('counts nights held and bosses beaten', async () => { const m = await load(), w = createWorld({ seed: 3 }); expect(m.renownOf(w)).toBe(0); w.night = 6; w.sides[0].bosses = 1; expect(m.renownOf(w)).toBe(7); });
  it('survives a save that makes no sense', async () => { kept.set('en.save', 'nonsense'); kept.set('en.settings', '[]'); const m = await load(); expect(m.save.renown).toBe(0); expect(m.settings.music).toBeGreaterThan(0); });
});
