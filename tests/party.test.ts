import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Link, Player } from '../src/net/coop';
import type { RoomEvents, VisitEvents } from '../src/net/peer';
import { botMove } from '../src/sim/bot';
import type { World } from '../src/sim/types';

/** The introduction service and the lines between browsers, without a network. Everything is said a moment later. */
const rooms = vi.hoisted(() => new Map<string, { hear(line: { a: (t: string) => void; b: (t: string) => void; end(): void }): void; busy: boolean }>());
vi.mock('../src/net/peer', () => {
  const soon = (f: () => void) => setTimeout(f, 5); let made = 0;
  class Room {
    private code = ''; private wire: { send(t: string): void; close(): void } | null = null; private done = false;
    constructor(private on: RoomEvents) {}
    open(fixed = '') {
      const code = fixed || `ROOM${++made}`; soon(() => {
        if (this.done) return; if (rooms.has(code)) return this.on.trouble('taken'); this.code = code; this.on.open(code);
        rooms.set(code, { busy: false, hear: (line) => {
          const wire = { send: (t: string) => { soon(() => line.b(t)); }, close: () => { if (this.wire !== wire) return; this.wire = null; const r = rooms.get(code); if (r) r.busy = false; soon(line.end); if (!this.done) this.on.leave(); } };
          this.wire = wire; rooms.get(code)!.busy = true; line.a = (t) => { if (this.wire === wire) this.on.text(t); }; (line as { hang?: () => void }).hang = wire.close; this.on.join(wire as never);
        } });
      });
    }
    close() { this.done = true; if (this.code) rooms.delete(this.code); const w = this.wire; soon(() => w?.close()); }
  }
  class Visit {
    private done = false; private line: { a: (t: string) => void; b: (t: string) => void; end(): void; hang?: () => void } | null = null;
    constructor(private on: VisitEvents) {}
    join(code: string) {
      soon(() => {
        if (this.done) return; const r = rooms.get(code); if (!r) { this.done = true; return this.on.closed('nobody'); } if (r.busy) { this.done = true; return this.on.closed('full'); }
        const line = (this.line = { a: (_: string) => {}, b: (t: string) => { if (!this.done) this.on.text(t); }, end: () => { if (!this.done) { this.done = true; this.on.closed('lost'); } } }); r.hear(line);
        this.on.open({ send: (t: string) => { soon(() => line.a(t)); }, close: () => {} } as never);
      });
    }
    close() { if (this.done) return; this.done = true; soon(() => this.line?.hang?.()); }
  }
  return { Room, Visit };
});
import { Party } from '../src/net/party';

const ada: Player = { name: 'Ada', warden: 'captain', pool: 2 }, robin: Player = { name: 'Robin', warden: 'witch', pool: 9 };
/** Somebody at a screen. */
function person(p: Player, version = 'one') {
  const q = { link: null as Link | null, starts: 0, said: [] as string[], party: null as unknown as Party, get w(): World { return q.link!.world; } };
  q.party = new Party(p, { change: () => {}, say: (t) => q.said.push(t), knows: (w) => !!w.seats && w.phase !== 'over', start: (l) => { q.link = l; q.starts++; } }, version); return q;
}
type Person = ReturnType<typeof person>;
const pass = (ms = 200) => { vi.advanceTimersByTime(ms); };
/** Both sit at their screens for a while, with bots at the cards. */
function play(people: Person[], until: () => boolean) { for (let i = 0; !until(); i++) { if (i > 60000) throw new Error('stuck'); vi.advanceTimersByTime(20); for (const q of people) { const l = q.link!; l.run(0.1, () => { l.world.events = []; }); if (i % 8 === 0) { const o = botMove(l.world, l.me); if (o) l.ask(o); } } } }
const met = () => { const a = person(ada), b = person(robin); a.party.open(); pass(); b.party.join(a.party.code); pass(); return { a, b }; };
const begun = (seed = 5) => { const { a, b } = met(); a.party.setHard(0); a.party.begin(seed); pass(); for (const q of [a, b]) q.link!.wish(3); return { a, b }; };
const level = (a: Person, b: Person) => { a.link!.pause(true); for (let i = 0; i < 40; i++) { vi.advanceTimersByTime(20); for (const q of [a, b]) q.link!.run(0.1, () => {}); } a.link!.pause(false); expect(JSON.stringify({ ...b.w, events: [] })).toBe(JSON.stringify({ ...a.w, events: [] })); };

beforeEach(() => { rooms.clear(); vi.useFakeTimers(); vi.stubGlobal('window', globalThis); });

