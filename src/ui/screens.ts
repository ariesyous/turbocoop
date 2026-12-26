/** Whole screens: the title, the choices at dawn, the trader, the menu, and how a run ended. Buttons say what they do in data-do. */
import { HARD, nextUp, renownOf, save, settings, wardenOpen } from '../meta';
import { byKind, canRank } from '../sim/cards';
import { charmOf } from '../sim/charms';
import { codeOf } from '../sim/code';
import { allCards, dropPrice, rankPrice } from '../sim/dawn';
import { FOES } from '../sim/foes';
import { landOf } from '../sim/lands';
import { bossNight, roadsOf, TWISTS } from '../sim/threats';
import { ROADS } from '../sim/hex';
import { type Card, NIGHTS, type Threat, type Todo, type World } from '../sim/types';
import { WARDENS, wardenOf } from '../sim/wardens';
import { cardFace, esc, make, nameOf, pic, prizeText, put, sign, wardenPic } from './bits';
import { compass, mobs } from './hud';

/** What the night just gone did, for the top of the dawn screen. */
export interface Tally { kills: number; coins: number; hearth: number; fell: string[]; /** Who did the most, best first. */ best: [string, number][] }
export type Sub = '' | 'rank' | 'drop';

const btn = (act: string, text: string, cls = '', off = false) => `<button class="btn ${cls}" data-do="${act}"${off ? ' disabled' : ''}>${text}</button>`;
/** The picture on a card, whatever sort of card it is. */
const photo = (k: string) => { const c = byKind[k]; return c ? pic(c.sort === 'call' ? 'icon' : c.sort, k) : pic('folk', k); };
const coin = (n: number) => `<span class="coin">${pic('icon', 'coins')}${n}</span>`;

export class Screens {
  readonly root = make('<div class="screens"></div>');
  /** Which screen is up, or nothing. */
  up = '';
  private show(k: string, html: string, cls = '') { if (this.up !== k) { this.up = k; this.root.innerHTML = ''; this.root.append(make(`<div class="screen ${cls}"></div>`)); } return put(this.root.firstElementChild!, html); }
  hide() { if (this.up) { this.up = ''; this.root.innerHTML = ''; } }

  title(o: { run: World | null; code: string; bad: boolean }) {
    const next = nextUp(), w = wardenOf(save.warden), best = save.best[`${save.warden}.${save.hard}`] ?? 0;
    this.show('title', `<div class="in${o.run ? ' more' : ''}"><h1 class="logo"><span>Emberwick</span><span>Nights</span></h1><p class="lead">Build a village out of cards by day. Watch it fight by night. Keep the hearth burning for ${NIGHTS} nights.</p>
      ${o.run ? `<button class="again" data-do="resume">${wardenPic(o.run.seats[0].warden)}<span><b class="disp">Carry on</b><small>${wardenOf(o.run.seats[0].warden).name}, ${o.run.phase === 'night' ? 'night' : o.run.phase === 'dawn' ? 'dawn after night' : 'day'} ${o.run.night}, ${HARD[o.run.hard].name.toLowerCase()}</small></span></button>` : ''}
      <div class="wardens">${WARDENS.map((q) => { const open = wardenOpen(q.k); return `<button class="ward${save.warden === q.k ? ' sel' : ''}" data-do="warden:${q.k}"${open ? '' : ' disabled'}>${wardenPic(q.k)}<b>${open ? q.name : 'Not met yet'}</b><small>${open ? q.title : `${q.renown} renown`}</small></button>`; }).join('')}</div>
      <div class="about"><p>${w.about} <b>${w.gift}</b></p><p>${sign('star')} <b>${w.power.name}.</b> ${w.power.text}</p></div>
      <div class="hards">${HARD.map((h, i) => `<button class="${save.hard === i ? 'sel' : ''}" data-do="hard:${i}">${h.name}</button>`).join('')}</div><p class="hardwhat">${HARD[save.hard].text}${best ? ` Best so far: ${best > NIGHTS ? '<b>held to the end</b>' : `night ${best}`}.` : ''}</p>
      <div class="row">${btn('new', o.run ? 'New run' : 'Begin')}${btn('how', 'How to play', 'alt')}${btn('options', 'Settings', 'alt')}</div>
      <div class="codes"><input maxlength="14" placeholder="Run code" aria-label="Run code" spellcheck="false" autocomplete="off" value="${esc(o.code)}" />${btn('code', 'Play it', 'alt small')}${o.bad ? '<small class="bad">That code does not work. Check the letters.</small>' : `<small>${save.renown ? `Renown ${save.renown}. ` : ''}${next ? `${next.name} joins in ${next.left} more.` : 'Everything is unlocked.'}</small>`}</div></div>`, 'title');
  }

