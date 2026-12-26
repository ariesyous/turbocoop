/** Every monster: what it is, what it does, and what it is worth. */
export interface Foe {
  name: string; hp: number; dmg: number; /** Seconds between blows. */ every: number; speed: number;
  /** What it takes out of the hearth if it gets there. */
  bite: number;
  /** Its share of a night's budget. */
  cost: number;
  wide: number; /** One line for the player. */ about: string;
  /** Throws from this many metres away. */
  range?: number; /** Its shots burst this wide. */ splash?: number;
  /** Walls and works mean nothing to it. */
  over?: 'fly' | 'climb';
  /** Its blows hit everybody within this many metres. */
  slams?: number;
  /** First blow hits harder and stuns. */
  charges?: boolean; chills?: boolean; burns?: number;
  /** Damage to works is multiplied by this. */
  wrecks?: number;
  /** Gets up again once. */
  rises?: boolean;
  /** Shrugs off this many blows. */
  shield?: number;
  /** Bursts when it falls. */
  blast?: number;
  /** Heals by what it deals. */
  drains?: boolean;
  boss?: boolean;
}
const f = (name: string, cost: number, hp: number, dmg: number, every: number, speed: number, bite: number, about: string, o: Partial<Foe> = {}): Foe => ({ name, cost, hp, dmg, every, speed, bite, about, wide: 0.4, ...o });

export const FOES: Record<string, Foe> = {
  wolf: f('Wolf', 2, 27, 5, 0.9, 2.9, 1, 'Quick and hungry.'),
  dire: f('Black wolf', 5, 74, 10, 1, 2.9, 3, 'A wolf, only more so.', { wide: 0.5 }),
  bandit: f('Bandit', 4, 52, 8, 1.1, 2, 2, 'Slow to arrive, hard to shift.'),
  bowman: f('Bandit archer', 4, 34, 7, 1.7, 1.9, 2, 'Shoots your folk from a distance.', { range: 7 }),
  hollow: f('Hollow', 6, 80, 12, 1.5, 1.4, 4, 'Falls down, then gets up once more.', { rises: true }),

  boar: f('Tusker', 8, 125, 13, 1.5, 2.5, 4, 'Charges. The first blow stuns.', { charges: true, wide: 0.55 }),
  spider: f('Thorn spider', 5, 58, 9, 0.8, 3, 2, 'Climbs straight over walls and works.', { over: 'climb' }),
  bogling: f('Bogling', 8, 135, 14, 1.4, 1.9, 4, 'Thick skin, long spear.'),
  spitter: f('Mire toad', 8, 90, 12, 2.1, 1.6, 3, 'Spits at a distance and splashes everyone near.', { range: 7, splash: 1.8, wide: 0.55 }),
  frostwolf: f('Rime wolf', 8, 100, 12, 0.9, 3.2, 3, 'Its bite slows.', { chills: true, wide: 0.5 }),
  wisp: f('Frost wraith', 9, 80, 12, 1.9, 1.9, 3, 'Drifts over everything and throws ice.', { range: 7.5, over: 'fly', chills: true }),
  yeti: f('Snow brute', 20, 390, 32, 2.3, 1.5, 8, 'Slams the ground and everybody on it.', { slams: 2.4, wide: 0.75 }),
  imp: f('Cinder imp', 9, 92, 11, 1.6, 2.7, 3, 'Throws fire. Wrecks works.', { range: 5.5, burns: 4, wrecks: 2.5 }),
  ashen: f('Ash knight', 19, 340, 28, 1.7, 1.7, 7, 'Bursts into flame when it falls.', { slams: 1.9, blast: 34, wide: 0.6 }),
  revenant: f('Barrow guard', 21, 380, 30, 1.8, 1.6, 8, 'The first six blows do nothing.', { shield: 6, wide: 0.6 }),
  shade: f('Pale shade', 12, 140, 17, 1.9, 1.9, 4, 'Drifts over walls and heals on what it hurts.', { range: 8, over: 'fly', drains: true }),

  greyjaw: f('Old Greyjaw', 0, 760, 24, 1.2, 2.2, 6, 'Howls for the pack whenever a third of its health is gone.', { boss: true, wide: 0.9 }),
  chief: f('The Bandit Chief', 0, 820, 26, 1.4, 1.7, 6, 'Whistles up more of the crew, and they fight faster while the Chief stands.', { boss: true, wide: 0.8 }),
  king: f('The Hollow King', 0, 860, 28, 1.7, 1.4, 6, 'Raises Hollows out of the ground, again and again.', { boss: true, wide: 0.8, slams: 2 }),
  broodmother: f('The Broodmother', 0, 2300, 32, 1.2, 1.9, 8, 'Webs up your strongest folk and never stops laying.', { boss: true, over: 'climb', wide: 1.1 }),
  miremother: f('Grandmother Mire', 0, 2700, 34, 2, 1.4, 8, 'Heaves poison across the village and heals while nobody hits her.', { boss: true, range: 6.5, splash: 2.4, wide: 1.1 }),
  giant: f('Hrimgar the Hoarfather', 0, 3000, 58, 2.4, 1.4, 9, 'Every step shakes the ground. Smashes works to splinters.', { boss: true, slams: 3.2, wrecks: 4, wide: 1.2 }),
  drake: f('Vyrakka, the Ash Drake', 0, 5200, 46, 1.6, 2, 10, 'Flies over your walls and sets the ground on fire.', { boss: true, over: 'fly', burns: 8, range: 5, splash: 2.2, wide: 1.2 }),
  regent: f('The Pale Regent', 0, 5400, 60, 1.8, 1.5, 10, 'Raises barrow guards, and puts your strongest to sleep.', { boss: true, slams: 2.6, wide: 1 }),
};
export const BOSSES = Object.keys(FOES).filter((k) => FOES[k].boss);
