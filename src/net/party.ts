/**
 * Everything around a shared run: opening a room, walking into one, and finding each other again.
 * Whoever is hosting can change. If the host disappears, the guest looks for them under the same code, and if nobody is
 * there, opens the room again under that code. So whoever comes back, and in whichever order, the code still works.
 */
import { SEEDS } from '../sim/code';
import type { World } from '../sim/types';
import { createWorld } from '../sim/world';
import { cleanPlayer, clone, type Far, farOf, further, Guest, Host, type Link, type Msg, type Player, read } from './coop';
import { Room, type Trouble, Visit, type Wire } from './peer';

export type Stage = /** Nothing yet. */ 'none' | /** Getting a code. */ 'opening' | /** Waiting for somebody to use it. */ 'open' | 'joining' | /** Both are here, and nothing has begun. */ 'met' | 'playing';
export interface PartyEvents {
  /** Something on the lobby screen is different. */ change(): void;
  /** A run begins, or carries on from the world as it is now. */ start(link: Link, again: boolean): void;
  say(text: string): void;
  /** Whether this version of the game knows everything in a world somebody sent. */ knows(w: World): boolean;
}
const WHY: Record<Trouble, string> = {
  nobody: 'Nobody is waiting under that code. Check the letters, or ask for a new one.', taken: 'That code is in use.', full: 'That hearth already has two people at it.', lost: 'You lost touch with each other. Try the code again.',
  blocked: 'Could not reach the service that introduces players. Check your connection, or try another network.', old: 'You two have different versions of the game. Refresh the page on both sides, then try again.',
};

export class Party {
  stage: Stage = 'none'; code = ''; friend: Player | null = null; hard = 1; /** What went wrong last. */ trouble = ''; link: Link | null = null;
  /** The friend has left the last run's results behind and is in the lobby. */
  here = false;
  private room: Room | null = null; private visit: Visit | null = null; private wire: Wire | null = null; private tries = 0; private wait = 0; private left = false; private wanted = false;
  constructor(public me: Player, private on: PartyEvents, private version: string) {}
  /** Whether this side decides when to begin, and how hard it is. */
  get leads() { return !!this.room; }

  private to(stage: Stage, trouble = '') { this.stage = stage; this.trouble = trouble; this.on.change(); }
  private say(m: Msg) { this.wire?.send(JSON.stringify(m)); }

  // Hosting.
  /** Open a room, under a code the friend already has if there is one. */
  open(fixed = '') {
    if (!this.link) this.to('opening');
    this.room = new Room({
      open: (code) => { this.code = code; this.tries = 0; if (!this.link) this.to('open'); else this.on.change(); },
      join: (wire) => { this.wire = wire; }, text: (t) => this.fromGuest(t),
      leave: () => this.apart(),
      trouble: (why) => {
        this.shut(); if (!this.link) { this.to('none', WHY[why]); return; }
        // Somebody has the code, so that is where the friend is.
        if (this.tries++ < 8) this.later(() => (why === 'taken' ? this.seek() : this.open(fixed)), 1500 * this.tries); else this.on.say('Your friend cannot get back in for now. Save and leave, then carry on, to try again.');
      },
    });
    void this.room.open(fixed);
  }
  private fromGuest(text: string) {
    const m = read(text); if (!m) return;
    if (m.k === 'hi') {
      if (m.v !== this.version) { this.say({ k: 'no', why: 'old' }); if (this.link) this.on.say(WHY.old); else { this.trouble = WHY.old; this.on.change(); } return; }
      this.friend = cleanPlayer(m.p); this.here = !m.far;
      if (!this.link) { this.tell(); this.to('met'); } else if (this.link.world.phase === 'over') this.tell(); else if (further(m.far, this.link.world)) { this.wanted = true; this.say({ k: 'want' }); } else this.welcome();
    } else if (m.k === 'mine' && this.wanted && this.link) { this.wanted = false; if (this.on.knows(m.world) && further(farOf(m.world), this.link.world)) this.link.world = m.world; this.welcome(); }
    else if (m.k === 'me') { this.friend = cleanPlayer(m.p); this.here = true; if (this.link) this.on.change(); else this.to('met'); }
    else if (m.k === 'bye') { this.left = true; this.wire?.close(); }
    else if (this.link instanceof Host) this.link.hear(text);
  }
  /** The friend takes their seat in a run that is already going. */
  private welcome() { if (!(this.link instanceof Host)) return; this.link.greet(this.wire!); this.on.start(this.link, true); this.on.say(`${this.friend!.name} is here.`); }
  /** Let the guest know who is here and how hard it will be. */
  private tell() { this.say({ k: 'room', p: this.me, hard: this.hard }); }
  setHard(n: number) { this.hard = n; if (this.leads) this.tell(); this.on.change(); }
  /** Another warden, or another name. */
  setMe(p: Player) { this.me = p; if (this.leads) this.tell(); else this.say({ k: 'me', p }); this.on.change(); }
  begin(seed = Math.floor(Math.random() * SEEDS)) {
    if (!this.leads || !this.wire || !this.friend || !this.here || this.stage !== 'met') return;
    const world = createWorld({ seed, warden: this.me.warden, name: this.me.name, hard: this.hard, pool: Math.max(this.me.pool, this.friend.pool), friend: this.friend }), link = new Host(world, 0);
    this.link = link; this.stage = 'playing'; this.here = false; link.greet(this.wire); this.on.start(link, false);
  }

