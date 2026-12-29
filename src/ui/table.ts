/** The player's hands: lifting a card, turning it, putting it down, moving folk about, and looking around. */
import type { View } from '../render/view';
import { noHints } from '../render/view';
import { ringOf } from '../sim/calls';
import { byKind } from '../sim/cards';
import { FOES } from '../sim/foes';
import { routes } from '../sim/ground';
import { cover, GATES, HEXES, hexAt, NEXT } from '../sim/hex';
import { sparePrice } from '../sim/dawn';
import { can, matching, swaps, topCopy, why } from '../sim/orders';
import type { Body, Card, Command, Placed, Work, World } from '../sim/types';
import { nameOf } from './bits';
import { mySeat, mySide, myself } from './seat';

export interface Host { w: World; view: View; act(o: Command): boolean; say(text: string): void; ui(k: 'lift' | 'drop' | 'no' | 'click'): void }
interface Press { kind: 'card' | 'play' | 'folk' | 'pan' | 'turn'; id: number; x: number; y: number; lx: number; ly: number; moved: boolean; again?: boolean }
const isWall = (k: string) => { const q = byKind[k].work; return !!q && !q.trap; };

/** Why a card cannot be used at all right now, or nothing if it can go somewhere. */
export function useless(w: World, card: Card): string {
  const def = byKind[card.k]; if (def.call?.aim === 'none') return why(w, mySeat(), { c: 'play', card: card.id, hex: 0 });
  let best = ''; for (let h = 1; h < HEXES.length; h++) for (let rot = 0; rot < (def.sort === 'work' && def.work!.shape !== 'one' ? 6 : 1); rot++) { const no = why(w, mySeat(), { c: 'play', card: card.id, hex: h, rot }); if (!no) return ''; if (!best || /in the way|not fit|one of your folk/.test(best)) best = no; }
  return best;
}

/** Whether a card can at least go to the bench, or be traded in, though there may be no place for it on the map. */
function stays(w: World, card: Card): boolean {
  const seat = mySeat(), bench = myself(w).bench; if (bench.some((c) => c.id === card.id)) return w.phase === 'day';
  return can(w, seat, { c: 'bench', card: card.id }) || can(w, seat, { c: 'cash', card: card.id }) || bench.some((c) => can(w, seat, { c: 'bench', card: card.id, onto: c.id }));
}

export class Table {
  /** The card in hand. `on` means it stays there until it is put down or put back. */
  held: { card: Card; turn: number; on: boolean } | null = null;
  /** The folk or work that was clicked on. */
  picked = 0;
  private press: Press | null = null; private fingers = new Map<number, { x: number; y: number }>(); private pinch = 0;
  x = 0; y = 0; /** Over the map, not a button. */ over = false; touch = false; /** Where the hand of cards begins, from the top. */ floor = 1e9;
  private cache = { key: '', ok: [] as number[], turnAt: new Map<number, number>() }; private wayCache = { key: '', flow: [] as number[] };

  constructor(private host: Host, canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', (e) => this.down(e)); addEventListener('pointermove', (e) => this.move(e)); addEventListener('pointerup', (e) => this.up(e)); addEventListener('pointercancel', (e) => { this.fingers.delete(e.pointerId); this.press = null; if (this.held && !this.held.on) this.held = null; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (this.turns() && !e.ctrlKey) this.turn(e.deltaY > 0 ? 1 : -1); else host.view.cam.zoom(e.deltaY * 0.0011); }, { passive: false });
  }
  private get side() { return mySide(this.host.w); }
  /** Whether what is held can be turned. */
  turns() { return !!this.held && byKind[this.held.card.k].sort === 'work' && byKind[this.held.card.k].work!.shape !== 'one'; }
  turn(by = 1) { if (this.held) { this.held.turn = (this.held.turn + by + 6) % 6; this.cache.key = ''; } }
  drop() { this.held = null; this.picked = 0; this.press = null; }