  /** A run is about to be thrown away. */
  ask(text: string, yes: string, act: string) { this.show('ask', `<div class="sheet panel narrow"><h2>${text}</h2><div class="row">${btn(act, yes)}${btn('back', 'Never mind', 'alt')}</div></div>`); }

  menu(w: World) { this.show('menu', `<div class="sheet panel narrow"><h2>Paused</h2>${this.sliders()}<div class="row tall">${btn('back', 'Carry on')}${btn('how', 'How to play', 'alt')}${btn('title', 'Save and leave', 'alt')}${btn('giveup', 'Give up this run', 'alt')}</div><p class="fine">Run code <b class="code">${codeOf(w)}</b></p></div>`); }
  options() { this.show('options', `<div class="sheet panel narrow"><h2>Settings</h2>${this.sliders()}<div class="row">${btn('back', 'Done')}${btn('tips', 'Show the tips again', 'alt')}</div></div>`); }
  private sliders() { return `<div class="sliders"><label>Music<input type="range" min="0" max="1" step="0.05" value="${settings.music}" data-set="music" /></label><label>Sounds<input type="range" min="0" max="1" step="0.05" value="${settings.sfx}" data-set="sfx" /></label><label class="tick"><input type="checkbox" data-set="shake"${settings.shake ? ' checked' : ''} />Shake the screen on big hits</label></div>`; }

  how() {
    const kb = (k: string) => `<kbd>${k}</kbd>`;
    this.show('how', `<div class="sheet panel"><h2>How to play</h2><div class="how">
      <div>${pic('folk', 'guard')}<p><b>By day,</b> spend embers to put folk and works on the map. There is no clock. The orange arrows are the way tonight’s monsters will walk.</p></div>
      <div>${pic('foe', 'wolf')}<p><b>By night,</b> everybody fights on their own. Each of your folk can only keep so many monsters busy ${sign('hold')}, and the rest walk on to the fire. You can still play calls, use your warden’s power, pause, and speed things up.</p></div>
      <div>${pic('icon', 'heal')}<p><b>The hearth</b> is what you are protecting. If it goes out, the run is over. Hold it for ${NIGHTS} nights and you win. Bosses come on nights 5, 10 and 15.</p></div>
      <div>${pic('icon', 'forge')}<p><b>Stronger cards.</b> Play a card onto its match to raise its rank. Folk who fall go back to your discard pile, so you never lose a card.</p></div>
      <div>${pic('icon', 'rally')}<p><b>Bonds.</b> Two or four different folk of the same kind out at once make each other better. See the list on the left.</p></div>
      <div>${pic('icon', 'coins')}<p><b>Dawn.</b> Pick a card, spend coins with the trader, then choose what comes next. Harder nights pay better.</p></div></div>
      <p class="keys">${kb('1')}–${kb('9')} pick up a card ${kb('R')} turn it ${kb('Space')} light the night, or pause ${kb('F')} power ${kb('G')} fuse ${kb('W')}${kb('A')}${kb('S')}${kb('D')} look around ${kb('Q')}${kb('E')} turn the map ${kb('Esc')} menu</p><div class="row">${btn('back', 'Got it')}</div></div>`);
  }

  pile(w: World, which: 'draw' | 'discard' | 'all') {
    const p = w.seats[0], list = [...(which === 'draw' ? p.draw : which === 'discard' ? p.discard : allCards(w, 0))].sort(byName);
    this.show('pile', `<div class="sheet panel wide"><h2>${which === 'draw' ? 'Draw pile' : which === 'discard' ? 'Discard pile' : 'All your cards'}</h2><div class="grid">${list.map((c) => cardFace(c.k, c.r)).join('') || '<p>Empty.</p>'}</div><div class="row">${btn('back', 'Close')}</div></div>`);
  }

