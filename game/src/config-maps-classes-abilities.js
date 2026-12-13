// Ashfall Command — every map, class, ability and terrain rule in one data file.
// 3 campaign maps, 5 hero classes, 5 enemy types, 10 hero abilities, 6 terrains.

export const GRID_W = 12;
export const GRID_H = 9;
export const TILE = 68;
export const BOARD_X = 24;
export const BOARD_Y = 86;

export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, cover: 0, color: '#5d7d43', dark: '#4c6836', note: 'open ground' },
  'T': { name: 'Pine Cover', cost: 2, cover: 25, color: '#3e5f3a', dark: '#2f4c2d', note: '-25% to be hit' },
  '^': { name: 'High Ridge', cost: 2, cover: 10, color: '#8a7a52', dark: '#71623f', note: '+10% hit, +2 dmg from above' },
  '~': { name: 'River', cost: 3, cover: 0, color: '#2e6f8e', dark: '#245a75', note: 'slow crossing, no cover' },
  '#': { name: 'Ruin Wall', cost: 99, cover: 0, color: '#6b6259', dark: '#524a42', note: 'blocks move + sight' },
  '*': { name: 'Ember Vent', cost: 1, cover: 0, color: '#7a3b26', dark: '#5e2c1c', note: '4 burn dmg at turn end' },
};

export const ABILITIES = {
  shieldBash: { name: 'Shield Bash', icon: 'SB', range: 1, dmg: [5, 8], push: 2, cd: 2, desc: 'Push target 2 tiles. Push into vent/river/wall for +4.' },
  bulwarkGuard: { name: 'Bulwark Guard', icon: 'BG', range: 0, self: true, shield: 10, cd: 3, desc: '+10 shield and overwatch until next turn.' },
  piercingShot: { name: 'Piercing Shot', icon: 'PS', range: 6, dmg: [8, 11], ignoreCover: true, cd: 2, desc: 'Ignores pine cover completely.' },
  pinningShot: { name: 'Pinning Shot', icon: 'PN', range: 5, dmg: [4, 6], root: true, cd: 3, desc: 'Roots target: it cannot move next turn.' },
  emberNova: { name: 'Ember Nova', icon: 'EN', range: 4, dmg: [6, 9], aoe: 1, burn: 3, cd: 3, desc: 'Blast a 3x3 area and set it burning.' },
  ignite: { name: 'Ignite', icon: 'IG', range: 4, dmg: [3, 5], burn: 4, cd: 2, desc: 'Burns for 4 dmg for 2 turns.' },
  mend: { name: 'Mend', icon: 'MD', range: 4, heal: 12, ally: true, cd: 2, desc: 'Restore 12 HP to an ally.' },
  aegis: { name: 'Aegis Shield', icon: 'AE', range: 4, shield: 12, ally: true, cd: 3, desc: 'Give an ally a 12-point shield.' },
  dashStrike: { name: 'Dash Strike', icon: 'DS', range: 3, dmg: [8, 12], dash: true, crit: 30, cd: 2, desc: 'Dash to the target, strike with +30% crit.' },
  smokeVeil: { name: 'Smoke Veil', icon: 'SV', range: 0, self: true, evade: 35, cd: 3, desc: '+35% evasion until next turn.' },
};

export const HERO_CLASSES = {
  vanguard: { name: 'Vanguard', hero: 'Kael', hp: 36, move: 4, range: 1, dmg: [9, 13], speed: 5, color: '#e8b13c', cloak: '#8a5a1d', shape: 'shield', abilities: ['shieldBash', 'bulwarkGuard'], blurb: 'Front line. Pushes enemies into hazards.' },
  ranger: { name: 'Ranger', hero: 'Mira', hp: 25, move: 4, range: 5, dmg: [7, 11], speed: 8, color: '#57c785', cloak: '#24543a', shape: 'hood', abilities: ['piercingShot', 'pinningShot'], blurb: 'Long bow. Deletes cover, roots chargers.' },
  pyromancer: { name: 'Pyromancer', hero: 'Sora', hp: 23, move: 3, range: 4, dmg: [6, 10], speed: 6, color: '#f0653a', cloak: '#6e2413', shape: 'hat', abilities: ['emberNova', 'ignite'], blurb: 'Area fire. Burns packed enemy lines.' },
  warden: { name: 'Warden', hero: 'Ilan', hp: 27, move: 4, range: 3, dmg: [5, 8], speed: 7, color: '#5ab0e8', cloak: '#1d4a6e', shape: 'staff', abilities: ['mend', 'aegis'], blurb: 'Healer. Shields the unit the enemy wants.' },
  skirmisher: { name: 'Skirmisher', hero: 'Fen', hp: 27, move: 6, range: 1, dmg: [8, 12], speed: 10, color: '#b07fe8', cloak: '#4a2a6e', shape: 'daggers', abilities: ['dashStrike', 'smokeVeil'], blurb: 'Flanker. Crits from behind, vanishes in smoke.' },
};

