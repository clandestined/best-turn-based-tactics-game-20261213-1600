// units.js — unit classes, their stats, weapons and signature abilities.

export const CLASSES = {
  vanguard: {
    name: 'Vanguard', heroName: 'Mara', role: 'Shieldwall',
    hp: 38, atk: 9, def: 4, move: 4, speed: 5, rangeMin: 1, rangeMax: 1,
    weapon: 'Oathblade', ranged: false,
    ability: { name: 'Bulwark', cooldown: 3, kind: 'self',
      blurb: 'Shield self + adjacent allies for 7 — a wall of light that soaks hits before HP.' },
    colors: { main: '#2e7fb8', trim: '#ffd97a', skin: '#e8b48c' },
  },
  archer: {
    name: 'Archer', heroName: 'Tobin', role: 'Marksman',
    hp: 24, atk: 9, def: 1, move: 5, speed: 8, rangeMin: 2, rangeMax: 3,
    weapon: 'Yew Longbow', ranged: true,
    ability: { name: 'Marking Shot', cooldown: 2, kind: 'enemy', rangeMin: 2, rangeMax: 4,
      blurb: 'Light shot that Marks: the foe takes +4 from every hit for 2 rounds.' },
    colors: { main: '#3f9e57', trim: '#f2e3c2', skin: '#c98a5e' },
  },
  pyromancer: {
    name: 'Pyromancer', heroName: 'Sef', role: 'Cinder Mage',
    hp: 22, atk: 10, def: 1, move: 4, speed: 6, rangeMin: 1, rangeMax: 2,
    weapon: 'Ember Staff', ranged: true,
    ability: { name: 'Cinder Nova', cooldown: 3, kind: 'tile', rangeMin: 1, rangeMax: 3,
      blurb: 'Blast a + of tiles: 7 DMG to everyone there and Burning 3/turn. Friendly fire!' },
    colors: { main: '#c65a2e', trim: '#ffd97a', skin: '#8a5a3b' },
  },
  cleric: {
    name: 'Cleric', heroName: 'Ilsa', role: 'Wayshrine Keeper',
    hp: 26, atk: 7, def: 2, move: 4, speed: 7, rangeMin: 1, rangeMax: 2,
    weapon: 'Dawn Mace', ranged: true,
    ability: { name: 'Mend', cooldown: 2, kind: 'ally', rangeMin: 0, rangeMax: 3,
      blurb: 'Heal an ally 12 and cleanse Burn / Venom / Mark.' },
    colors: { main: '#e8e0cc', trim: '#e8b44a', skin: '#f0c8a0' },
  },
  lancer: {
    name: 'Lancer', heroName: 'Piotr', role: 'Banner Bearer',
    hp: 30, atk: 10, def: 2, move: 6, speed: 9, rangeMin: 1, rangeMax: 1,
    weapon: 'Banner Spear', ranged: false,
    ability: { name: 'Skewer', cooldown: 2, kind: 'enemy', rangeMin: 1, rangeMax: 1,
      blurb: 'Spear through the target into the unit behind it for 70% DMG.' },
    colors: { main: '#7a5fb8', trim: '#39c2d7', skin: '#d9a06b' },
  },
  // --- the Ashen Host (enemy force) ---
  brute: {
    name: 'Brute', heroName: 'Ghor', role: 'Maul Ogre',
    hp: 32, atk: 10, def: 3, move: 3, speed: 3, rangeMin: 1, rangeMax: 1,
    weapon: 'Split Maul', ranged: false,
    ability: { name: 'Slam', cooldown: 3, kind: 'enemy', rangeMin: 1, rangeMax: 1,
      blurb: 'Heavy hit that knocks the target back 1 tile.' },
    colors: { main: '#8a4a3a', trim: '#d9c9a8', skin: '#9db38a' },
  },
  stinger: {
    name: 'Stinger', heroName: 'Vex', role: 'Knife Runner',
    hp: 19, atk: 7, def: 1, move: 6, speed: 10, rangeMin: 1, rangeMax: 1,
    weapon: 'Twin Knives', ranged: false,
    ability: { name: 'Hamstring', cooldown: 3, kind: 'enemy', rangeMin: 1, rangeMax: 1,
      blurb: 'Cut that slows the target: -2 Move next round.' },
    colors: { main: '#4a4a5e', trim: '#e0524d', skin: '#c9b8a8' },
  },
  hexer: {
    name: 'Hexer', heroName: 'Morvain', role: 'Venom Witch',
    hp: 18, atk: 7, def: 1, move: 4, speed: 6, rangeMin: 2, rangeMax: 3,
    weapon: 'Venom Darts', ranged: true,
    ability: { name: 'Venom Hex', cooldown: 3, kind: 'enemy', rangeMin: 2, rangeMax: 3,
      blurb: 'Poisons the target: 3 DMG at the start of its turns.' },
    colors: { main: '#5e3a6e', trim: '#9ee26e', skin: '#b8c9a8' },
  },
  shaman: {
    name: 'Shaman', heroName: 'Ulda', role: 'Bone Mender',
    hp: 21, atk: 6, def: 2, move: 4, speed: 5, rangeMin: 1, rangeMax: 2,
    weapon: 'Bone Staff', ranged: true,
    ability: { name: 'Bone Mend', cooldown: 2, kind: 'ally', rangeMin: 0, rangeMax: 3,
      blurb: 'Heal an ally 10.' },
    colors: { main: '#6e5a3a', trim: '#e8e0cc', skin: '#a87a52' },
  },
  warlord: {
    name: 'Warlord', heroName: 'Kargath', role: 'Ashen Warlord',
    hp: 46, atk: 11, def: 4, move: 4, speed: 6, rangeMin: 1, rangeMax: 1,
    weapon: 'Ashen Greatsword', ranged: false,
    ability: { name: 'Cleave', cooldown: 3, kind: 'self',
      blurb: 'Strike every adjacent foe at once.' },
    colors: { main: '#3a3a44', trim: '#e0524d', skin: '#c98a6b' },
  },
};

let nextId = 1;

export function makeUnit(classId, side, x, y, nameOverride) {
  const c = CLASSES[classId];
  return {
    id: nextId++,
    classId,
    name: nameOverride || c.heroName,
    side, // 'hero' | 'enemy'
    x, y,
    hp: c.hp, maxHp: c.hp,
    atkBonus: 0,
    cooldown: 0,
    shield: 0,
    moved: false,
    movedTiles: 0,
    acted: false,
    alive: true,
    facing: side === 'hero' ? 1 : -1,
    // status timers, in rounds
    burn: 0, venom: 0, marked: 0, slowed: 0,
    intent: null, // enemy AI: name of the hero it means to hunt
    flash: 0, // hit-flash timer for rendering
    bobSeed: (nextId * 37) % 100,
  };
}

export function classOf(unit) {
  return CLASSES[unit.classId];
}

export function effectiveMove(unit) {
  const base = classOf(unit).move;
  return unit.slowed > 0 ? Math.max(2, base - 2) : base;
}
