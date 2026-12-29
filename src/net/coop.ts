/**
 * Two players around one hearth. Both browsers run the same simulation, which comes out the same from the same commands.
 * The host puts everything that happens in order: so many steps of the night, then these commands, then so many steps more.
 * It sends that list along, and the guest does exactly the same. What a guest wants to do is only a request, which the host
 * checks like any other command and puts on the list. There is nothing to guess and nothing to undo.
 * Every so often the host adds a fingerprint of its world. If the guest's ever differs, the host sends the whole world again.
 */
import { botMove } from '../sim/bot';
import { act, why } from '../sim/orders';
import { type Command, TICK, type World } from '../sim/types';
import { WARDENS } from '../sim/wardens';
import { fingerprint, step } from '../sim/world';

export interface Pipe { send(text: string): void }
/** What each player brings to the table. */
export interface Player { name: string; warden: string; /** How many of the locked cards they have opened. */ pool: number }
export type Msg =
  | { k: 'hi'; v: string; p: Player; /** How far they got with a run already begun. */ far?: Far }
  | { k: 'want' }
  | { k: 'mine'; world: World }
  | { k: 'me'; p: Player }
  | { k: 'no'; why: string }
  | { k: 'room'; p: Player; hard: number }
  | { k: 'go'; world: World; seat: number; speed: number; hold: boolean }
  | { k: 'do'; o: Command }
  | { k: 'nope'; why: string }
  | { k: 'on'; n: number; o?: [number, Command][]; h?: number }
  | { k: 'lost' }
  | { k: 'sync'; world: World }
  | { k: 'speed'; n: number }
  | { k: 'hold'; on: boolean }
  | { k: 'pace'; speed: number; hold: boolean }
  | { k: 'away'; on: boolean }
  | { k: 'bye' };

export interface Far { seed: number; night: number; tick: number }
export const farOf = (w: World): Far => ({ seed: w.seed, night: w.night, tick: w.tick });
/** Whether somebody got further than this with the same run. */
export const further = (f: Partial<Far> | undefined, w: World) => !!f && f.seed === w.seed && Number.isInteger(f.night) && Number.isInteger(f.tick) && (f.night! > w.night || (f.night === w.night && f.tick! > w.tick));

