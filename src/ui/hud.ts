/** Everything around the edges of the map while a run is going. It reads the world and never changes it. */
import type { View } from '../render/view';
import { byKind } from '../sim/cards';
import { BONDS, countTags } from '../sim/bonds';
import { FOES } from '../sim/foes';
import { pairOf } from '../sim/guests';
import { HEXES, ROADS } from '../sim/hex';
import { landOf } from '../sim/lands';
import { T } from '../config/tuning';
import { benchMatch, can, costOf, matching } from '../sim/orders';
import { bossNight, countOf, roadsOf, TWISTS } from '../sim/threats';
import { type Card, type Ev, NIGHTS, TAGS, type Threat, type World } from '../sim/types';
import { folkOut, limitOf } from '../sim/world';
import { wardenOf } from '../sim/wardens';
import { cardFace, esc, make, nameOf, pic, prizeText, put, sign, tipFor, wardenPic } from './bits';
import { friendName, myFriend, mySeat, mySide, myself } from './seat';
import { type Table, useless } from './table';

/** A little map of the roads, with the ones in use tonight lit up. The first road is east, and they go round anticlockwise. */
export const compass = (roads: number[]) => `<svg class="compass" viewBox="-20 -20 40 40" aria-hidden="true"><polygon points="${[0, 1, 2, 3, 4, 5].map((i) => { const a = (i * 60 + 30) * Math.PI / 180; return `${(Math.cos(a) * 12).toFixed(1)},${(-Math.sin(a) * 12).toFixed(1)}`; }).join(' ')}"/><circle r="3"/>${roads.map((g) => `<path transform="rotate(${-g * 60}) translate(18 0)" d="M0-4.500-7 0 0 4.500z"/>`).join('')}</svg>`;
export const mobs = (t: Threat) => `<div class="mobs">${countOf(t).map((g) => `<span class="mob${g.elite ? ' elite' : ''}${FOES[g.k].boss ? ' boss' : ''}" data-tip="foe:${g.k}${g.elite ? ':x' : ''}">${pic('foe', g.k)}<em>${FOES[g.k].boss ? 'Boss' : `×${g.n}`}</em></span>`).join('')}</div>`;

/** What the screen needs to know about a night that is shared. */
export interface Together { /** How fast it really goes: the slower of the two. */ speed: number; away: boolean; gone: boolean; late: boolean; /** Cards the host has yet to answer for. */ pending(card: number): boolean }

