/** Who you are this run: what you start with, what you are good at, and what you can do once a night. */
export interface Warden { k: string; name: string; title: string; about: string; /** Always on. */ gift: string; power: { name: string; text: string }; deck: string[]; /** Renown it takes to unlock. */ renown: number }
export const WARDENS: Warden[] = [
  { k: 'captain', name: 'Captain Harrow', title: 'The Captain', about: 'Walls, guards and a loud voice.', gift: 'Works have 25% more health.', renown: 0,
    power: { name: 'Hold the Line', text: 'Everyone gets a ward of 45 and nearby monsters are thrown back.' },
    deck: ['guard', 'guard', 'guard', 'archer', 'archer', 'palisade', 'palisade', 'spikes', 'firebomb', 'mend'] },
  { k: 'witch', name: 'Old Maren', title: 'The Hedge Witch', about: 'Herbs, wolves and other things from the wood.', gift: 'The first of your folk to fall each night gets up again at half health.', renown: 14,
    power: { name: 'Hearthlight', text: 'Heals all your folk by half and holds monsters near the hearth for 3 seconds.' },
    deck: ['guard', 'guard', 'wolf', 'wolf', 'healer', 'archer', 'archer', 'roots', 'mend', 'firebomb'] },
  { k: 'outlaw', name: 'Red Kestrel', title: 'The Outlaw', about: 'Hired knives, dirty tricks and a full purse.', gift: 'Starts with 6 more coins, and traders charge a quarter less.', renown: 32,
    power: { name: 'Knives Out', text: 'All your folk hit twice as hard for 7 seconds.' },
    deck: ['bandit', 'bandit', 'guard', 'poacher', 'archer', 'scarecrow', 'spikes', 'trick', 'firebomb', 'barter'] },
];
export const wardenOf = (k: string) => WARDENS.find((w) => w.k === k) ?? WARDENS[0];