  /** Whether something is being dragged about. */
  get dragging() { return !!this.press?.moved && (this.press.kind === 'card' || this.press.kind === 'folk'); }
  private benched(id: number) { return myself(this.host.w).bench.some((c) => c.id === id); }
  /** What part of the bench the pointer is on: whoever sits there, 0 for a free place, or -1 if it is somewhere else. A finger keeps pointing at what it pressed first, so this looks for itself. */
  get seat(): number { if (this.host.w.phase !== 'day') return -1; const at = document.elementFromPoint(this.x, this.y); return at?.closest('.bench') ? Number(at.closest<HTMLElement>('.seat')?.dataset.card ?? 0) : -1; }
  /** What putting a card down on the bench does: trade in a spare, combine two of the same, or simply wait there. */
  private sit(card: Card, seat: number): Command {
    const on = myself(this.host.w).bench.find((c) => c.id === seat && c.id !== card.id && c.k === card.k), out = this.side.placed.some((p) => p.card.id === card.id);
    return on && on.r < 3 ? { c: 'bench', card: card.id, onto: on.id } : on && card.r < 3 && !out ? { c: 'cash', card: card.id } : { c: 'bench', card: card.id };
  }
  /** The bench was pressed while a card, or somebody on the map, was picked. Says whether that settled it. */
  tap(seat: number): boolean {
    const c = this.held?.on ? this.held.card : this.side.placed.find((p) => p.card.id === this.picked)?.card; if (!c || c.id === seat) return false;
    // Whoever already sits there and has nothing to do with it is simply picked up instead.
    const o = this.sit(c, seat); if (seat && o.c === 'bench' && o.onto === undefined) return false; if (this.host.act(o)) { this.held = null; this.picked = 0; } return true;
  }
  /** By keyboard: what is held, or else whoever was clicked on or pointed at, goes to the bench. If it is full, perhaps there is a match. */
  bench() {
    const c = this.held?.card ?? this.mine()?.card; if (!c) return; const b = myself(this.host.w).bench, twin = b.find((q) => q.k === c.k && q.id !== c.id && q.r < 3), o: Command = twin && !can(this.host.w, mySeat(), { c: 'bench', card: c.id }) ? { c: 'bench', card: c.id, onto: twin.id } : { c: 'bench', card: c.id };
    if (this.host.act(o)) { this.held = null; this.picked = 0; }
  }

  /** A card in the hand or on the bench was pressed. */
  lift(card: Card, e: PointerEvent) {
    this.touch = e.pointerType !== 'mouse'; this.x = e.clientX; this.y = e.clientY; const again = this.held?.card.id === card.id;
    const no = stays(this.host.w, card) ? '' : useless(this.host.w, card); if (no) { this.held = null; this.host.say(no); this.host.ui('no'); return; }
    if (!again) this.host.ui('lift'); this.held = { card, turn: again ? this.held!.turn : 0, on: false }; this.picked = 0;
    this.press = { kind: 'card', id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, again };
  }
  /** By keyboard. */
  choose(card: Card) { if (this.held?.card.id === card.id) { this.held = null; return; } const no = stays(this.host.w, card) ? '' : useless(this.host.w, card); if (no) { this.host.say(no); this.host.ui('no'); return; } this.host.ui('lift'); this.held = { card, turn: 0, on: true }; this.picked = 0; }

  private down(e: PointerEvent) {
    this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.touch = e.pointerType !== 'mouse'; this.x = e.clientX; this.y = e.clientY; this.over = true;
    if (this.fingers.size === 2) { const [a, b] = [...this.fingers.values()]; this.pinch = Math.hypot(a.x - b.x, a.y - b.y); this.press = null; return; }
    const press = (kind: Press['kind'], id = e.pointerId) => { this.press = { kind, id, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false }; };
    if (e.button === 2 || e.button === 1) { if (this.held) this.held = null; else press('turn'); this.picked = 0; return; }
    if (this.held) return press('play');
    const p = this.host.w.phase === 'day' ? this.placed() : undefined;
    if (p && p.seat === mySeat()) { press('folk'); this.lifting = p.card.id; } else press('pan');
  }
  /** What letting go here would do to whoever stands there. */
  note = '';
  /** Which placed card is being dragged across the map. */
  private lifting = 0;
  /** Something of ours that is being dragged, and whether it is over the discard pile, which here means anywhere below the map. */
  get dragged(): Placed | undefined { return this.press?.kind === 'folk' && this.press.moved ? this.side.placed.find((p) => p.card.id === this.lifting) : undefined; }
  get binned() { return (!!this.dragged || this.sending) && this.y >= this.floor && this.seat < 0; }
  /** Whether somebody is being dragged off the bench. Down among the cards means the discard pile for them as well. */
  get sending() { return this.press?.kind === 'card' && this.press.moved && !!this.held && this.benched(this.held.card.id); }
  /** The one of ours that was clicked on, or that the pointer is on. */
  mine(): Placed | undefined { const p = this.side.placed.find((q) => q.card.id === this.picked) ?? this.placed(); return p?.seat === mySeat() ? p : undefined; }
  get moving(): Placed | undefined { const p = this.dragged; return p && byKind[p.card.k].sort === 'folk' ? p : undefined; }