  /** Everything between one night and the next day. */
  dawn(w: World, tally: Tally, sub: Sub, peek: boolean) {
    const p = w.seats[0], s = w.sides[0], todo = p.todo[0], top = `<header><h2>${this.heading(w, todo, sub)}</h2><div class="tally">${this.tally(tally)}<span>${pic('icon', 'coins')}${p.coins}</span><span>${pic('icon', 'heal')}${Math.ceil(s.hearth)}/${s.hearthMax}</span></div></header>`;
    if (peek) { this.show('peek', btn('peek', 'Back to choosing'), 'peek'); return; }
    const foot = (more = '') => `<footer>${more}${btn('peek', 'Look at the village', 'alt')}${btn('deck', `Your cards (${allCards(w, 0).length})`, 'alt')}</footer>`;
    let body = '';
    if (!todo) body = `<div class="threats n${s.options.length}">${s.options.map((t, i) => this.threat(t, i, w)).join('')}</div>${foot()}`;
    else if (todo.k === 'card') body = `<div class="offer">${todo.cards.map((c, i) => cardFace(c.k, c.r, { cls: 'big', attrs: `data-do="pick:${i}" data-own="${this.owned(w, c.k)}"`, foot: this.owned(w, c.k) ? `<em class="own">You have ${this.owned(w, c.k)}</em>` : '' })).join('')}</div>${foot(btn('pick:-1', `Take 2 coins instead`, 'alt'))}`;
    else if (todo.k === 'charm') body = `<div class="offer">${todo.charms.map((k, i) => `<button class="charm" data-do="pick:${i}">${pic('icon', k)}<b>${charmOf(k).name}</b><p>${charmOf(k).text}</p></button>`).join('')}</div>${foot()}`;
    else if (todo.k === 'forge') body = this.choose(w, 'rank', 0) + foot(btn('leave', 'Leave it', 'alt'));
    else if (sub) body = this.choose(w, sub, sub === 'rank' ? rankPrice(w, 0) : dropPrice(w, 0)) + foot(btn('sub:', 'Back to the trader', 'alt'));
    else body = `<div class="shop"><div class="goods">${todo.stock.map((q, i) => (q.sort === 'card' ? cardFace(q.k, q.r, { cls: q.sold ? 'sold' : p.coins < q.price ? 'poor' : '', attrs: q.sold ? 'disabled' : `data-do="buy:${i}"`, foot: q.sold ? '<em class="price">Sold</em>' : `<em class="price">${coin(q.price)}</em>` }) : '')).join('')}</div>
      <div class="side">${todo.stock.map((q, i) => (q.sort === 'charm' ? `<button class="charm row${q.sold ? ' sold' : p.coins < q.price ? ' poor' : ''}" ${q.sold ? 'disabled' : `data-do="buy:${i}"`}>${pic('icon', q.k)}<span><b>${charmOf(q.k).name}</b><p>${charmOf(q.k).text}</p></span><em class="price">${q.sold ? 'Sold' : coin(q.price)}</em></button>` : '')).join('')}
      <button class="charm row${todo.ranked ? ' sold' : p.coins < rankPrice(w, 0) ? ' poor' : ''}" ${todo.ranked ? 'disabled' : 'data-do="sub:rank"'}>${pic('icon', 'forge')}<span><b>Better card</b><p>Raise one of your cards by a rank.</p></span><em class="price">${todo.ranked ? 'Done' : coin(rankPrice(w, 0))}</em></button>
      <button class="charm row${todo.dropped ? ' sold' : p.coins < dropPrice(w, 0) ? ' poor' : ''}" ${todo.dropped ? 'disabled' : 'data-do="sub:drop"'}>${pic('icon', 'card')}<span><b>Part with a card</b><p>Take one out of your deck for good.</p></span><em class="price">${todo.dropped ? 'Done' : coin(dropPrice(w, 0))}</em></button></div></div>${foot(btn('leave', 'Say goodbye'))}`;
    this.show('dawn', top + body, 'dawn');
  }
  private owned(w: World, k: string) { return allCards(w, 0).filter((c) => c.k === k).length; }
  private heading(w: World, todo: Todo | undefined, sub: Sub) { return !todo ? (bossNight(w.night) ? 'Something new is moving in' : 'What comes next?') : todo.k === 'card' ? (todo.rare ? 'Your prize: a fine card' : 'Pick a card') : todo.k === 'charm' ? 'Your prize: a charm' : todo.k === 'forge' ? 'Your prize: a better card' : sub === 'rank' ? 'Which one gets better?' : sub === 'drop' ? 'Which one goes?' : 'A trader is at the gate'; }
  private tally(t: Tally) { return `<span>${sign('sword')}${t.kills} felled</span>${t.coins ? `<span>${sign('star')}+${t.coins} coins</span>` : ''}${t.hearth < 0 ? `<span class="bad">${sign('bite')}${t.hearth} hearth</span>` : ''}${t.fell.length ? `<span class="bad" data-tip="say:Fallen:${esc(t.fell.map(nameOf).join(', '))}. Their cards are in your discard pile.">${t.fell.length} fell</span>` : ''}${t.best.length ? `<span class="best"><small>Hit hardest</small>${t.best.map(([k, n]) => `<i data-tip="say:${esc(nameOf(k))}:${n} damage last night.">${photo(k)}${n}</i>`).join('')}</span>` : ''}`; }
  private threat(t: Threat, i: number, w: World) {
    const roads = roadsOf(t), land = landOf(t.land), fresh = t.land !== w.sides[0].threat.land, name = t.boss ? FOES[t.boss].name : fresh ? land.name : t.twist ? TWISTS[t.twist].name : 'A plain night';
    return `<button class="threat${t.boss ? ' boss' : ''} ${t.land}" data-do="threat:${i}"><h3 class="disp">${name}${compass(roads)}</h3><p>${fresh ? land.about : t.boss ? FOES[t.boss].about : t.twist ? TWISTS[t.twist].text : 'Nothing out of the ordinary.'}</p>${mobs(t)}<small>From the ${roads.map((g) => ROADS[g]).join(', ').replace(/, ([^,]*)$/, ' and $1')}</small><div class="prize">${pic('icon', t.prize.k)}<span><small>If you hold</small>${prizeText(t.prize)}</span></div></button>`;
  }
  /** Pick one of your own cards. */
  private choose(w: World, act: 'rank' | 'drop', price: number) {
    const out = new Set(w.sides[0].placed.map((p) => p.card.id)), poor = w.seats[0].coins < price, list = allCards(w, 0).filter((c) => act === 'drop' || (c.r < 3 && canRank(c.k))).sort(byName);
    return `<div class="grid">${list.map((c) => cardFace(c.k, act === 'rank' ? c.r + 1 : c.r, { attrs: `data-do="${act}:${c.id}"${poor ? ' disabled' : ''}`, foot: out.has(c.id) ? '<em class="own">On the map</em>' : '' })).join('')}</div>`;
  }

