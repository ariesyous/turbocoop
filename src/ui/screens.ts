/** Whole screens: the title, the choices at dawn, the trader, the menu, and how a run ended. Buttons say what they do in data-do. */
import type { Player } from '../net/coop';
import { HARD, nextUp, renownOf, save, settings, wardenOpen } from '../meta';
import { byKind, canRank } from '../sim/cards';
import { charmOf } from '../sim/charms';
import { codeOf } from '../sim/code';
import { allCards, dropPrice, rankPrice } from '../sim/dawn';
import { FOES } from '../sim/foes';
import { landOf } from '../sim/lands';
import { bossNight, roadsOf, TWISTS } from '../sim/threats';
import { ROADS } from '../sim/hex';
import { type Card, NIGHTS, type Seat, type Threat, type Todo, type World } from '../sim/types';
import { WARDENS, wardenOf } from '../sim/wardens';
import { version } from './fresh';
import { cardFace, esc, make, nameOf, pic, prizeText, put, sign, wardenPic } from './bits';
import { compass, mobs } from './hud';
import { friendName, myFriend, mySeat, mySide, myself } from './seat';

/** What the night just gone did, for the top of the dawn screen. */
export interface Tally { kills: number; coins: number; hearth: number; fell: string[]; /** Who did the most, best first. */ best: [string, number][] }
export type Sub = '' | 'rank' | 'drop';
/** What the lobby shows. */
export interface Lobby { stage: 'none' | 'opening' | 'open' | 'joining' | 'met' | 'playing'; code: string; trouble: string; friend: Player | null; leads: boolean; here: boolean; hard: number; /** A run with a friend that can be carried on. */ run: World | null; seat: number }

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
    const next = nextUp(), best = save.best[`${save.warden}.${save.hard}`] ?? 0;
    this.show('title', `<div class="in${o.run ? ' more' : ''}"><h1 class="logo"><span>Emberwick</span><span>Nights</span></h1><p class="lead">Build a village out of cards by day. Watch it fight by night. Keep the hearth burning for ${NIGHTS} nights.</p>
      ${o.run ? `<button class="again" data-do="resume">${wardenPic(o.run.seats[0].warden)}<span><b class="disp">Carry on</b><small>${wardenOf(o.run.seats[0].warden).name}, ${stamp(o.run)}</small></span></button>` : ''}
      ${this.wardens()}
      ${this.hards(save.hard)}<p class="hardwhat">${HARD[save.hard].text}${best ? ` Best so far: ${best > NIGHTS ? '<b>held to the end</b>' : `night ${best}`}.` : ''}</p>
      <div class="row">${btn('new', o.run ? 'New run' : 'Begin')}${btn('lobby', 'With a friend', 'alt')}${btn('how', 'How to play', 'alt')}${btn('options', 'Settings', 'alt')}</div>
      <div class="codes"><input maxlength="14" placeholder="Run code" aria-label="Run code" spellcheck="false" autocomplete="off" value="${esc(o.code)}" />${btn('code', 'Play it', 'alt small')}${o.bad ? '<small class="bad">That code does not work. Check the letters.</small>' : `<small>${save.renown ? `Renown ${save.renown}. ` : ''}${next ? `${next.name} joins in ${next.left} more.` : 'Everything is unlocked.'}</small>`}</div></div><small class="version">Version ${version}</small>`, 'title');
  }

  private wardens() { const w = wardenOf(save.warden); return `<div class="wardens">${WARDENS.map((q) => { const open = wardenOpen(q.k); return `<button class="ward${save.warden === q.k ? ' sel' : ''}" data-do="warden:${q.k}"${open ? '' : ' disabled'}>${wardenPic(q.k)}<b>${open ? q.name : 'Not met yet'}</b><small>${open ? q.title : `${q.renown} renown`}</small></button>`; }).join('')}</div>
      <div class="about"><p>${w.about} <b>${w.gift}</b></p><p>${sign('star')} <b>${w.power.name}.</b> ${w.power.text}</p></div>`; }
  private hards(on: number) { return `<div class="hards">${HARD.map((h, i) => `<button class="${on === i ? 'sel' : ''}" data-do="hard:${i}">${h.name}</button>`).join('')}</div>`; }

  /** Finding a friend, and getting ready together. */
  lobby(o: Lobby, join: string) {
    const f = o.friend, who = f ? esc(f.name) : 'your friend', bad = o.trouble ? `<p class="bad">${o.trouble}</p>` : '', back = (text = 'Back') => btn('leavelobby', text, 'alt'), other = o.run?.seats[1 - o.seat]; let body = '';
    if (o.stage === 'none') body = `${other ? `<button class="again" data-do="rejoin">${wardenPic(other.warden)}<span><b class="disp">Carry on</b><small>With ${esc(other.name || 'your friend')}, ${stamp(o.run!)}</small></span></button>` : ''}
      <label class="who">Your name <input maxlength="14" placeholder="Your friend sees this" data-set="name" spellcheck="false" autocomplete="off" value="${esc(save.name)}" /></label>${this.wardens()}${bad}
      <div class="ways"><div><b class="disp">Start one</b><small>You get a code to send.</small>${btn('open', 'Get a code')}</div><div><b class="disp">Join one</b><small>Somebody sent you a code.</small><span class="codes"><input maxlength="5" placeholder="Code" aria-label="Your friend’s code" data-set="join" spellcheck="false" autocomplete="off" value="${esc(join)}" />${btn('join', 'Join', 'small')}</span></div></div>
      <p class="fine">Your browsers talk to each other directly, so you can each see the other’s internet address. Play with people you know.</p><div class="row">${back()}</div>`;
    else if (o.stage === 'open') body = `${bad}<div class="room"><small>Your code</small><b class="big code">${o.code}</b>${btn('invite', 'Copy a link', 'alt small')}</div><p>Send it to a friend, and keep this page open. They click the link, or choose <b>With a friend</b> on the title screen and type it in.</p><p class="wait">Waiting for them</p><div class="row">${back('Never mind')}</div>`;
    else if (o.stage === 'met' && f) body = `<div class="pair"><div>${wardenPic(save.warden)}<b>${esc(save.name || 'You')}</b><small>${wardenOf(save.warden).name}</small></div><i class="disp">and</i><div>${wardenPic(f.warden)}<b>${who}</b><small>${wardenOf(f.warden).name}</small></div></div>${this.wardens()}
      ${o.leads ? `${this.hards(o.hard)}<p class="hardwhat">${HARD[o.hard].text}</p><div class="row">${btn('start', 'Begin', '', !o.here)}${back('Leave')}${o.here ? '' : `<small>${who} is still looking at the last run.</small>`}</div>` : `<p class="wait">${who} chose <b>${HARD[o.hard].name}</b>, and decides when to begin</p><div class="row">${back('Leave')}</div>`}`;
    else body = `<p class="wait">${o.stage === 'joining' ? `Knocking on ${o.code}` : 'Getting a code'}</p><div class="row">${back('Never mind')}</div>`;
    this.show(`lobby.${o.stage}`, `<div class="in lobby${other && o.stage === 'none' ? ' more' : ''}"><h1 class="logo"><span>Two at</span><span>the hearth</span></h1><p class="lead">One village, two wardens. You each have your own cards and coins, and share the fire.</p>${body}</div>`, 'title');
  }

  /** A run is about to be thrown away. */
  ask(text: string, yes: string, act: string) { this.show('ask', `<div class="sheet panel narrow"><h2>${text}</h2><div class="row">${btn(act, yes)}${btn('back', 'Never mind', 'alt')}</div></div>`); }

  /** `code` is the one a friend can come back with. */
  menu(w: World, code: string) { this.show('menu', `<div class="sheet panel narrow"><h2>${code ? 'Menu' : 'Paused'}</h2>${this.sliders()}<div class="row tall">${btn('back', 'Carry on')}${btn('how', 'How to play', 'alt')}${btn('title', 'Save and leave', 'alt')}${btn('giveup', 'Give up this run', 'alt')}</div><p class="fine">${code ? `If either of you leaves, a bot plays for them until they are back. The code is <b class="code">${code}</b>` : `Run code <b class="code">${codeOf(w)}</b>`}<br><small>Version ${version}</small></p></div>`); }
  options() { this.show('options', `<div class="sheet panel narrow"><h2>Settings</h2>${this.sliders()}<div class="row">${btn('back', 'Done')}${btn('tips', 'Show the tips again', 'alt')}</div></div>`); }
  private sliders() { return `<div class="sliders"><label>Music<input type="range" min="0" max="1" step="0.05" value="${settings.music}" data-set="music" /></label><label>Sounds<input type="range" min="0" max="1" step="0.05" value="${settings.sfx}" data-set="sfx" /></label><label class="tick"><input type="checkbox" data-set="shake"${settings.shake ? ' checked' : ''} />Shake the screen on big hits</label></div>`; }

  how() {
    const kb = (k: string) => `<kbd>${k}</kbd>`;
    this.show('how', `<div class="sheet panel"><h2>How to play</h2><div class="how">
      <div>${pic('folk', 'guard')}<p><b>By day,</b> spend embers to put folk and works on the map. There is no clock. The orange arrows are the way tonight’s monsters will walk.</p></div>
      <div>${pic('foe', 'wolf')}<p><b>By night,</b> everybody fights on their own. Each of your folk can only keep so many monsters busy ${sign('hold')}, and the rest walk on to the fire. You can still play calls, use your warden’s power, pause, and speed things up.</p></div>
      <div>${pic('icon', 'heal')}<p><b>The hearth</b> is what you are protecting. If it goes out, the run is over. Hold it for ${NIGHTS} nights and you win. Bosses come on nights 5, 10 and 15.</p></div>
      <div>${pic('icon', 'forge')}<p><b>Combining cards.</b> Drop a card onto the same card on the map to make it stronger, up to three stars. Once you have one with three, any more copies are spare: drop them on it to trade them in for coins.</p></div>
      <div>${pic('folk', 'archer')}<p><b>The bench.</b> By day, drag folk you cannot use yet to the bench. They wait there for free, for as long as you like, and combine there too.</p></div>
      <div>${pic('icon', 'card')}<p><b>Changing your mind.</b> By day, drop a card on one of your folk to swap them, or drag them down to your cards to take them back. Folk who fall go to your discard pile too, so you never lose a card. To be rid of one for good, part with it at the trader.</p></div>
      <div>${pic('icon', 'rally')}<p><b>Bonds.</b> Two or four different folk of the same kind out at once make each other better. See the list on the left.</p></div>
      <div>${pic('icon', 'coins')}<p><b>Dawn.</b> Pick a card, spend coins with the trader, then choose what comes next. Harder nights pay better.</p></div>
      <div>${pic('folk', 'hedge')}<p><b>With a friend.</b> You each have a deck, and share the fire. Play a card onto your friend’s match and theirs gets stronger. The night starts when you are both ready.</p></div></div>
      <p class="keys">${kb('1')}–${kb('9')} pick up a card ${kb('R')} turn it ${kb('X')} take one back ${kb('B')} to the bench ${kb('Space')} light the night, or pause ${kb('F')} power ${kb('G')} fuse ${kb('W')}${kb('A')}${kb('S')}${kb('D')} look around ${kb('Q')}${kb('E')} turn the map ${kb('Esc')} menu</p><div class="row">${btn('back', 'Got it')}</div></div>`);
  }

  pile(w: World, which: 'draw' | 'discard' | 'all') {
    const p = myself(w), list = [...(which === 'draw' ? p.draw : which === 'discard' ? p.discard : allCards(w, mySeat()))].sort(byName);
    this.show('pile', `<div class="sheet panel wide"><h2>${which === 'draw' ? 'Draw pile' : which === 'discard' ? 'Discard pile' : 'All your cards'}</h2><div class="grid">${list.map((c) => cardFace(c.k, c.r)).join('') || '<p>Empty.</p>'}</div><div class="row">${btn('back', 'Close')}<small>${which === 'draw' ? 'In no particular order.' : 'To lose a card for good, part with it at the trader, who comes after every third night.'}</small></div></div>`);
  }

  /** Everything between one night and the next day. */
  dawn(w: World, tally: Tally, sub: Sub, peek: boolean) {
    const p = myself(w), s = mySide(w), todo = p.todo[0]; let top = `<header><h2>${this.heading(w, todo, sub)}</h2><div class="tally">${this.tally(tally)}<span>${pic('icon', 'coins')}${p.coins}</span><span>${pic('icon', 'heal')}${Math.ceil(s.hearth)}/${s.hearthMax}</span></div></header>`;
    if (peek) { this.show('peek', btn('peek', 'Back to choosing'), 'peek'); return; }
    const f = myFriend(w), name = esc(friendName(w)); if (f) top = top.replace('</header>', `<p class="matesay">${this.doing(w, f, name)}</p></header>`);
    const foot = (more = '') => `<footer>${more}${btn('peek', 'Look at the village', 'alt')}${btn('deck', `Your cards (${allCards(w, mySeat()).length})`, 'alt')}</footer>`;
    let body = '';
    if (!todo) body = `<div class="threats n${s.options.length}">${s.options.map((t, i) => this.threat(t, i, w)).join('')}</div>${foot()}`;
    else if (todo.k === 'card') body = `<div class="offer">${todo.cards.map((c, i) => cardFace(c.k, c.r, { cls: 'big', attrs: `data-do="pick:${i}" data-own="${this.owned(w, c.k)}"${this.topped(w, c)}`, foot: this.owned(w, c.k) ? `<em class="own">You have ${this.owned(w, c.k)}</em>` : '' })).join('')}</div>${foot(btn('pick:-1', `Take 2 coins instead`, 'alt'))}`;
    else if (todo.k === 'charm') body = `<div class="offer">${todo.charms.map((k, i) => `<button class="charm" data-do="pick:${i}">${pic('icon', k)}<b>${charmOf(k).name}</b><p>${charmOf(k).text}</p></button>`).join('')}</div>${foot()}`;
    else if (todo.k === 'forge') body = this.choose(w, 'rank', 0) + foot(btn('leave', 'Leave it', 'alt'));
    else if (sub) body = this.choose(w, sub, sub === 'rank' ? rankPrice(w, mySeat()) : dropPrice(w, mySeat())) + foot(btn('sub:', 'Back to the trader', 'alt'));
    else body = `<div class="shop"><div class="goods">${todo.stock.map((q, i) => (q.sort === 'card' ? cardFace(q.k, q.r, { cls: q.sold ? 'sold' : p.coins < q.price ? 'poor' : '', attrs: q.sold ? 'disabled' : `data-do="buy:${i}"${this.topped(w, q)}`, foot: q.sold ? '<em class="price">Sold</em>' : `<em class="price">${coin(q.price)}</em>` }) : '')).join('')}</div>
      <div class="side">${todo.stock.map((q, i) => (q.sort === 'charm' ? `<button class="charm row${q.sold ? ' sold' : p.coins < q.price ? ' poor' : ''}" ${q.sold ? 'disabled' : `data-do="buy:${i}"`}>${pic('icon', q.k)}<span><b>${charmOf(q.k).name}</b><p>${charmOf(q.k).text}</p></span><em class="price">${q.sold ? 'Sold' : coin(q.price)}</em></button>` : '')).join('')}
      <button class="charm row${todo.ranked ? ' sold' : p.coins < rankPrice(w, mySeat()) ? ' poor' : ''}" ${todo.ranked ? 'disabled' : 'data-do="sub:rank"'}>${pic('icon', 'forge')}<span><b>Better card</b><p>Raise one of your cards by a rank.</p></span><em class="price">${todo.ranked ? 'Done' : coin(rankPrice(w, mySeat()))}</em></button>
      <button class="charm row${todo.dropped ? ' sold' : p.coins < dropPrice(w, mySeat()) ? ' poor' : ''}" ${todo.dropped ? 'disabled' : 'data-do="sub:drop"'}>${pic('icon', 'card')}<span><b>Part with a card</b><p>Take one out of your deck for good.</p></span><em class="price">${todo.dropped ? 'Done' : coin(dropPrice(w, mySeat()))}</em></button></div></div>${foot(btn('leave', 'Say goodbye'))}`;
    this.show('dawn', top + body, 'dawn');
  }
  /** What the friend is up to at dawn, and whether the two agree. */
  private doing(w: World, f: Seat, name: string) {
    const t = f.todo[0], mine = myself(w).vote; if (t) return `${name} ${t.k === 'card' ? 'is picking a card' : t.k === 'charm' ? 'is picking a charm for the village' : t.k === 'forge' ? 'is making a card better' : 'is with the trader'}.`;
    if (myself(w).todo.length) return `${name} is choosing what comes next.`;
    return f.vote < 0 ? (mine < 0 ? 'You both have to choose the same night.' : `Waiting for ${name} to choose.`) : mine < 0 ? `${name} has chosen. Pick the same one to go on.` : `You and ${name} want different nights. One of you has to give in.`;
  }
  /** Says so on a card that would only be a spare. */
  private topped(w: World, c: { k: string; r: number }) { return c.r < 3 && allCards(w, mySeat()).some((q) => q.k === c.k && q.r > 2) ? ' data-say="Yours is rank 3"' : ''; }
  private owned(w: World, k: string) { return allCards(w, mySeat()).filter((c) => c.k === k).length; }
  private heading(w: World, todo: Todo | undefined, sub: Sub) { return !todo ? (bossNight(w.night) ? 'Something new is moving in' : 'What comes next?') : todo.k === 'card' ? (todo.rare ? 'Your prize: a fine card' : 'Pick a card') : todo.k === 'charm' ? 'Your prize: a charm' : todo.k === 'forge' ? 'Your prize: a better card' : sub === 'rank' ? 'Which one gets better?' : sub === 'drop' ? 'Which one goes?' : 'A trader is at the gate'; }
  private tally(t: Tally) { return `${t.kills ? `<span>${sign('sword')}${t.kills} felled</span>` : ''}${t.coins ? `<span>${sign('star')}+${t.coins} coins</span>` : ''}${t.hearth < 0 ? `<span class="bad">${sign('bite')}${t.hearth} hearth</span>` : ''}${t.fell.length ? `<span class="bad" data-tip="say:Fallen:${esc(t.fell.map(nameOf).join(', '))}. Their cards are in your discard pile.">${t.fell.length} fell</span>` : ''}${t.best.length ? `<span class="best"><small>Hit hardest</small>${t.best.map(([k, n]) => `<i data-tip="say:${esc(nameOf(k))}:${n} damage last night.">${photo(k)}${n}</i>`).join('')}</span>` : ''}`; }
  private threat(t: Threat, i: number, w: World) {
    const roads = roadsOf(t), land = landOf(t.land), fresh = t.land !== mySide(w).threat.land, f = myFriend(w), votes = f ? [myself(w).vote === i ? 'You' : '', f.vote === i ? esc(friendName(w)) : ''].filter(Boolean) : [], name = t.boss ? FOES[t.boss].name : fresh ? land.name : t.twist ? TWISTS[t.twist].name : 'A plain night';
    return `<button class="threat${t.boss ? ' boss' : ''} ${t.land}${votes.length ? ' voted' : ''}" data-do="threat:${i}">${votes.length ? `<em class="vote">${votes.join(' and ')}</em>` : ''}<h3 class="disp">${name}${compass(roads)}</h3><p>${fresh ? land.about : t.boss ? FOES[t.boss].about : t.twist ? TWISTS[t.twist].text : 'Nothing out of the ordinary.'}</p>${mobs(t)}<small>From the ${roads.map((g) => ROADS[g]).join(', ').replace(/, ([^,]*)$/, ' and $1')}</small><div class="prize">${pic('icon', t.prize.k)}<span><small>If you hold</small>${prizeText(t.prize)}</span></div></button>`;
  }
  /** Pick one of your own cards. */
  private choose(w: World, act: 'rank' | 'drop', price: number) {
    const out = new Set(mySide(w).placed.map((p) => p.card.id)), sat = new Set(myself(w).bench.map((c) => c.id)), poor = myself(w).coins < price, list = allCards(w, mySeat()).filter((c) => act === 'drop' || (c.r < 3 && canRank(c.k))).sort(byName);
    return `<div class="grid">${list.map((c) => cardFace(c.k, act === 'rank' ? c.r + 1 : c.r, { attrs: `data-do="${act}:${c.id}"${poor ? ' disabled' : ''}`, foot: out.has(c.id) || sat.has(c.id) ? `<em class="own">On the ${out.has(c.id) ? 'map' : 'bench'}</em>` : '' })).join('')}</div>`;
  }

  over(w: World, news: string[], together: boolean) {
    const s = mySide(w), p = myself(w), team = [...allCards(w, mySeat())].sort((a, b) => b.r - a.r || byKind[b.k].rare - byKind[a.k].rare).filter((c, i, l) => l.findIndex((o) => o.k === c.k) === i).slice(0, 7), next = nextUp();
    this.show('over', `<div class="sheet panel ended ${w.won ? 'won' : 'lost'}"><h2>${w.won ? 'The hearth still burns' : 'The hearth went out'}</h2><p>${w.won ? `${w.mode === 'coop' ? `You and ${esc(friendName(w))}` : wardenOf(p.warden).name} held Emberwick for ${NIGHTS} nights. In the morning there was bread.` : `${w.night > 1 ? `Emberwick held for ${w.night - 1} night${w.night === 2 ? '' : 's'}.` : 'It was a short night.'} ${s.threat.boss ? `${FOES[s.threat.boss].name} was too much.` : 'Somebody saved an ember. There is always another try.'}`}</p>
      <div class="team">${team.map((c) => `<span data-tip="card:${c.k}:${c.r}">${photo(c.k)}${c.r > 1 ? `<em>${sign('star').repeat(c.r)}</em>` : ''}</span>`).join('')}</div>
      <dl><dt>Nights held</dt><dd>${w.won ? NIGHTS : w.night - 1}</dd><dt>Monsters felled</dt><dd>${s.kills}</dd><dt>Bosses</dt><dd>${s.bosses}</dd><dt>Cards played</dt><dd>${p.played}</dd><dt>Coins earned</dt><dd>${p.earned}</dd></dl>
      <div class="renown"><b>+${renownOf(w)} renown</b>${news.length ? `<p>New: <b>${news.join('</b>, <b>')}</b>. You may meet them from now on.</p>` : next ? `<p>${next.name} joins in ${next.left} more.</p>` : ''}</div>
      <div class="row">${w.mode === 'coop' ? `${together ? btn('again', 'Another run together') : ''}${btn('title', 'Title', together ? 'alt' : '')}` : `${btn('new', 'Another run')}${btn('title', 'Title', 'alt')}${btn('copy', `Copy run code ${codeOf(w)}`, 'alt')}`}</div></div>`);
  }
}
/** Where a saved run is. */
const stamp = (w: World) => `${w.phase === 'night' ? 'night' : w.phase === 'dawn' ? 'dawn after night' : 'day'} ${w.night}, ${HARD[w.hard].name.toLowerCase()}`;
const byName = (a: Card, b: Card) => byKind[a.k].sort.localeCompare(byKind[b.k].sort) * -1 || byKind[a.k].name.localeCompare(byKind[b.k].name) || b.r - a.r;
