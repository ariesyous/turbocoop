/** A few words at the right moment, each said once. */
import { save, store } from '../meta';
import { byKind } from '../sim/cards';
import { topCopy } from '../sim/orders';
import { limitOf, folkOut } from '../sim/world';
import type { World } from '../sim/types';
import { mySeat, mySide, myself } from './seat';

interface Tip { k: string; text: string; /** When to say it, and when it has been taken in. */ when: (w: World) => boolean; done: (w: World) => boolean }
const folk = (w: World) => folkOut(w, mySeat()), day = (w: World) => w.phase === 'day', has = (w: World, f: (k: string) => boolean) => myself(w).hand.some((c) => f(c.k)), sort = (k: string) => byKind[k].sort, embers = (w: World) => myself(w).embers;
const TIPS: Tip[] = [
  { k: 'first', text: 'Tonight monsters come down the <b>orange arrows</b>, and they want to put your fire out. <b>Drag a guard onto the arrows</b>, close to the hearth.', when: (w) => day(w) && w.night === 1 && folk(w) === 0, done: (w) => folk(w) > 0 || !day(w) },
  { k: 'second', text: 'Every card costs <b>embers</b>, and you get new ones each day. <b>Put somebody else beside them.</b> Folk fight on their own, and they stay on the map until they fall.', when: (w) => day(w) && w.night === 1 && folk(w) === 1 && embers(w) > 0, done: (w) => folk(w) > 1 || embers(w) === 0 || !day(w) },
  { k: 'save', text: 'Embers you do not spend are there for you <b>at night</b>, when calls like Firebomb and Mend are played. When you are ready, <b>light the night</b>.', when: (w) => day(w) && w.night === 1 && folk(w) > 0, done: (w) => !day(w) },
  { k: 'night', text: 'Your folk know what to do. If things get tight, <b>drag a call onto the fight</b>. One more ember comes in every 11 seconds, and your <b>warden’s power</b> works once a night.', when: (w) => w.phase === 'night' && mySide(w).t > 2.5, done: (w) => w.phase !== 'night' || mySide(w).t > 17 },
  { k: 'rank', text: 'That card is already out there. <b>Drop it on its match</b> to make that one stronger. Three ranks is the limit.', when: (w) => day(w) && myself(w).hand.some((c) => sort(c.k) !== 'call' && mySide(w).placed.some((p) => p.card.k === c.k && p.card.r < 3 && c.k !== 'snare')), done: (w) => !day(w) || mySide(w).placed.some((p) => p.card.r > 1) },
  { k: 'spare', text: 'You already have that one at <b>rank 3</b>, so this copy is a spare. <b>Drop it on the strong one to trade it in for coins.</b> It leaves your deck for good, and you draw what you need more often.', when: (w) => day(w) && myself(w).hand.some((c) => topCopy(w, mySeat(), c)), done: (w) => !day(w) || !myself(w).hand.some((c) => topCopy(w, mySeat(), c)) },
  { k: 'bench', text: 'No use for somebody today? <b>Drag them to the bench</b>, just below. They wait there for free, and two of the same can be combined there too.', when: (w) => day(w) && w.night > 1 && !myself(w).bench.length && myself(w).hand.some((c) => sort(c.k) === 'folk' && (folk(w) >= limitOf(w, mySeat()) || embers(w) < byKind[c.k].cost)), done: (w) => !day(w) || myself(w).bench.length > 0 },
  { k: 'wall', text: '<b>Walls bend the road.</b> While you hold one, the arrows show where the monsters would go instead. Turn it with <b>R</b> or the mouse wheel.', when: (w) => day(w) && w.night > 1 && has(w, (k) => k === 'palisade' || k === 'stonewall'), done: (w) => !day(w) || !has(w, (k) => k === 'palisade' || k === 'stonewall') },
  { k: 'hold', text: 'One of your folk can only keep <b>so many monsters busy</b>. A guard holds three. The rest walk on, and wolves slip past everybody, so <b>keep somebody by the fire</b>.', when: (w) => day(w) && w.night === 3, done: (w) => !day(w) },
  { k: 'move', text: 'New road tonight. Folk already on the map can be <b>dragged somewhere else for free</b>, as often as you like.', when: (w) => day(w) && w.night > 1 && folk(w) > 1, done: (w) => !day(w) },
  { k: 'limit', text: 'The village is full. <b>Drop a card on somebody to swap them</b>, or on its match to make that one stronger. Whoever leaves goes to your discard pile, so you keep the card.', when: (w) => day(w) && folk(w) >= limitOf(w, mySeat()) && has(w, (k) => sort(k) === 'folk'), done: (w) => !day(w) || folk(w) < limitOf(w, mySeat()) },
  { k: 'pair', text: 'You two share <b>one fire</b>. Your friend’s folk have violet rings and count for your bonds, and you can <b>play a card onto their match</b> to make it stronger.', when: (w) => w.mode === 'coop' && day(w) && w.night > 1, done: (w) => !day(w) },
  { k: 'boss', text: '<b>A boss comes tonight.</b> If it reaches the hearth it stays there and keeps biting, so stop it on the way. Save some embers.', when: (w) => day(w) && !!mySide(w).threat.boss, done: (w) => !day(w) },
];

export class Coach {
  private now: Tip | null = null; private t = 0;
  /** What to say right now, if anything. */
  say(w: World, dt: number): string {
    this.t += dt; if (this.now && this.now.done(w) && this.t > 0.4) this.learnt();
    if (!this.now) { this.now = TIPS.find((t) => !save.seen.includes(t.k) && t.when(w) && !t.done(w)) ?? null; this.t = 0; }
    return this.now?.text ?? '';
  }
  learnt() { if (!this.now) return; save.seen.push(this.now.k); store(); this.now = null; }
  static forget() { save.seen = []; store(); }
}