  private move(e: PointerEvent) {
    const f = this.fingers.get(e.pointerId); this.x = e.clientX; this.y = e.clientY; this.over = (e.target as Element)?.id === 'game'; const cam = this.host.view.cam;
    if (f) { f.x = e.clientX; f.y = e.clientY; if (this.fingers.size === 2) { const [a, b] = [...this.fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (this.pinch > 0) cam.zoom(Math.log(this.pinch / d)); this.pinch = d; return; } }
    const p = this.press; if (!p || p.id !== e.pointerId) return;
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) > (this.touch ? 12 : 6)) p.moved = true;
    if (p.moved && p.kind === 'pan') { const a = this.host.view.ground(p.lx, p.ly), b = this.host.view.ground(e.clientX, e.clientY); if (a && b) cam.drag(a.x - b.x, a.z - b.z); }
    if (p.kind === 'turn' && p.moved) cam.turn((e.clientX - p.lx) * 0.005);
    p.lx = e.clientX; p.ly = e.clientY;
  }
  private up(e: PointerEvent) {
    this.fingers.delete(e.pointerId); const p = this.press; if (!p || p.id !== e.pointerId) return; this.press = null; this.x = e.clientX; this.y = e.clientY;
    const seat = p.moved ? this.seat : -1;
    if (p.kind === 'card' && this.held) {
      const c = this.held.card;
      if (!p.moved) { if (p.again) this.held = null; else this.held.on = true; }
      else if (seat >= 0) { this.held = null; if (seat === c.id || (this.benched(c.id) && !seat)) this.host.ui('drop'); else this.host.act(this.sit(c, seat)); }
      else if (this.y < this.floor) this.play(false);
      else { this.held = null; if (this.benched(c.id)) this.host.act({ c: 'take', card: c.id }); else this.host.ui('drop'); }
    }
    else if (p.kind === 'play') { if (!p.moved || !this.touch) this.play(true); }
    else if (p.kind === 'folk') { if (!p.moved) { this.picked = this.picked === this.lifting ? 0 : this.lifting; this.host.ui('click'); } else { const q = this.side.placed.find((c) => c.card.id === this.lifting), h = this.hex(); if (q && seat >= 0) this.host.act(this.sit(q.card, seat)); else if (q && this.y >= this.floor) this.host.act({ c: 'take', card: q.card.id }); else if (q && h >= 0 && h !== q.hex) this.host.act({ c: 'move', card: q.card.id, hex: h }); this.picked = 0; } }
    else if (p.kind === 'pan' && !p.moved) this.picked = 0;
  }

  /** Put down what is held. A miss keeps it in hand if it was picked up by a click. */
  private play(keep: boolean) {
    const o = this.order(); if (!o || !this.held) { if (!keep) this.held = null; return; }
    if (this.host.act(o) || !keep) this.held = null;
  }
  /** What putting it down here would do. */
  private order(): Command | null {
    const c = this.held?.card; if (!c) return null; const def = byKind[c.k]; if (def.call?.aim === 'none') return { c: 'play', card: c.id, hex: 0 };
    const h = def.call?.aim === 'folk' ? this.folk()?.home ?? -1 : this.hex(); if (h > 0 && this.top(c)?.hexes.includes(h)) return { c: 'cash', card: c.id }; return h < 0 ? null : { c: 'play', card: c.id, hex: h, rot: this.rot(h) };
  }
  /** Our rank 3 one out on the map, if this is a spare copy of it. */
  private top(c: Card): Placed | undefined { const t = this.host.w.phase === 'day' ? topCopy(this.host.w, mySeat(), c) : undefined; return t && this.side.placed.find((p) => p.card.r > 2 && p.card.k === c.k && p.seat === mySeat()); }
  /** The spot under the pointer. A finger hides what it touches, so the spot is a little above it. */
  private spot() { return this.host.view.ground(this.x, this.y - (this.touch && this.held ? 56 : 0)); }
  hex() { const g = this.spot(); return g ? hexAt(g.x, g.z) : -1; }

  /** Which way a work should lie here: across the way in for walls, along it for traps, unless it has been turned. */
  private rot(h: number): number {
    const c = this.held?.card, shape = c && byKind[c.k].work?.shape; if (!c || !shape || shape === 'one' || h < 0) return 0; const known = this.cache.turnAt.get(h); if (known !== undefined) return known;
    const along = Math.max(0, NEXT[h].indexOf(this.side.flow[h])), first = shape === 'line' ? along + (HEXES[h].q * HEXES[h].r < 0 ? 1 : 2) : along, fits = (r: number) => can(this.host.w, mySeat(), { c: 'play', card: c.id, hex: h, rot: r }); let rot = (first + this.held!.turn) % 6;
    // Turn it to fit beside what is there before pushing any of that out.
    if (!this.held!.turn) { const ways = [0, 1, 5, 2, 4, 3].map((d) => (first + d) % 6).filter(fits); rot = ways.find((r) => !swaps(this.host.w, mySeat(), c, h, r).length) ?? ways[0] ?? rot; }
    this.cache.turnAt.set(h, rot); return rot;
  }

  /** Whoever is under the pointer. People are tall, so it goes by how near they are on the screen. */
  body(mine?: boolean): Body | undefined {
    const v = this.host.view; let best: Body | undefined, near = 26 * Math.max(0.8, 36 / v.cam.dist) * (this.touch ? 1.5 : 1) * Math.max(0.7, innerHeight / 768);
    for (const b of this.side.bodies) { if (mine !== undefined && mine === b.foe) continue; for (const y of [0.4, 1.3]) { const p = v.screen(b.x, y * (b.boss ? 1.8 : 1), b.z), d = p ? Math.hypot(p.x - this.x, p.y - this.y) / (b.boss ? 2 : 1) : 1e9; if (d < near) { near = d; best = b; } } }
    return best;
  }
  private folk() { const b = this.body(true); return b?.card ? b : undefined; }
  work(): Work | undefined { const h = this.hex(); return h < 0 ? undefined : this.side.works.find((q) => q.hex === h); }
  private placed(): Placed | undefined { const b = this.folk(), h = this.hex(); return this.side.placed.find((p) => (b ? p.card.id === b.card : p.hexes.includes(h))); }

  /** Everything the map should show about what the player has in mind. */
  think() {
    const { w, view } = this.host, s = this.side, h = noHints(), day = w.phase === 'day', c = this.held?.card, def = c && byKind[c.k], live = this.over || this.press?.kind === 'card', above = this.y < this.floor || this.press?.kind !== 'card', seat = this.seat, at = live && above && seat < 0 ? this.hex() : -1; view.hints = h; this.note = '';
    if (c && ![...myself(w).hand, ...myself(w).bench].some((q) => q.id === c.id)) { this.held = null; return; }
    if (c && def && !(day || w.phase === 'night')) { this.held = null; return; }
    if (w.phase === 'dawn' || w.phase === 'over') return;
    const spin = !!def?.work && def.work.shape !== 'one', key = `${c?.id}.${this.held?.turn}.${w.phase}.${myself(w).embers}.${s.placed.map((p) => p.card.id + '/' + p.hex + '/' + p.rot + '/' + p.card.r).join()}`;
    if (key !== this.cache.key) {
      this.cache = { key, ok: [], turnAt: new Map() };
      if (c && def && def.call?.aim !== 'none' && !(def.call && !day)) for (let i = 1; i < HEXES.length; i++) if (can(w, mySeat(), { c: 'play', card: c.id, hex: i, rot: spin ? this.rot(i) : 0 })) this.cache.ok.push(i);
    }
    let ghost: Work[] = [];
    const cash = (q: Card) => `Trades it in for ${sparePrice(q)} coins. It leaves your deck for good`, onto = c ?? this.dragged?.card;
    if (seat >= 0 && onto && seat !== onto.id && !(this.benched(onto.id) && !seat)) { const o = this.sit(onto, seat); this.note = why(w, mySeat(), o) || (o.c === 'cash' ? cash(onto) : o.c === 'bench' && o.onto ? 'Makes this one stronger' : 'Waits here for free'); }
    if (c && def) {
      if (def.sort !== 'call') {
        const top = this.top(c); h.ok = this.cache.ok; if (day) h.chosen = s.placed.filter((p) => p === top || matching(w, mySeat(), c, p.hex) === p).flatMap((p) => p.hexes);
        if (at > 0 && top?.hexes.includes(at)) { h.hover = at; this.note = why(w, mySeat(), { c: 'cash', card: c.id }) || cash(c); }
        else if (at > 0) {
          const rot = this.rot(at), same = matching(w, mySeat(), c, at), good = can(w, mySeat(), { c: 'play', card: c.id, hex: at, rot }), hexes = def.sort === 'work' ? cover(def.work!.shape, at, rot) : [at]; h.hover = at;
          const out = same || !good ? [] : swaps(w, mySeat(), c, at, rot); if (out.length) { h.chosen = out.flatMap((p) => p.hexes); h.lifted = out[0].card.id; }
          this.note = same ? 'Makes this one stronger' : out.length ? `${this.benched(c.id) ? 'Trades places with' : 'Swaps out'} ${out.map((p) => nameOf(p.card.k) + (p.card.r > 1 ? ` rank ${p.card.r}` : '')).join(' and ')}` : '';
          if (!same) h.ghost = { k: c.k, hexes, hex: at, rot, good };
          const r = view.reach(w, myself(w).side, c.k, at); if (r) h.ring = { x: HEXES[at].x, z: HEXES[at].z, r, c: 'plain' };
          if (good && !same && isWall(c.k)) ghost = hexes.map((hex) => ({ hex, hp: 1, k: c.k }) as Work);
        }
      } else if (def.call!.aim === 'hex' && at >= 0) h.ring = { x: HEXES[at].x, z: HEXES[at].z, r: ringOf(s.charms, c.k) || 1.2, c: can(w, mySeat(), { c: 'play', card: c.id, hex: at }) ? 'good' : 'bad' };
      else if (def.call!.aim === 'folk') { for (const b of s.bodies) if (!b.foe && b.card && day) h.ok.push(b.home); const b = live ? this.folk() : undefined; if (b) h.ring = { x: b.x, z: b.z, r: 1.1, c: 'good' }; }
    } else {
      const moving = this.moving;
      if (this.binned || (this.dragged && seat >= 0)) h.lifted = this.lifting;
      else if (moving) { h.lifted = moving.card.id; for (let i = 1; i < HEXES.length; i++) if (can(w, mySeat(), { c: 'move', card: moving.card.id, hex: i })) h.ok.push(i); if (at > 0) { h.hover = at; h.ghost = { k: moving.card.k, hexes: [at], hex: at, rot: 0, good: at === moving.hex || h.ok.includes(at) }; const r = view.reach(w, myself(w).side, moving.card.k, at); if (r) h.ring = { x: HEXES[at].x, z: HEXES[at].z, r, c: 'plain' }; } }
      else { const p = (this.picked && s.placed.find((q) => q.card.id === this.picked)) || (live && !this.press ? this.placed() : undefined); if (p) { const b = s.bodies.find((q) => q.card === p.card.id); if (day) h.chosen = p.hexes; const r = view.reach(w, myself(w).side, p.card.k, p.hex, b); if (r) h.ring = { x: b && !day ? b.x : HEXES[p.hex].x, z: b && !day ? b.z : HEXES[p.hex].z, r, c: 'plain' }; } else if (day && at > 0) h.hover = at; }
    }
    if (day) {
      const n = new Map<number, number>(); for (const g of s.threat.groups) n.set(g.gate, (n.get(g.gate) ?? 0) + (FOES[g.k].cost || 40) * g.n);
      let flow = s.flow; if (ghost.length) { const k = `${key}|${ghost.map((g) => g.hex)}`; if (this.wayCache.key !== k) this.wayCache = { key: k, flow: routes(s.ground, [...s.works, ...ghost]).flow }; flow = this.wayCache.flow; }
      for (const [gate, weight] of n) { const path = [GATES[gate]]; while (path[path.length - 1] !== 0 && path.length < 60) path.push(flow[path[path.length - 1]]); h.ways.push({ path, n: weight }); }
    }
  }
}