export class Hud {
  readonly root = make(`<div class="hud" hidden>
    <div class="status"><div class="fire panel" data-tip="say:The hearth:Monsters that reach it bite health out of it. If it goes out, the run is over."><i class="flame">${pic('icon', 'heal')}</i><div class="bar"><i></i><span></span></div></div>
      <div class="purse"><span data-tip="say:Coins:For the trader, who comes by after every third night.">${pic('icon', 'coins')}<b class="coins"></b></span><span data-tip="say:Folk:How many of your folk are out on the map, and how many there is room for. There is more room every few nights.">${sign('folk')}<b class="many"></b></span></div>
      <div class="mate" data-tip="mate:" hidden></div><div class="bonds"></div><div class="charms"></div></div>
    <div class="track"></div><div class="bossbar" hidden></div>
    <div class="corner"><div class="speeds">${[1, 2, 3].map((n) => `<button class="round" data-do="speed:${n}" aria-label="Speed ${n}">${n}×</button>`).join('')}</div><button class="round hold" data-do="hold" aria-label="Pause"></button><button class="round" data-do="menu" aria-label="Menu">${sign('menu')}</button></div>
    <div class="tonight panel"></div>
    <div class="embers" data-tip="say:Embers:What cards cost. You get a fresh handful every day. What is left over can be spent at night, and one more comes in every 11 seconds."><div class="orb"><b></b></div></div>
    <div class="piles"><button data-do="pile:draw" data-tip="say:Draw pile:Tomorrow’s cards come from here. Click to look."><b></b><small>Draw</small></button><button data-do="pile:discard" data-tip="say:Discard pile:Where cards go once played, when you take them back, when folk fall, and at dawn if they are still in your hand. The bench keeps its folk. Shuffled back in when the draw pile runs out. Click to look."><b></b><small>Discard</small></button></div>
    <div class="bench" hidden><small data-tip="say:Bench:Folk can wait here for as long as you like. It costs nothing, and they take no room in the village. Two of the same can be combined here too, for the usual embers.">Bench</small>${'<div></div>'.repeat(T.bench)}</div>
    <div class="hand"></div><div class="bin" hidden>Drop here to take it back<small>The card goes to your discard pile</small></div>
    <div class="go"><button class="fuse btn" data-do="fuse" hidden>${pic('folk', 'freight')}<span>Fuse<small>G</small></span></button><button class="power btn" data-do="power" hidden></button><button class="ready btn" data-do="ready"></button></div>
    <div class="coach panel" hidden><p></p><button class="btn alt" data-do="gotit">Got it</button></div>
    <button class="turnit btn alt" data-do="turn" hidden>${sign('turn')} Turn</button>
    <div class="pick panel" hidden></div><div class="feed"></div><div class="dragged" hidden></div></div>`);
  private q = <T extends HTMLElement>(s: string) => this.root.querySelector<T>(s)!;
  private e = { bar: this.q('.fire .bar i'), num: this.q('.fire .bar span'), hearth: this.q('.fire'), coins: this.q('.coins'), folk: this.q('.many'), mate: this.q('.mate'), bonds: this.q('.bonds'), charms: this.q('.charms'), track: this.q('.track'), boss: this.q('.bossbar'), hold: this.q('.hold'), speeds: this.q('.speeds'), tonight: this.q('.tonight'), embers: this.q('.embers'), orb: this.q('.orb'), piles: this.root.querySelectorAll('.piles b'), hand: this.q('.hand'), bin: this.q('.bin'), bench: this.q('.bench'), ready: this.q('.ready'), power: this.q('.power'), fuse: this.q('.fuse'), coach: this.q('.coach'), pick: this.q('.pick'), feed: this.q('.feed'), dragged: this.q('.dragged'), turnit: this.q('.turnit') };
  private seats = [...this.root.querySelectorAll<HTMLElement>('.bench > div')]; private ranks = new Map<number, number>();
  private cards = new Map<number, { el: HTMLElement; face: string }>(); private stuck = { key: '', no: new Map<number, string>() }; private floats = 0;

  /** Forget the last run. */
  reset() { for (const c of this.cards.values()) c.el.remove(); this.cards.clear(); this.stuck.key = ''; this.e.feed.innerHTML = ''; }