/** Steps sent at a time, and how often a fingerprint goes with them. */
const BATCH = 2, CHECK = 60;
const whole = (v: unknown, lo: number, hi: number, or: number) => (Number.isInteger(v) ? Math.min(hi, Math.max(lo, v as number)) : or);
/** A name fit to show: letters, digits and a few signs, and not too long. */
export const cleanName = (s: unknown) => (typeof s === 'string' ? s.replace(/[^\p{L}\p{N} .'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) : '');
export const cleanPlayer = (p: Partial<Player> | undefined): Player => ({ name: cleanName(p?.name) || 'Your friend', warden: WARDENS.some((w) => w.k === p?.warden) ? p!.warden! : 'captain', pool: whole(p?.pool, 0, 31, 0) });
/** Nothing the game sends contains markup or odd characters, so anything that does is not from the game. */
export const read = (text: string): Msg | null => { if (text.length > 600000 || /[<>\\]/.test(text)) return null; try { const m = JSON.parse(text); return m && typeof m === 'object' && typeof m.k === 'string' ? m : null; } catch { return null; } };
/** A command with nothing in it but what a command has. Whether it can be done is for `why` to say. */
export function cleanCommand(o: unknown): Command {
  const q = (o && typeof o === 'object' ? o : {}) as Record<string, unknown>, out: Record<string, unknown> = { c: String(q.c) };
  for (const k of ['card', 'hex', 'rot', 'n', 'onto']) if (Number.isInteger(q[k])) out[k] = q[k]; if (q.c === 'ready') out.on = q.on !== false;
  return out as Command;
}
/** Whether a command takes this card out of the hand or off the bench. */
const lifts = (o: Command, card: number) => (o.c === 'play' || o.c === 'bench' || o.c === 'cash' || o.c === 'take') && o.card === card;
/** A copy that shares nothing. */
export const clone = <V>(v: V): V => JSON.parse(JSON.stringify(v));

/** What the screen needs to know, whichever side of the wire it is on. */
export interface Link {
  /** This browser's seat, and the friend's. */
  readonly me: number; readonly friend: number;
  world: World;
  /** How fast the night goes for both, and whether it is standing still. */
  speed: number; hold: boolean;
  /** The friend has their page in the background, or is gone and has a bot looking after their hand. */
  away: boolean; gone: boolean; /** Nothing has come through for a while, though it should have. */ readonly late: boolean;
  /** Do something, or ask the host to. */
  ask(o: Command): void;
  /** Whether a card has been played, but the host has not said so yet. */
  pending(card: number): boolean;
  onNope: (why: string) => void;
  wish(speed: number): void; pause(on: boolean): void; look(on: boolean): void;
  hear(text: string): void;
  /** Let time go by. Calls `each` after everything that changes the world, and says how far it is towards the next step. */
  run(dt: number, each: (quiet: boolean) => void): number;
}

export class Host implements Link {
  readonly friend: number; hold = false; away = false; gone = false; readonly late = false;
  private mine = 1; private theirs = 1; private steps = 0; private sent = 0; private acc = 0; private think = 0; private pipe: Pipe | null = null;
  onNope: (why: string) => void = () => {};
  constructor(public world: World, readonly me = 0) { this.friend = 1 - me; }
  /** The slower of the two. */
  get speed() { return this.gone ? this.mine : Math.min(this.mine, this.theirs); }

  private say(m: Msg) { this.pipe?.send(JSON.stringify(m)); }
  /** Somebody sits down in the friend's seat, at the start or halfway through a night. They begin from the same text, so from exactly the same numbers. */
  greet(pipe: Pipe) {
    this.steps = 0; this.queue = []; this.pipe = pipe; this.gone = false; this.away = false; this.theirs = 3; this.world.events = [];
    this.world = clone(this.world); this.say({ k: 'go', world: this.world, seat: this.friend, speed: this.speed, hold: this.hold });
  }
  /** They are gone. A bot plays their hand until they are back. */
  part() { this.pipe = null; this.steps = 0; this.gone = true; this.away = false; this.think = 2; }

  hear(text: string) {
    const m = read(text); if (!m || !this.pipe) return;
    if (m.k === 'do') { if (this.queue.length < 50) this.queue.push([this.friend, cleanCommand(m.o)]); }
    else if (m.k === 'speed') { this.theirs = whole(m.n, 1, 3, 1); this.pace(); }
    else if (m.k === 'hold') { this.hold = !!m.on; this.pace(); }
    else if (m.k === 'away') this.away = !!m.on;
    else if (m.k === 'lost') { this.flush(); this.world.events = []; this.world = clone(this.world); this.say({ k: 'sync', world: this.world }); }
  }
  /** What either of the two asked for, until the next frame does it. */
  private queue: [number, Command][] = [];
  /** Tell the guest how far the night has come and what was done, in that order. */
  private flush(o?: [number, Command][]) {
    if (!this.steps && !o) return;
    const check = !!o || ++this.sent % Math.round(CHECK / BATCH) === 0; if (o) this.sent++;
    this.say({ k: 'on', n: this.steps, ...(o && { o }), ...(check && { h: fingerprint(this.world) }) }); this.steps = 0;
  }
  private pace() { this.flush(); this.say({ k: 'pace', speed: this.speed, hold: this.hold }); }
  private apply(seat: number, o: Command): boolean { if (!act(this.world, seat, o)) return false; this.flush([[seat, o]]); return true; }

  ask(o: Command) { this.queue.push([this.me, o]); }
  pending(card: number) { return this.queue.some(([seat, o]) => seat === this.me && lifts(o, card)); }
  wish(n: number) { this.mine = n; this.pace(); }
  pause(on: boolean) { this.hold = on; this.pace(); }
  look(on: boolean) { this.say({ k: 'away', on: !on }); }

  run(dt: number, each: (quiet: boolean) => void): number {
    const w = this.world;
    // Every request gets an answer, in the order they came: done, or why not.
    for (const [seat, o] of this.queue.splice(0)) { const no = why(w, seat, o); if (!no && this.apply(seat, o)) each(false); else if (seat === this.friend) this.say({ k: 'nope', why: no }); else this.onNope(no); }
    if (w.phase !== 'night') {
      this.acc = 0;
      // The bot takes its time by day, so there is something to follow.
      if (this.gone && (this.think -= dt) <= 0) { this.think = 0.6; const o = botMove(w, this.friend); if (o && this.apply(this.friend, o)) each(false); }
      return 1;
    }
    // Nobody should come back from another window to a fire that went out.
    if (this.hold || this.away) return Math.min(1, this.acc / TICK);
    this.acc = Math.min(this.acc + dt * this.speed, TICK * 8);
    while (this.acc >= TICK && w.phase === 'night') {
      this.acc -= TICK; step(w); this.steps++; if (this.steps >= BATCH * this.speed || w.phase !== 'night') this.flush();
      each(false);
      if (this.gone) { const o = botMove(w, this.friend); if (o && this.apply(this.friend, o)) each(false); }
    }
    return w.phase === 'night' ? Math.min(1, this.acc / TICK) : 1;
  }
}

/** Choices that open the next one, so a second click must not count twice. */
const ONCE = new Set<Command['c']>(['pick', 'buy', 'drop', 'rank', 'leave', 'threat', 'power', 'fuse', 'ready']);

export class Guest implements Link {
  readonly friend: number; speed: number; hold: boolean; away = false; gone = false;
  /** How often the whole world had to be sent again, for the tests. */
  syncs = 0;
  private list: { n: number; o?: [number, Command][]; h?: number }[] = []; private acc = 0; private dry = 0; private asked: Command[] = []; private fresh = false; private broken = false; private lull = 0;
  onNope: (why: string) => void = () => {};
  constructor(private pipe: Pipe, public world: World, readonly me: number, speed: number, hold: boolean) { this.friend = 1 - me; this.speed = whole(speed, 1, 3, 1); this.hold = !!hold; }

  private say(m: Msg) { this.pipe.send(JSON.stringify(m)); }
  hear(text: string) {
    const m = read(text); if (!m) return;
    if (m.k === 'on') { if (!this.broken) this.list.push({ n: whole(m.n, 0, 1200, 0), o: Array.isArray(m.o) ? m.o : undefined, h: m.h }); }
    else if (m.k === 'pace') { this.speed = whole(m.speed, 1, 3, 1); this.hold = !!m.hold; }
    else if (m.k === 'sync') { this.syncs++; this.world = m.world; this.list = []; this.asked = []; this.fresh = true; this.broken = false; }
    else if (m.k === 'nope') { this.asked.shift(); this.onNope(typeof m.why === 'string' ? m.why : ''); }
    else if (m.k === 'away') this.away = !!m.on;
  }
  get late() { return this.lull > 1.5; }
  /** Whether the host has yet to answer something that should only happen once. */
  get busy() { return this.asked.some((o) => ONCE.has(o.c)); }
  ask(o: Command) {
    if (this.busy && ONCE.has(o.c)) return;
    if ('card' in o && this.asked.some((q) => 'card' in q && q.card === o.card)) return;
    this.asked.push(o); this.say({ k: 'do', o });
  }
  pending(card: number) { return this.asked.some((o) => lifts(o, card)); }
  wish(n: number) { this.say({ k: 'speed', n }); }
  pause(on: boolean) { this.say({ k: 'hold', on }); }
  look(on: boolean) { this.say({ k: 'away', on: !on }); }
  /** How many steps of the night have arrived and not been seen yet. */
  private get behind() { let n = 0; for (const q of this.list) n += q.n; return n; }

  run(dt: number, each: (quiet: boolean) => void): number {
    const w = this.world, late = this.behind, rush = late > 100; this.lull = w.phase === 'night' && !late && !this.hold && !this.away ? this.lull + dt : 0; if (this.fresh) { this.fresh = false; each(true); }
    // Falling behind by a little is made up by going a little faster, and by a lot by skipping ahead.
    this.acc += rush ? Math.min(late, 400) * TICK : dt * this.speed * (late > 14 * this.speed ? 1.3 : 1);
    // When the line runs dry, wait for a few steps at once: one short pause is easier on the eye than many.
    if (this.dry > 0) { this.dry -= dt; if (late >= BATCH * this.speed * 2) this.dry = 0; }
    while (this.list.length) {
      const q = this.list[0];
      if (q.n > 0) { if (this.acc < TICK || this.dry > 0) break; if (w.phase !== 'night') { this.lose(); break; } this.acc -= TICK; q.n--; step(w); each(rush); continue; }
      this.list.shift();
      for (const [seat, o] of q.o ?? []) { if (seat === this.me) this.asked.shift(); if (!act(w, seat, o)) { this.lose(); break; } each(rush); }
      if (q.h !== undefined && q.h !== fingerprint(w)) this.lose();
    }
    if (!this.behind) { if (this.acc >= TICK && w.phase === 'night' && !this.hold && this.dry <= 0) this.dry = 0.25; this.acc = w.phase === 'night' ? Math.min(this.acc, TICK) : 0; }
    return w.phase === 'night' ? Math.min(1, this.acc / TICK) : 1;
  }
  /** The two worlds have come apart. Ask for the host's, and leave ours be until it is here. */
  private lose() { if (!this.broken) this.say({ k: 'lost' }); this.broken = true; this.list = []; }
}