  over(w: World, news: string[]) {
    const s = w.sides[0], p = w.seats[0], team = [...allCards(w, 0)].sort((a, b) => b.r - a.r || byKind[b.k].rare - byKind[a.k].rare).filter((c, i, l) => l.findIndex((o) => o.k === c.k) === i).slice(0, 7), next = nextUp();
    this.show('over', `<div class="sheet panel ended ${w.won ? 'won' : 'lost'}"><h2>${w.won ? 'The hearth still burns' : 'The hearth went out'}</h2><p>${w.won ? `${wardenOf(p.warden).name} held Emberwick for ${NIGHTS} nights. In the morning there was bread.` : `${w.night > 1 ? `Emberwick held for ${w.night - 1} night${w.night === 2 ? '' : 's'}.` : 'It was a short night.'} ${s.threat.boss ? `${FOES[s.threat.boss].name} was too much.` : 'Somebody saved an ember. There is always another try.'}`}</p>
      <div class="team">${team.map((c) => `<span data-tip="card:${c.k}:${c.r}">${photo(c.k)}${c.r > 1 ? `<em>${sign('star').repeat(c.r)}</em>` : ''}</span>`).join('')}</div>
      <dl><dt>Nights held</dt><dd>${w.won ? NIGHTS : w.night - 1}</dd><dt>Monsters felled</dt><dd>${s.kills}</dd><dt>Bosses</dt><dd>${s.bosses}</dd><dt>Cards played</dt><dd>${p.played}</dd><dt>Coins earned</dt><dd>${p.earned}</dd></dl>
      <div class="renown"><b>+${renownOf(w)} renown</b>${news.length ? `<p>New: <b>${news.join('</b>, <b>')}</b>. You may meet them from now on.</p>` : next ? `<p>${next.name} joins in ${next.left} more.</p>` : ''}</div>
      <div class="row">${btn('new', 'Another run')}${btn('title', 'Title', 'alt')}${btn('copy', `Copy run code ${codeOf(w)}`, 'alt')}</div></div>`);
  }
}
const byName = (a: Card, b: Card) => byKind[a.k].sort.localeCompare(byKind[b.k].sort) * -1 || byKind[a.k].name.localeCompare(byKind[b.k].name) || b.r - a.r;
