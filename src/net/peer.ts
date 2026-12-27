import type { DataConnection, Peer } from 'peerjs';

/**
 * The wire between two browsers. PeerJS's free public service introduces them, then they talk directly.
 * Each player can see the other's internet address, as with any direct connection.
 */
export type Trouble = /** Nobody has that code. */ 'nobody' | /** Somebody else is using it. */ 'taken' | 'blocked' | 'lost' | 'old' | 'full';

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', ROOM = 'en-', QUIET = 15000;
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(5))].map((n) => LETTERS[n % LETTERS.length]).join('');
const load = async () => (await import('peerjs')).Peer;

/** A connection that says when it has gone quiet. */
function tend(c: DataConnection, text: (t: string) => void, gone: () => void, open: () => void) {
  let heard = 0, beat = 0, over = false;
  const end = () => { if (over) return; over = true; clearInterval(beat); c.close(); gone(); };
  c.on('open', () => {
    heard = performance.now(); open();
    beat = window.setInterval(() => { if (c.open) c.send('.'); if (performance.now() - heard > QUIET) end(); }, 2000);
  });
  c.on('data', (d) => { heard = performance.now(); if (typeof d === 'string' && d !== '.' && !over) text(d); });
  c.on('close', end); c.on('error', end);
  return { send: (t: string) => { if (c.open) c.send(t); }, close: end, /** How long since anything came through. */ quiet: () => performance.now() - heard };
}
export type Wire = ReturnType<typeof tend>;

abstract class Line {
  protected peer: Peer | null = null; protected done = false;
  constructor() { document.addEventListener('visibilitychange', this.wake); }
  /** Phones cut the introduction service off while the browser is in the background, such as while sharing a code. */
  protected wake = () => { if (!document.hidden && this.peer?.disconnected && !this.peer.destroyed && !this.done) this.peer.reconnect(); };
  close() {
    this.done = true; document.removeEventListener('visibilitychange', this.wake);
    // A moment, so that the last thing said still gets there.
    const p = this.peer; setTimeout(() => p?.destroy(), 200);
  }
}

export interface RoomEvents { open(code: string): void; join(wire: Wire): void; text(text: string): void; leave(): void; trouble(why: Trouble): void }

/** The host's side: a room one friend can walk into, again and again if need be. */
export class Room extends Line {
  private wire: Wire | null = null; private tries = 0;
  constructor(private on: RoomEvents) { super(); }
  /** `fixed` is a code that has to stay the same, because the friend already has it. */
  async open(fixed = '') {
    let P: typeof Peer;
    try { P = await load(); } catch { this.on.trouble('blocked'); return; }
    if (this.done) return;
    const code = fixed || newCode(), peer = (this.peer = new P(ROOM + code));
    peer.on('open', () => { if (!this.done) this.on.open(code); });
    peer.on('connection', (c) => {
      const wire: Wire = tend(c, (t) => { if (this.wire === wire) this.on.text(t); }, () => { if (this.wire === wire) { this.wire = null; if (!this.done) this.on.leave(); } }, () => {
        // A friend whose line broke may be back before we have noticed that they were gone.
        const was = this.wire; if (this.done) wire.close(); else if (was && was.quiet() < 4500) { wire.send('{"k":"no","why":"full"}'); setTimeout(wire.close, 500); } else { this.wire = wire; was?.close(); this.on.join(wire); }
      });
    });
    peer.on('error', (e) => {
      if (this.done) return;
      if (e.type === 'unavailable-id') { peer.destroy(); if (!fixed && this.tries++ < 3) void this.open(); else this.on.trouble('taken'); } else if (!this.wire && !peer.open) this.on.trouble('blocked');
    });
    peer.on('disconnected', () => setTimeout(this.wake, 1500));
  }
  override close() { super.close(); const w = this.wire; setTimeout(() => w?.close(), 150); }
}

export interface VisitEvents { open(wire: Wire): void; text(text: string): void; closed(why: Trouble): void }

/** A guest's side: one wire to the host. */
export class Visit extends Line {
  private wire: Wire | null = null; private patience = 0; private opened = false;
  constructor(private on: VisitEvents) { super(); }
  async join(code: string) {
    let P: typeof Peer;
    try { P = await load(); } catch { this.on.closed('blocked'); return; }
    if (this.done) return;
    const peer = (this.peer = new P());
    const fail = (why: Trouble) => { if (this.done) return; this.close(); this.on.closed(why); };
    peer.on('open', () => {
      if (this.wire || this.done) return;
      this.wire = tend(peer.connect(ROOM + code, { reliable: true }), (t) => { if (!this.done) this.on.text(t); }, () => fail('lost'), () => { if (this.done) return; this.opened = true; clearTimeout(this.patience); this.on.open(this.wire!); });
    });
    peer.on('error', (e) => { if (!this.opened) fail(e.type === 'peer-unavailable' ? 'nobody' : 'blocked'); });
    this.patience = window.setTimeout(() => { if (!this.opened) fail('blocked'); }, 20000);
  }
  override close() { super.close(); clearTimeout(this.patience); const w = this.wire; setTimeout(() => w?.close(), 150); }
}
