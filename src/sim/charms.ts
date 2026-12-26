/** Things that hang by the hearth and bend the rules for the rest of the run. What each one does is found by searching for its name. */
import type { Side } from './types';

export interface Charm { k: string; name: string; text: string }
export const CHARMS: Charm[] = [
  { k: 'whetstone', name: 'Whetstone', text: 'Your folk hit 12% harder.' },
  { k: 'cloaks', name: 'Thick Cloaks', text: 'Your folk have 18% more health.' },
  { k: 'quiver', name: 'Spare Quiver', text: 'Folk who fight from afar reach 1 hex further.' },
  { k: 'nails', name: 'Iron Nails', text: 'Works have 40% more health.' },
  { k: 'salt', name: 'Salt Circle', text: 'Monsters within 2 hexes of the hearth burn for 10 a second.' },
  { k: 'purse', name: 'Lucky Purse', text: '3 more coins every dawn.' },
  { k: 'whistle', name: 'Wolf Whistle', text: 'Two wolves join you every night.' },
  { k: 'table', name: 'Long Table', text: 'Room for one more of your folk.' },
  { k: 'stew', name: 'Heavy Stew', text: 'Your folk heal 2% of their health a second.' },
  { k: 'tinderbox', name: 'Tinderbox', text: 'The first call you play each night costs nothing.' },
  { k: 'satchel', name: 'Satchel', text: 'Draw one more card each day.' },
  { k: 'thorns', name: 'Thorned Walls', text: 'Monsters take 9 damage whenever they hit a work.' },
  { k: 'echo', name: 'Echo Stone', text: 'The rings of your calls are 30% wider.' },
  { k: 'drum', name: 'War Drum', text: 'Your folk strike 40% faster for the first 10 seconds of a night.' },
  { k: 'coal', name: 'Everburning Coal', text: '2 more embers at dusk.' },
  { k: 'bounty', name: 'Bounty Board', text: 'Marked monsters and bosses pay triple.' },
  { k: 'iron', name: 'Cold Iron', text: 'Monsters move 10% slower.' },
  { k: 'stone', name: 'Second Hearthstone', text: 'The hearth can hold 15 more health, and gets it now.' },
  { k: 'oldmap', name: 'Old Map', text: 'Choose from 4 cards at dawn instead of 3.' },
  { k: 'grave', name: 'Gravekeeper’s Bell', text: 'When one of your folk falls, monsters near take 50 damage.' },
];
export const charmOf = (k: string) => CHARMS.find((c) => c.k === k)!;
export const has = (s: Side, k: string) => s.charms.includes(k);
