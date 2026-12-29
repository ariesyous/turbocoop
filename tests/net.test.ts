import { describe, expect, it } from 'vitest';
import { cleanCommand, cleanName, cleanPlayer, Guest, Host, type Msg, type Player, read } from '../src/net/coop';
import { botMove } from '../src/sim/bot';
import { why } from '../src/sim/orders';
import { nextRandom } from '../src/sim/rng';
import type { World } from '../src/sim/types';
import { createWorld, fingerprint } from '../src/sim/world';

/** A line that takes its time, and never the same time twice. Nothing gets lost or overtaken, like the real one. */
class SlowLine {
  now = 0; private at = 0; private mail: { t: number; text: string; to: (t: string) => void }[] = []; private dice = { rng: 5 };
  constructor(private slow: number, private uneven: number) {}
  pipe(to: (text: string) => void) { return { send: (text: string) => { this.at = Math.max(this.at, this.now + this.slow + nextRandom(this.dice) * this.uneven); this.mail.push({ t: this.at, text, to }); } }; }
  pass(dt: number) { this.now += dt; while (this.mail.length && this.mail[0].t <= this.now) { const m = this.mail.shift()!; m.to(m.text); } }
  cut() { this.mail = []; }
}
const friend: Player = { name: 'Robin', warden: 'witch', pool: 4 };
/** Two browsers and the line between them, with a bot at each. */
function table(o: { seed?: number; hard?: number; slow?: number; uneven?: number } = {}) {
  const there = new SlowLine(o.slow ?? 0.08, o.uneven ?? 0.12), back = new SlowLine(o.slow ?? 0.08, o.uneven ?? 0.12);
  const host = new Host(createWorld({ seed: o.seed ?? 21, hard: o.hard ?? 0, pool: 18, friend })); let guest: Guest | null = null, frame = 0; const seen = { host: 0, guest: 0 };
  const sit = () => { guest = null; host.greet(there.pipe((t) => { const m = JSON.parse(t) as Msg; if (m.k === 'go') guest = new Guest(back.pipe((q) => host.hear(q)), m.world, m.seat, m.speed, m.hold); else guest?.hear(t); })); };
  /** One drawn frame on each side. The guest's come a little less often. */
  const turn = (dt = 1 / 30) => {
    frame++; there.pass(dt); back.pass(dt);
    host.run(dt, () => { seen.host += host.world.events.length; host.world.events = []; }); if (frame % 12 === 0) { const c = botMove(host.world, 0); if (c && !why(host.world, 0, c)) host.ask(c); }
    const g = guest as Guest | null; if (g && frame % 5) { g.run(dt * 1.25, () => { seen.guest += g.world.events.length; g.world.events = []; }); if (frame % 12 === 3) { const c = botMove(g.world, 1); if (c && !why(g.world, 1, c)) g.ask(c); } }
  };
  sit(); return { host, there, back, turn, sit, seen, get guest() { return guest as Guest | null; } };
}
const settle = (t: ReturnType<typeof table>) => { t.host.pause(true); for (let i = 0; i < 60; i++) t.turn(); t.host.pause(false); };
const play = (t: ReturnType<typeof table>, until: (w: World) => boolean, most = 60 * 60 * 30) => { let n = 0; t.host.wish(3); t.guest?.wish(3); while (!until(t.host.world) && t.host.world.phase !== 'over') { t.turn(); if (++n > most) throw new Error(`Stuck on ${t.host.world.phase} ${t.host.world.night}`); } return n; };