  // Joining.
  join(code: string) { this.code = code; this.to('joining'); this.seek(); }
  private seek() {
    this.visit = new Visit({
      open: (wire) => { this.wire = wire; const far: Far | undefined = this.link ? farOf(this.link.world) : undefined; this.say({ k: 'hi', v: this.version, p: this.me, ...(far && { far }) }); }, text: (t) => this.fromHost(t),
      closed: (why) => {
        this.wire = null; this.visit = null; if (!this.link) { this.to('none', this.trouble || WHY[why]); return; }
        // In the middle of a run: if nobody is there, we are the one who keeps the room open from now on.
        if (this.link instanceof Guest) this.apart(); else if (why === 'nobody') this.open(this.code); else if (this.tries++ < 6) this.later(() => this.seek(), 1500 * this.tries); else this.open(this.code);
      },
    });
    void this.visit.join(this.code);
  }
  private fromHost(text: string) {
    const m = read(text); if (!m) return;
    if (m.k === 'no') {
      const why = m.why === 'full' ? 'full' : 'old'; this.visit?.close(); this.visit = null; this.wire = null;
      if (!this.link) this.to('none', WHY[why]); else if (why === 'full' && this.tries++ < 8) this.later(() => this.seek(), 2500); else this.on.say(WHY[why]);
    }
    else if (m.k === 'want' && this.link) this.say({ k: 'mine', world: { ...this.link.world, events: [] } });
    else if (m.k === 'room') { this.tries = 0; this.friend = cleanPlayer(m.p); this.hard = Number.isInteger(m.hard) ? Math.min(3, Math.max(0, m.hard)) : 1; if (this.stage === 'joining') this.to('met'); else this.on.change(); }
    else if (m.k === 'go') {
      if (!this.on.knows(m.world) || (m.seat !== 0 && m.seat !== 1)) { this.shut(); this.link = null; this.to('none', WHY.old); return; }
      const again = this.link !== null && this.link.world.seed === m.world.seed; this.tries = 0; this.link = new Guest(this.wire!, m.world, m.seat, m.speed, m.hold); this.stage = 'playing'; this.friend ??= cleanPlayer({ name: m.world.seats[1 - m.seat].name }); this.on.start(this.link, again);
    } else if (m.k === 'bye') { this.left = true; this.visit?.close(); this.visit = null; this.wire = null; this.apart(); }
    else if (this.link instanceof Guest) this.link.hear(text);
  }

  // Parting and finding each other again.
  /** The other one is gone, on purpose or not. */
  private apart() {
    const met = this.friend, name = met?.name ?? 'Your friend', gone = this.left; this.left = false; this.wire = null; this.here = false;
    if (!this.link) { if (this.leads) { this.friend = null; this.to('open', met ? `${name} left.` : this.trouble); } else { this.shut(); this.to('none', gone ? `${name} closed the room.` : WHY.lost); } return; }
    if (this.link.world.phase === 'over') { this.link.gone = true; if (this.link instanceof Host) this.link.part(); this.on.change(); return; }
    if (this.link instanceof Host) { this.link.part(); this.on.say(`${name} ${gone ? 'left' : 'lost the connection'}. A bot plays their hand until they are back.`); return; }
    // We were the guest. Hold on to the run ourselves, and see where the host went.
    const was = this.link, link = new Host(clone(was.world), was.me); link.part(); link.hold = link.world.phase === 'night'; this.link = link; this.visit = null; this.on.start(link, true);
    this.on.say(`${name} ${gone ? 'left' : 'lost the connection'}. A bot plays their hand until they are back.`); this.tries = 0; if (gone) this.open(this.code); else this.later(() => this.seek(), 800);
  }
  /** Pick up a saved run. The friend may be waiting in it already, or come later. */
  resume(world: World, me: number, code: string) {
    this.code = code; this.friend = cleanPlayer({ name: world.seats[1 - me].name }); const link = new Host(world, me); link.part(); link.hold = world.phase === 'night'; this.link = link; this.stage = 'playing'; this.on.start(link, true); this.seek();
  }
  /** After a run, back to the lobby together. */
  again() { this.link = null; if (this.wire) { if (this.leads) this.tell(); else this.say({ k: 'me', p: this.me }); this.to('met'); } else if (this.leads) { this.friend = null; this.to('open'); } else { this.shut(); this.to('none', this.friend ? `${this.friend.name} left.` : ''); } }

  private later(f: () => void, ms: number) { clearTimeout(this.wait); this.wait = window.setTimeout(f, ms); }
  private shut() { clearTimeout(this.wait); this.room?.close(); this.visit?.close(); this.room = null; this.visit = null; this.wire = null; }
  /** A last word before the page closes. */
  bye() { this.say({ k: 'bye' }); }
  leave() { this.say({ k: 'bye' }); this.here = false; this.shut(); this.link = null; this.friend = null; this.stage = 'none'; this.trouble = ''; }
}
