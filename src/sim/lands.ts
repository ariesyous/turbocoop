/** Where the dark comes in from. The first five nights are the valley's own trouble. After that something further off is moving in. */
export interface Land {
  k: string; name: string; about: string; /** 1 to 3: which third of the run. */ act: number;
  /** Monsters, from the smallest to the largest. */
  mobs: string[]; bosses: string[]; /** The quick ones that try another way in. */ sneak: string;
  /** Ground, patches on it, trunks, leaves and rocks. */
  ground: number; patch: number; trunk: number; leaf: number[]; rock: number; pond: number;
  tree: 'pine' | 'thorn' | 'willow' | 'snowpine' | 'charred' | 'dead';
  /** Haze and light by day. */
  fog: [number, number, number]; tint: [number, number, number]; /** What drifts in the air. */ mote: number;
}
export const LANDS: Land[] = [
  { k: 'valley', name: 'The Valley', about: 'Wolves, bandits and the restless dead.', act: 1, mobs: ['wolf', 'bowman', 'bandit', 'dire', 'hollow'], bosses: ['greyjaw', 'chief', 'king'], sneak: 'wolf',
    ground: 0x86a656, patch: 0x7a9a4e, trunk: 0x6a4630, leaf: [0x3f7a45, 0x4f8a4a, 0x5f944a], rock: 0x9a9aa4, pond: 0x3f9ab0, tree: 'pine', fog: [0.80, 0.90, 0.90], tint: [1, 1, 1], mote: 0xfff2b0 },
  { k: 'thorn', name: 'The Thornwood', about: 'Old trees strung with silk. Spiders climb over walls and run for the fire, and tuskers charge.', act: 2, mobs: ['spider', 'dire', 'boar'], bosses: ['broodmother'], sneak: 'spider',
    ground: 0x5a7d48, patch: 0x4a6b3c, trunk: 0x3e2c28, leaf: [0x2b4f36, 0x3b6238, 0x52633a], rock: 0x6c7068, pond: 0x35706a, tree: 'thorn', fog: [0.55, 0.68, 0.55], tint: [0.94, 1.02, 0.92], mote: 0xd6f08a },
  { k: 'mire', name: 'Mirefen', about: 'Black water rising. Boglings are hard to shift, and toads spit from afar.', act: 2, mobs: ['bandit', 'spitter', 'bogling'], bosses: ['miremother'], sneak: 'wolf',
    ground: 0x6f7d50, patch: 0x5d6b47, trunk: 0x514636, leaf: [0x6d8a4c, 0x7f8f52, 0x5a7a50], rock: 0x6f756a, pond: 0x3f5a52, tree: 'willow', fog: [0.62, 0.70, 0.62], tint: [0.94, 1, 0.92], mote: 0xbfe8c0 },
  { k: 'frost', name: 'Frostreach', about: 'Snow on the wind. Everything out of it bites cold and slows your folk.', act: 2, mobs: ['frostwolf', 'wisp', 'yeti'], bosses: ['giant'], sneak: 'frostwolf',
    ground: 0xd3dfe9, patch: 0xc3d3e4, trunk: 0x4f3c34, leaf: [0x3f6a68, 0x537f7a, 0xe6eef4], rock: 0x8b95a8, pond: 0x8fc4de, tree: 'snowpine', fog: [0.82, 0.88, 0.96], tint: [0.95, 0.98, 1.05], mote: 0xffffff },
  { k: 'cinder', name: 'The Cinder Waste', about: 'Ash falls like snow. Imps burn your works from a distance.', act: 3, mobs: ['imp', 'dire', 'ashen'], bosses: ['drake'], sneak: 'dire',
    ground: 0x675458, patch: 0x574449, trunk: 0x24181c, leaf: [0x2e2026, 0x3a262a, 0xd8622a], rock: 0x3a3440, pond: 0xd8622a, tree: 'charred', fog: [0.62, 0.38, 0.32], tint: [1.08, 0.92, 0.86], mote: 0xff8a3a },
  { k: 'barrow', name: 'The Barrowlands', about: 'The graves are open. Shades drift over walls, and the guards shrug off arrows.', act: 3, mobs: ['hollow', 'shade', 'revenant'], bosses: ['regent'], sneak: 'dire',
    ground: 0x7c7a86, patch: 0x6b6a72, trunk: 0x6a6470, leaf: [0x8a8494, 0x6f6a80, 0x9a94a4], rock: 0x9a9aa8, pond: 0x4a4668, tree: 'dead', fog: [0.52, 0.48, 0.66], tint: [0.92, 0.90, 1.04], mote: 0xb48aff },
];
export const landOf = (k: string) => LANDS.find((l) => l.k === k)!;