describe('finding a friend', () => {
  it('works with a code, and uses the unlocks of whoever has more', () => {
    const { a, b } = met(); expect([a.party.stage, b.party.stage, a.party.friend?.name, b.party.friend?.name, a.party.leads, b.party.leads]).toEqual(['met', 'met', 'Robin', 'Ada', true, false]);
    b.party.setMe({ ...robin, warden: 'outlaw' }); a.party.setHard(2); pass(); expect([a.party.friend?.warden, b.party.hard]).toEqual(['outlaw', 2]);
    a.party.begin(5); pass(); expect([a.w.pool, b.w.pool, a.link!.me, b.link!.me, a.w.hard]).toEqual([9, 9, 0, 1, 2]); expect(b.w.seats.map((s) => `${s.name} ${s.warden}`)).toEqual(['Ada captain', 'Robin outlaw']);
  });
  it('says so when nobody is there, or the game is another version', () => {
    const b = person(robin); b.party.join('WRONG'); pass(); expect(b.party.stage).toBe('none'); expect(b.party.trouble).toContain('Nobody is waiting');
    const a = person(ada), c = person(robin, 'two'); a.party.open(); pass(); c.party.join(a.party.code); pass(); expect(c.party.stage).toBe('none'); expect(c.party.trouble).toContain('different versions'); expect(a.party.stage).toBe('open'); expect(a.party.trouble).toContain('different versions');
  });
  it('lets either change their mind', () => {
    const { a, b } = met(); b.party.leave(); pass(); expect([a.party.stage, a.party.trouble]).toEqual(['open', 'Robin left.']);
    const c = person(robin); c.party.join(a.party.code); pass(); expect(a.party.stage).toBe('met'); a.party.leave(); pass(); expect([c.party.stage, c.party.trouble]).toEqual(['none', 'Ada closed the room.']);
  });
});

describe('losing each other', () => {
  const night = (q: Person, n: number) => () => q.w.night === n && q.w.phase === 'night' && q.w.sides[0].t > 3;
  it('a guest comes back to the run as it is by then', () => {
    const { a, b } = begun(); play([a, b], night(a, 2)); const saved = JSON.parse(JSON.stringify(b.w)) as World, code = b.party.code; b.party.leave(); pass(); expect(a.link!.gone).toBe(true); play([a], night(a, 3));
    const again = person(robin); again.party.resume(saved, 1, code); pass(3000); expect(again.w.night).toBe(3); expect([again.link!.me, again.link!.gone, a.link!.gone]).toEqual([1, false, false]); level(a, again);
  });
  it('a guest goes on alone when the host leaves, and the host comes back as a guest', () => {
    const { a, b } = begun(); play([a, b], night(a, 2)); const saved = JSON.parse(JSON.stringify(a.w)) as World, code = a.party.code; a.party.leave(); pass(3000); expect([b.link!.gone, b.link!.me, b.party.leads, b.party.code]).toEqual([true, 1, true, code]); b.link!.pause(false); play([b], night(b, 3));
    const again = person(ada); again.party.resume(saved, 0, code); pass(3000); expect([again.link!.me, again.w.night, b.link!.gone]).toEqual([0, 3, false]); level(b, again); play([again, b], night(b, 4)); level(b, again);
  });
  it('whoever got further brings the run along', () => {
    const { a, b } = begun(); play([a, b], night(a, 2)); const old = JSON.parse(JSON.stringify(a.w)) as World, code = a.party.code; a.party.leave(); pass(3000); b.link!.pause(false); play([b], night(b, 3)); const far = JSON.parse(JSON.stringify(b.w)) as World; b.party.leave(); pass(3000);
    // The one who is behind opens the room first.
    const a2 = person(ada), b2 = person(robin); a2.party.resume(old, 0, code); pass(3000); b2.party.resume(far, 1, code); pass(3000); expect([a2.w.night, b2.w.night, a2.link!.gone, b2.link!.gone]).toEqual([3, 3, false, false]); level(a2, b2);
  });
  it('after a run, they can go again', () => {
    const { a, b } = begun(); play([a, b], () => a.w.phase === 'day' && a.w.seats[0].played > 0); for (const q of [a, b]) q.w.phase = 'over'; a.party.again(); pass(); expect([a.party.stage, a.party.here]).toEqual(['met', false]); a.party.begin(6); pass(); expect(b.starts, 'not while they read the last results').toBe(1);
    b.party.again(); pass(); expect([a.party.here, b.party.stage]).toEqual([true, 'met']); a.party.begin(6); pass(); expect([b.starts, b.w.seed]).toEqual([2, 6]);
  });
});
