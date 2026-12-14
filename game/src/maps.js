// maps.js — the three campaign maps: terrain grids, rosters and objectives.
// Terrain legend: . meadow  F thornwood  H high ground  R ruins  ~ river
//                 B bridge  E ember crack  S wayshrine  # keep wall

export const MAPS = [
  {
    name: 'Map 1 · Ember Ford',
    objective: 'Defeat the Ashen raiders holding the ford',
    brief: 'The river splits the field. Cross at the bridge, hold the high bank, and mind the hexer on the far shore.',
    grid: [
      '..F.~..F..',
      '.H..~.F...',
      '....~..R..',
      '.F..B...F.',
      '....B.H...',
      '..R.~.....',
      '.F..~..F..',
      '....~..E..',
    ],
    heroes: [
      ['vanguard', 1, 3], ['lancer', 1, 4], ['archer', 0, 2],
      ['pyromancer', 0, 5], ['cleric', 1, 6],
    ],
    enemies: [
      ['brute', 6, 3, 'Ghor'], ['stinger', 7, 4, 'Vex'], ['hexer', 8, 2, 'Morvain'],
      ['stinger', 6, 5, 'Nyx'], ['brute', 8, 6, 'Brakk'],
    ],
  },
  {
    name: 'Map 2 · Thornwood Ambush',
    objective: 'Break the ambush — defeat every foe',
    brief: 'Thornwood cover blunts arrows both ways. Mark a target, burn the thicket line, and do not let the shaman undo your work.',
    grid: [
      '.FF...FF..',
      '.F..R...F.',
      '..F....H..',
      '....EE....',
      '.H..EE..R.',
      '...F..F...',
      '.R...F..F.',
      '..F.S...F.',
    ],
    heroes: [
      ['vanguard', 2, 3], ['lancer', 2, 4], ['archer', 1, 2],
      ['pyromancer', 1, 5], ['cleric', 2, 6],
    ],
    enemies: [
      ['stinger', 6, 2, 'Vex'], ['brute', 7, 3, 'Ghor'], ['hexer', 8, 1, 'Morvain'],
      ['shaman', 8, 4, 'Ulda'], ['stinger', 6, 5, 'Nyx'], ['brute', 7, 6, 'Brakk'],
    ],
  },
  {
    name: 'Map 3 · The Ashen Keep',
    objective: 'Slay Warlord Kargath and his guard',
    brief: 'Walls funnel you into the courtyard. Kargath cleaves everyone beside him — flank him, mark him, and finish him together.',
    grid: [
      '..#....#..',
      '.F#..R.#..',
      '..#....#F.',
      '....EE....',
      '.H..EE..H.',
      '..#....#..',
      '.R#..S.#..',
      '..#....#..',
    ],
    heroes: [
      ['vanguard', 1, 3], ['lancer', 1, 4], ['archer', 0, 2],
      ['pyromancer', 0, 5], ['cleric', 1, 6],
    ],
    enemies: [
      ['warlord', 7, 3, 'Kargath'], ['brute', 6, 4, 'Ghor'], ['hexer', 8, 2, 'Morvain'],
      ['shaman', 8, 5, 'Ulda'], ['stinger', 6, 2, 'Vex'], ['stinger', 6, 5, 'Nyx'],
    ],
  },
];