describe('two browsers', () => {
  it('stay the same for a whole run, over a slow and uneven line', () => {
    for (const [slow, uneven] of [[0.02, 0.02], [0.15, 0.35]]) {
      const t = table({ slow, uneven }), sat = [false, false]; play(t, (w) => { w.seats.forEach((p, i) => { sat[i] ||= p.bench.length > 0; }); return false; }); for (let i = 0; i < 200; i++) t.turn();
      expect(t.guest!.world.phase).toBe('over'); expect(t.guest!.syncs).toBe(0); expect(fingerprint(t.guest!.world)).toBe(fingerprint(t.host.world)); expect(t.host.world.seats[1].played).toBeGreaterThan(5); expect(t.guest!.world.seats.map((p) => p.bench)).toEqual(t.host.world.seats.map((p) => p.bench)); expect(sat, 'both used their bench').toEqual([true, true]); expect(t.seen.guest, 'both saw and heard the same').toBe(t.seen.host);
    }
  }, 60000);
  it('carry on when one drops out in the middle of a night, and again when they are back', () => {
    const t = table({ seed: 33 }), fighting = (n: number) => (w: World) => w.night === n && w.phase === 'night' && w.sides[0].t > 4; play(t, fighting(2)); const played = t.host.world.seats[1].played;
    t.there.cut(); t.back.cut(); t.host.part(); expect(t.host.gone).toBe(true); play(t, fighting(4)); expect(t.host.world.seats[1].played, 'the bot plays on').toBeGreaterThan(played);
    t.sit(); play(t, fighting(5)); settle(t); expect(t.host.gone).toBe(false); expect(t.guest!.world.night).toBe(5); expect(t.guest!.syncs).toBe(0); expect(JSON.stringify({ ...t.guest!.world, events: [] })).toBe(JSON.stringify({ ...t.host.world, events: [] }));
  }, 60000);
  it('come back together if they ever come apart', () => {
    const t = table({ seed: 8 }); play(t, (w) => w.phase === 'night' && w.sides[0].t > 3); t.guest!.world.sides[0].hearth -= 7; t.guest!.world.rng++; play(t, (w) => w.night === 2 && w.phase === 'day'); settle(t);
    expect(t.guest!.syncs).toBeGreaterThan(0); expect(t.guest!.syncs).toBeLessThan(4); expect(fingerprint(t.guest!.world)).toBe(fingerprint(t.host.world));
  }, 60000);
  it('let either pause, and go at the slower one’s speed', () => {
    const t = table(); t.host.wish(3); for (let i = 0; i < 30; i++) t.turn(); expect(t.host.speed).toBe(3); t.guest!.wish(1); for (let i = 0; i < 30; i++) t.turn(); expect([t.host.speed, t.guest!.speed]).toEqual([1, 1]);
    play(t, (w) => w.phase === 'night'); t.guest!.pause(true); for (let i = 0; i < 40; i++) t.turn(); const was = t.host.world.tick; for (let i = 0; i < 40; i++) t.turn(); expect([t.host.hold, t.guest!.hold, t.host.world.tick]).toEqual([true, true, was]);
    t.host.pause(false); for (let i = 0; i < 40; i++) t.turn(); expect(t.guest!.hold).toBe(false); expect(t.host.world.tick).toBeGreaterThan(was);
  });
  it('do not take a double click for two choices', () => {
    const t = table({ slow: 0.3 }); play(t, (w) => w.phase === 'dawn'); while (t.guest!.world.phase !== 'dawn') { t.there.pass(0.05); t.guest!.run(0.1, () => {}); } const sent: string[] = [], g = new Guest({ send: (q) => sent.push(q) }, t.guest!.world, 1, 1, false); g.ask({ c: 'pick', n: 0 }); g.ask({ c: 'pick', n: 0 }); expect(sent).toHaveLength(1);
  }, 30000);
});

describe('whatever comes in from outside', () => {
  const junk = ['', '{', 'null', '7', '[]', '{"k":"do"}', '{"k":"do","o":null}', '{"k":"do","o":{"c":"play","card":-1,"hex":9999}}', '{"k":"do","o":{"c":"constructor"}}', '{"k":"do","o":{"c":"pick","n":1e99}}', '{"k":"speed","n":"fast"}', '{"k":"speed","n":900}', '{"k":"on","n":5}', '{"k":"sync","world":{}}', '{"k":"do","o":{"c":"threat","n":0}}', '{"k":"<b>"}'];
  it('cannot upset the host', () => {
    const t = table(); for (const q of junk) t.host.hear(q); const was = fingerprint(t.host.world); for (let i = 0; i < 5; i++) t.host.run(0.03, () => {}); expect(fingerprint(t.host.world)).toBe(was); expect(t.host.world.phase).toBe('day'); expect(t.host.speed).toBeLessThanOrEqual(3);
  });
  it('cannot act for the host, or with the host’s cards', () => {
    const t = table(), c = t.host.world.seats[0].hand[0]; for (let h = 1; h < 20; h++) t.host.hear(JSON.stringify({ k: 'do', o: { c: 'play', card: c.id, hex: h }, seat: 0 })); for (const c of t.host.world.seats[0].hand) for (const k of ['bench', 'cash', 'take']) t.host.hear(JSON.stringify({ k: 'do', o: { c: k, card: c.id }, seat: 0 })); t.host.run(0.03, () => {}); expect(t.host.world.sides[0].placed).toHaveLength(0); expect(t.host.world.seats[0].bench).toHaveLength(0); expect(t.host.world.seats[0].hand).toHaveLength(5);
  });
  it('is tidied up first', () => {
    expect(cleanCommand({ c: 'play', card: 3, hex: 4, rot: '<b>', seat: 0 })).toEqual({ c: 'play', card: 3, hex: 4 }); expect(cleanCommand({ c: 'bench', card: 3, onto: 4 })).toEqual({ c: 'bench', card: 3, onto: 4 }); expect(cleanCommand({ c: 'bench', card: 3, onto: '4' })).toEqual({ c: 'bench', card: 3 }); expect(cleanName('  <img onerror=x>Robin  of the   Woods and Beyond')).toBe('img onerrorxRo'); expect(cleanName(7)).toBe('');
    expect(cleanPlayer({ name: '', warden: 'dragon', pool: 4000 })).toEqual({ name: 'Your friend', warden: 'captain', pool: 31 }); expect(cleanPlayer(undefined).warden).toBe('captain'); expect(read('{"k":"hi","v":"<script>"}')).toBeNull(); expect(read('x'.repeat(700000))).toBeNull();
  });
});