  update(w: World, view: View, table: Table, o: { speed: number; hold: boolean; tip: string; with: Together | null }) {
    const e = this.e, s = mySide(w), p = myself(w), day = w.phase === 'day', night = w.phase === 'night', busy = w.phase === 'dawn' || w.phase === 'over', left = s.coming.length + s.bodies.filter((b) => b.foe).length;
    this.root.classList.toggle('night', night); this.root.classList.toggle('busy', busy);
    e.bar.style.transform = `scaleX(${Math.max(0, s.hearth / s.hearthMax)})`; put(e.num, `${Math.max(0, Math.ceil(s.hearth))} / ${s.hearthMax}`); e.hearth.classList.toggle('low', s.hearth < s.hearthMax * 0.34);
    put(e.coins, String(p.coins)); const limit = limitOf(w, mySeat()), out = folkOut(w, mySeat()); put(e.folk, `${out}/${limit}`); e.folk.parentElement!.classList.toggle('full', out >= limit);
    const f = myFriend(w), waits = !!(o.with?.away || o.with?.late) && night; e.mate.hidden = !f;
    if (f) { put(e.mate, `${wardenPic(f.warden)}<span><b>${esc(friendName(w))}</b><small>${o.with?.gone ? 'A bot plays their hand' : o.with?.away ? 'Looking elsewhere' : o.with?.late ? 'Slow connection' : day && f.ready ? 'Ready' : `${f.hand.length} card${f.hand.length === 1 ? '' : 's'}, ${f.embers} ember${f.embers === 1 ? '' : 's'}`}</small></span>`); e.mate.classList.toggle('ready-mate', day && f.ready); e.mate.classList.toggle('off', !!(o.with?.gone || o.with?.away || o.with?.late)); }
    const n = countTags(s); put(e.bonds, TAGS.filter((t) => n[t]).sort((a, b) => s.bonds[b] - s.bonds[a] || n[b] - n[a]).map((t) => `<span class="bond ${t} on${s.bonds[t]}" data-tip="bond:${t}"><i></i>${BONDS[t].name}<b>${n[t]}/${BONDS[t].need[s.bonds[t] ? 1 : 0]}</b></span>`).join(''));
    put(e.charms, s.charms.map((k) => `<span data-tip="charm:${k}">${pic('icon', k)}</span>`).join(''));
    put(e.track, `<b class="disp">${waits ? 'Waiting, night' : o.hold && night ? 'Paused, night' : night || (w.phase === 'over' && !w.won) ? 'Night' : busy ? 'Dawn after night' : 'Day'} ${w.night}</b><div>${Array.from({ length: NIGHTS }, (_, i) => { const d = i + 1; return `<i class="${d < w.night || (d === w.night && busy) ? 'past' : d === w.night ? 'now' : ''}${bossNight(d) ? ' boss' : ''}">${bossNight(d) ? sign('boss') : ''}</i>`; }).join('')}</div>`);
    e.speeds.hidden = !night; e.speeds.querySelectorAll('button').forEach((b, i) => { b.classList.toggle('on', (o.with?.speed ?? o.speed) === i + 1); b.classList.toggle('wish', !!o.with && o.with.speed !== o.speed && o.speed === i + 1); }); e.hold.hidden = !night; put(e.hold, sign(o.hold ? 'play' : 'pause')); this.root.classList.toggle('held', o.hold && night);

    // What is coming, by day, and how much of it is left, by night.
    const t = s.threat, land = landOf(t.land), roads = roadsOf(t);
    e.tonight.hidden = busy;
    if (day) put(e.tonight, `<h3><span>Tonight</span>${compass(roads)}</h3><small data-tip="land:${land.k}">${land.name}. From the ${roads.map((g) => ROADS[g]).join(', ').replace(/, ([^,]*)$/, ' and $1')}.</small>${mobs(t)}${t.twist ? `<div class="twist" data-tip="twist:${t.twist}"><b>${TWISTS[t.twist].name}.</b> ${TWISTS[t.twist].text}</div>` : ''}<div class="prize" data-tip="prize:${t.prize.k}">${pic('icon', t.prize.k)}<span><small>If you hold</small>${prizeText(t.prize)}</span></div>`);
    else if (night) put(e.tonight, `<h3><span>${left} to go</span>${compass([...new Set(s.coming.map((c) => c.gate))])}</h3>${t.twist ? `<div class="twist" data-tip="twist:${t.twist}"><b>${TWISTS[t.twist].name}.</b> ${TWISTS[t.twist].text}</div>` : ''}${s.t > 80 ? '<div class="twist hot"><b>The dark thickens.</b> Everything in it is faster.</div>' : ''}`);
    const boss = night ? s.bodies.find((b) => b.boss && b.foe) : undefined; e.boss.hidden = !boss; this.root.classList.toggle('hasboss', !!boss); if (boss) { put(e.boss, `<b class="disp">${FOES[boss.k].name}</b><div class="bar"><i></i></div>`); (e.boss.querySelector('.bar i') as HTMLElement).style.transform = `scaleX(${Math.max(0, boss.hp / boss.max)})`; }

    // Embers fill up as the next one comes in.
    put(e.orb, `<b>${p.embers}</b>`); e.embers.style.setProperty('--in', night ? String(Math.min(1, p.trickle / 11)) : '0'); put(e.piles[0], String(p.draw.length)); put(e.piles[1], String(p.discard.length));
    this.hand(w, table, o.with); this.bench(w, table, o.with);

    e.ready.hidden = !day; e.ready.classList.toggle('waiting', !!f && p.ready);
    if (day) put(e.ready, f && p.ready ? `<span>Waiting</span><small>for ${esc(friendName(w))}. Click to change something.</small>` : `<span>${f ? 'Ready' : 'Light the night'}</span><small>${f?.ready ? `${esc(friendName(w))} is ready` : p.embers ? `${p.embers} ember${p.embers > 1 ? 's' : ''} kept for later` : 'Space'}</small>`);
    e.ready.classList.toggle('calm', day && ((!!f && p.ready) || (p.embers > 0 && [...this.stuck.no.values()].some((v) => !v))));
    const q = wardenOf(p.warden); e.power.hidden = !night; if (night) { put(e.power, `${wardenPic(q.k)}<span>${q.power.name}<small>${p.usedPower ? 'Used tonight' : 'F'}</small></span>`); e.power.dataset.tip = `warden:${q.k}`; (e.power as HTMLButtonElement).disabled = p.usedPower || s.done; }
    e.fuse.hidden = !(night && pairOf(s));
    e.coach.hidden = !o.tip || busy; if (o.tip) put(e.coach.firstElementChild!, o.tip); e.turnit.hidden = !(table.touch && table.turns());

    e.bin.hidden = !table.dragged && !table.sending; e.bin.classList.toggle('on', table.binned);

    // The one that was clicked on, with what can be done about it.
    const pl = day && table.picked ? s.placed.find((c) => c.card.id === table.picked) : undefined, at = pl && view.screen(HEXES[pl.hex].x, 2.4, HEXES[pl.hex].z); e.pick.hidden = !at;
    if (pl && at) { put(e.pick, `<b>${nameOf(pl.card.k)}${pl.card.r > 1 ? ` ${sign('star').repeat(pl.card.r)}` : ''}</b><div class="both"><button class="btn alt" data-do="take:${pl.card.id}">Take back <kbd>X</kbd></button>${byKind[pl.card.k].folk ? `<button class="btn alt" data-do="bench:${pl.card.id}"${p.bench.length < T.bench ? '' : ' disabled'}>To the bench <kbd>B</kbd></button>` : ''}</div><small>Taken back, it goes to your discard pile. To swap, drop another card here.</small>`); e.pick.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%)`; }
  }

  /** Whoever is waiting beside the village. */
  private bench(w: World, table: Table, both: Together | null) {
    const day = w.phase === 'day', s = mySide(w), list = myself(w).bench.filter((c) => !both?.pending(c.id)), from: Card | undefined = table.held?.card ?? table.dragged?.card, on = table.seat; this.e.bench.hidden = !day; if (!day) return;
    this.e.bench.classList.toggle('open', !!from && !!byKind[from.k].folk && !list.some((c) => c.id === from.id));
    this.seats.forEach((el, i) => {
      const c = list[i], fits = !!c && !!from && c.id !== from.id && c.k === from.k, up = !!c && (s.placed.some((q) => matching(w, mySeat(), c, q.hex) === q) || !!benchMatch(w, mySeat(), c));
      put(el, c ? `<button class="seat" data-card="${c.id}" data-tip="card:${c.k}:${c.r}" aria-label="${nameOf(c.k)}">${pic('folk', c.k)}${c.r > 1 ? `<div class="pips">${sign('star').repeat(c.r)}</div>` : ''}<span class="cost">${byKind[c.k].cost}</span><b style="font-size:${Math.min(0.72, 7.4 / nameOf(c.k).length).toFixed(2)}rem">${nameOf(c.k)}</b></button>` : '<span class="seat"></span>');
      el.classList.toggle('held', !!c && table.held?.card.id === c.id); el.classList.toggle('fits', fits); el.classList.toggle('up', up); el.classList.toggle('over', !!from && on >= 0 && (c ? on === c.id : !on && i === list.length));
      if (c) { if ((this.ranks.get(c.id) ?? 9) < c.r) { el.classList.remove('risen'); void el.offsetWidth; el.classList.add('risen'); } this.ranks.set(c.id, c.r); }
    });
  }

  /** The cards in hand. Each keeps its own element, so they can slide about instead of jumping. */
  private hand(w: World, table: Table, both: Together | null) {
    const p = myself(w), s = mySide(w), hand = w.phase === 'dawn' || w.phase === 'over' ? [] : both ? p.hand.filter((c) => !both.pending(c.id)) : p.hand, key = `${w.phase}.${s.done}.${p.embers}.${p.firstCall}.${s.fallen.length}.${s.hearth < s.hearthMax}.${hand.map((c) => c.id).join()}.${s.placed.map((q) => `${q.card.id}/${q.hex}/${q.card.r}`).join()}`;
    if (key !== this.stuck.key) { this.stuck = { key, no: new Map(hand.map((c) => [c.id, useless(w, c)])) }; }
    for (const [id, c] of this.cards) if (!hand.some((o) => o.id === id)) { this.cards.delete(id); c.el.classList.add('leave'); setTimeout(() => c.el.remove(), 220); }
    const box = this.e.hand, wide = box.clientWidth, em = parseFloat(getComputedStyle(document.documentElement).fontSize), size = em * 8.6, step = hand.length > 1 ? Math.min(size + em * 0.4, (wide - size) / (hand.length - 1)) : 0, from = (wide - size - step * (hand.length - 1)) / 2;
    hand.forEach((c, i) => {
      const cost = costOf(w, mySeat(), c.k), face = `${c.k}.${c.r}.${cost}`; let o = this.cards.get(c.id);
      if (!o || o.face !== face) { const el = make(cardFace(c.k, c.r, { cost, attrs: `data-card="${c.id}"`, foot: `<kbd>${i + 1}</kbd>` })); if (o) o.el.replaceWith(el); else { el.classList.add('come'); el.style.animationDelay = `${i * 0.05}s`; box.append(el); } o = { el, face }; this.cards.set(c.id, o); }
      const mid = i - (hand.length - 1) / 2, held = table.held?.card.id === c.id; o.el.style.setProperty('--x', `${from + step * i}px`); o.el.style.setProperty('--y', `${Math.abs(mid) * Math.abs(mid) * 0.12}rem`); o.el.style.setProperty('--a', `${mid * 1.6}deg`); o.el.style.zIndex = String(i + 1);
      const say = w.phase !== 'day' ? '' : s.placed.some((q) => matching(w, mySeat(), c, q.hex) === q) ? 'Match on the map' : benchMatch(w, mySeat(), c) ? 'Match on the bench' : can(w, mySeat(), { c: 'cash', card: c.id }) ? 'Spare: trade it in' : ''; if ((o.el.dataset.say ?? '') !== say) { if (say) o.el.dataset.say = say; else delete o.el.dataset.say; } o.el.classList.toggle('spare', say.startsWith('Spare'));
      o.el.classList.toggle('dull', !!this.stuck.no.get(c.id)); o.el.classList.toggle('held', held); const key = o.el.querySelector('kbd')!; if (key.textContent !== String(i + 1)) key.textContent = String(i + 1);
    });
    // Out over the map the card shrinks away to a small label, so it does not hide what it is aimed at.
    const seat = table.seat >= 0, h = table.held, card = h?.card ?? (seat ? table.dragged?.card : undefined), over = seat ? !!table.note : table.y < table.floor; this.e.dragged.hidden = !card || !over || (!table.over && !seat && !!h?.on); if (card && over) { const def = byKind[card.k]; put(this.e.dragged, `<b>${def.name}</b><small>${table.note ? table.note : def.call?.aim === 'none' ? (h?.on ? 'Click to play' : 'Let go to play') : def.call ? '' : table.turns() ? (table.touch ? '' : 'R or wheel turns it') : ''}</small>`); this.e.dragged.style.transform = `translate(${table.x}px, ${table.y}px) translate(1.4rem, 1rem)`; }
  }

  shout(big: string, small = '', cls = '') { const el = make(`<div class="shout ${cls}">${big}${small ? `<small>${small}</small>` : ''}</div>`); this.e.feed.querySelectorAll('.shout').forEach((o) => o.remove()); this.e.feed.append(el); setTimeout(() => el.remove(), 2300); }
  toast(text: string) { this.e.feed.querySelectorAll('.toast').forEach((o) => o.remove()); const el = make(`<div class="toast">${esc(text)}</div>`), ms = Math.max(1700, text.length * 60); el.style.animationDuration = `${ms}ms`; this.e.feed.append(el); setTimeout(() => el.remove(), ms); }
  /** A number that drifts up from where it happened. */
  float(view: View, x: number, y: number, z: number, text: string, cls: string) { const at = view.screen(x, y, z); if (!at || this.floats > 14) return; const el = make(`<div class="float ${cls}" style="left:${at.x + (Math.random() - 0.5) * 24}px;top:${at.y}px">${text}</div>`); this.floats++; this.e.feed.append(el); setTimeout(() => { el.remove(); this.floats--; }, 900); }

  events(list: Ev[], w: World, view: View) {
    for (const e of list) switch (e.k) {
      case 'bite': this.float(view, 0, 2.6, 0, `−${Math.ceil(e.n)}`, 'bad'); this.e.hearth.classList.remove('hit'); void this.e.hearth.offsetWidth; this.e.hearth.classList.add('hit'); break;
      case 'crit': if (e.n >= 10) this.float(view, e.x, 2.2, e.z, String(e.n), 'crit'); break;
      case 'heal': if (e.n >= 18) this.float(view, e.x, 2.4, e.z, `+${Math.round(e.n)}`, 'good'); break;
      case 'coin': if (e.n >= 1 && (e.x || e.z || e.s)) this.float(view, e.x, 1.6, e.z, `+${Math.round(e.n)}`, 'coin'); break;
      case 'fall': this.float(view, e.x, 2, e.z, `${nameOf(e.s)} falls`, 'bad'); break;
      case 'dusk': { const t = mySide(w).threat; this.shout(`Night ${w.night}`, t.boss ? `${FOES[t.boss].name} is coming` : TWISTS[t.twist].name || landOf(t.land).name); break; }
      case 'boss': this.shout(FOES[e.s].name, FOES[e.s].about, 'hot'); break;
      case 'bossDown': this.shout('It is down', `${FOES[e.s]?.name ?? 'The boss'} will not be back`); break;
      case 'late': this.shout('The dark thickens', 'Everything in it is faster now', 'hot'); break;
      case 'dawn': this.shout('Dawn', `Night ${w.night} is behind you`); break;
      case 'fuse': this.shout('Freight Train', 'Two guests, one problem'); break;
    }
  }
}

/** The box that explains whatever the pointer rests on. */
export class Tips {
  readonly root = make('<div class="tipbox panel" hidden></div>'); private on: Element | null = null; private wait = 0; /** Whether the pointer has moved since the last click. Things that appear under a resting pointer keep quiet. */ private stirred = false;
  constructor(private world: () => World | null) {
    addEventListener('pointerover', (e) => { const at = (e.target as Element)?.closest?.('[data-tip]') ?? null; if (at === this.on) return; clearTimeout(this.wait); this.hide(); this.on = at; if (at) this.wait = window.setTimeout(() => { if (this.stirred || e.pointerType !== 'mouse') this.show(at); }, e.pointerType === 'mouse' ? 160 : 0); });
    addEventListener('pointermove', (e) => { if (e.movementX || e.movementY) this.stirred = true; });
    addEventListener('pointerdown', (e) => { this.stirred = false; if (e.pointerType === 'mouse' || !(e.target as Element)?.closest?.('[data-tip]')) { clearTimeout(this.wait); this.hide(); } });
  }
  hide() { this.root.hidden = true; this.on = null; }
  private show(at: Element) {
    const spec = (at as HTMLElement).dataset.tip; if (!at.isConnected || !spec) return; const html = tipFor(spec, this.world()); if (!html) return; put(this.root, html); this.root.hidden = false; this.root.className = 'tipbox panel';
    // Next to the whole bench, so that it does not cover whoever else sits there.
    const a = (at.closest('.bench') ?? at).getBoundingClientRect(), b = this.root.getBoundingClientRect(), gap = 10; let x = a.left + a.width / 2 - b.width / 2, y = a.bottom + gap;
    if (a.left < innerWidth * 0.2 && a.width < innerWidth * 0.3) { x = a.right + gap; y = a.top + a.height / 2 - b.height / 2; } else if (a.right > innerWidth * 0.8 && a.width < innerWidth * 0.3) { x = a.left - b.width - gap; y = a.top + a.height / 2 - b.height / 2; } else if (y + b.height > innerHeight - 8) y = a.top - b.height - gap;
    this.root.style.transform = `translate(${Math.max(8, Math.min(innerWidth - b.width - 8, x))}px, ${Math.max(8, Math.min(innerHeight - b.height - 8, y))}px)`;
  }
  /** For something on the map, beside the pointer. */
  float(html: string, x: number, y: number) {
    if (this.on) return; if (!html) { this.root.hidden = true; return; } this.root.className = 'tipbox panel small'; this.root.hidden = false; put(this.root, html);
    const b = this.root.getBoundingClientRect(); this.root.style.transform = `translate(${Math.max(8, Math.min(innerWidth - b.width - 8, x + 22))}px, ${Math.max(8, Math.min(innerHeight - b.height - 8, y - b.height - 14 < 8 ? y + 22 : y - b.height - 14))}px)`;
  }
}