export const ENEMY_TYPES = {
  brute: { name: 'Ash Brute', hp: 32, move: 3, range: 1, dmg: [8, 12], speed: 4, color: '#c94f4f', shape: 'horns', blurb: 'Slow, hits like a falling gate.' },
  stinger: { name: 'Cinder Stinger', hp: 19, move: 6, range: 1, dmg: [6, 10], speed: 11, color: '#e87ab0', shape: 'wings', blurb: 'Fast flanker, hunts your back line.' },
  hexer: { name: 'Hexer', hp: 21, move: 3, range: 4, dmg: [6, 10], speed: 7, color: '#7a5ae8', shape: 'orb', blurb: 'Curses: -20% hit for 2 turns.' },
  bulwark: { name: 'Bulwark', hp: 44, move: 2, range: 2, dmg: [6, 9], speed: 3, color: '#9aa3ad', shape: 'tower', blurb: 'Armored wall. Shield aura for allies.' },
  tyrant: { name: 'Ash Tyrant', hp: 74, move: 3, range: 3, dmg: [10, 15], speed: 6, color: '#ffcf3f', shape: 'crown', boss: true, blurb: 'Boss. Telegraphed slam, summons stingers.' },
};

// Terrain rows are 12 wide, 9 tall. Heroes deploy left, enemies right.
export const MAPS = [
  {
    name: 'Map 1 · Ember Ford',
    goal: 'Defeat all 5 enemies. Cross the river, use pine cover.',
    rows: [
      '....T...T...',
      '..T...~...#.',
      '....T.~..T..',
      '.^....~.....',
      '.^^...~..*..',
      '....T.~.....',
      '..#...~..T..',
      '....T.~...#.',
      '....T...T...',
    ],
    heroes: [['vanguard', 1, 4], ['ranger', 0, 2], ['pyromancer', 0, 6], ['warden', 1, 6], ['skirmisher', 1, 2]],
    enemies: [['brute', 9, 4], ['stinger', 10, 1], ['hexer', 10, 7], ['brute', 8, 6], ['stinger', 9, 2]],
  },
  {
    name: 'Map 2 · Ruined Causeway',
    goal: 'Defeat all 6 enemies. Ridge archers, vent pushes, ruin sight-lines.',
    rows: [
      '..T......T..',
      '.^^..#..T...',
      '.^^..#......',
      '...T.#..*...',
      '..........T.',
      '...*.#..T...',
      '......#..^^.',
      '..T...#..^^.',
      '....T....T..',
    ],
    heroes: [['vanguard', 2, 4], ['ranger', 1, 1], ['pyromancer', 0, 7], ['warden', 1, 5], ['skirmisher', 2, 7]],
    enemies: [['bulwark', 8, 4], ['hexer', 10, 2], ['stinger', 9, 7], ['brute', 7, 3], ['hexer', 11, 5], ['stinger', 10, 0]],
  },
  {
    name: 'Map 3 · Throne of Cinders',
    goal: 'Kill the Ash Tyrant and his guard. Watch the slam telegraph.',
    rows: [
      'T...*....T..',
      '..^^....^^..',
      '..^^..#.....',
      '....T.#..T..',
      '.*....#..*..',
      '....T.#.....',
      '..^^....^^..',
      '..^^..#..T..',
      'T...*....T..',
    ],
    heroes: [['vanguard', 1, 4], ['ranger', 0, 1], ['pyromancer', 0, 7], ['warden', 1, 6], ['skirmisher', 2, 3]],
    enemies: [['tyrant', 9, 4], ['bulwark', 8, 3], ['bulwark', 8, 5], ['hexer', 10, 1], ['hexer', 10, 7], ['stinger', 7, 0], ['stinger', 7, 8]],
  },
];
