import type { BrickMaterial } from './types';

export interface ShapeDef {
  id: number; // 1..30
  name: string;
  mainMaterial: BrickMaterial;
  accentMaterial: BrickMaterial;
  /** Exactly 6 rows of 6 chars: # main, @ accent, * core, ? mystery, + extra ball, . empty */
  rows: readonly [string, string, string, string, string, string];
}

export const SIDE_PATTERNS: readonly (readonly number[])[] = [
  [0, 1, 2], // A
  [0, 2, 4], // B
  [1, 2, 3], // C
  [0, 3],    // D
  [2, 3, 4], // E
];

export const SHAPES: readonly ShapeDef[] = [
  {
    id: 1,
    name: 'Heart',
    mainMaterial: 'ruby',
    accentMaterial: 'frost',
    rows: [
      '.#..#.',
      '######',
      '##@@##',
      '######',
      '.####.',
      '..##..',
    ],
  },
  {
    id: 2,
    name: 'Diamond',
    mainMaterial: 'cyan',
    accentMaterial: 'sapphire_crystal',
    rows: [
      '..##..',
      '.####.',
      '##*###',
      '.####.',
      '..##..',
      '...+..',
    ],
  },
  {
    id: 3,
    name: 'Rocket',
    mainMaterial: 'sapphire_crystal',
    accentMaterial: 'ruby',
    rows: [
      '..@@..',
      '.####.',
      '.#??#.',
      '.####.',
      '######',
      '@.++.@',
    ],
  },
  {
    id: 4,
    name: 'Skull',
    mainMaterial: 'sandstone',
    accentMaterial: 'obsidian_armor',
    rows: [
      '.####.',
      '######',
      '#@##@#',
      '##++##',
      '.####.',
      '.#..#.',
    ],
  },
  {
    id: 5,
    name: 'Crown',
    mainMaterial: 'gold',
    accentMaterial: 'ruby',
    rows: [
      '@.@@.@',
      '#.##.#',
      '######',
      '#@??@#',
      '######',
      '..++..',
    ],
  },
  {
    id: 6,
    name: 'Tree',
    mainMaterial: 'emerald',
    accentMaterial: 'sandstone',
    rows: [
      '..##..',
      '.####.',
      '######',
      '..##..',
      '..@@..',
      '..++..',
    ],
  },
  {
    id: 7,
    name: 'Invader',
    mainMaterial: 'jade',
    accentMaterial: 'ruby',
    rows: [
      '.#..#.',
      '..##..',
      '.####.',
      '#@##@#',
      '######',
      '#.++.#',
    ],
  },
  {
    id: 8,
    name: 'Lightning',
    mainMaterial: 'gold',
    accentMaterial: 'cyan',
    rows: [
      '...###',
      '..###.',
      '.####.',
      '..##..',
      '.##...',
      '.#.+..',
    ],
  },
  {
    id: 9,
    name: 'Star',
    mainMaterial: 'gold',
    accentMaterial: 'ruby',
    rows: [
      '..##..',
      '..##..',
      '##@@##',
      '.####.',
      '.####.',
      '##..##',
    ],
  },
  {
    id: 10,
    name: 'Key',
    mainMaterial: 'gold',
    accentMaterial: 'cyan',
    rows: [
      '.####.',
      '.#..#.',
      '.####.',
      '..##..',
      '..@#..',
      '..##..',
    ],
  },
  {
    id: 11,
    name: 'Fish',
    mainMaterial: 'cyan',
    accentMaterial: 'obsidian_armor',
    rows: [
      '......',
      '..##.#',
      '.#####',
      '#@####',
      '.#####',
      '..##.#',
    ],
  },
  {
    id: 12,
    name: 'Mushroom',
    mainMaterial: 'ruby',
    accentMaterial: 'sandstone',
    rows: [
      '.####.',
      '##@@##',
      '#@##@#',
      '######',
      '..@@..',
      '.+@@+.',
    ],
  },
  {
    id: 13,
    name: 'Anchor',
    mainMaterial: 'sapphire_crystal',
    accentMaterial: 'gold',
    rows: [
      '..##..',
      '.#..#.',
      '..##..',
      '#.##.#',
      '##@@##',
      '.####.',
    ],
  },
  {
    id: 14,
    name: 'Shield',
    mainMaterial: 'cyan',
    accentMaterial: 'gold',
    rows: [
      '######',
      '#@##@#',
      '##@@##',
      '##@@##',
      '.####.',
      '..##..',
    ],
  },
  {
    id: 15,
    name: 'Bell',
    mainMaterial: 'gold',
    accentMaterial: 'ruby',
    rows: [
      '..@@..',
      '.####.',
      '.####.',
      '.####.',
      '######',
      '..@@..',
    ],
  },
  {
    id: 16,
    name: 'Cup',
    mainMaterial: 'gold',
    accentMaterial: 'sapphire_crystal',
    rows: [
      '######',
      '#@##@#',
      '#@##@#',
      '.####.',
      '..##..',
      '.####.',
    ],
  },
  {
    id: 17,
    name: 'Leaf',
    mainMaterial: 'emerald',
    accentMaterial: 'jade',
    rows: [
      '...###',
      '.##@##',
      '##@###',
      '#@###.',
      '#@##..',
      '@.....',
    ],
  },
  {
    id: 18,
    name: 'House',
    mainMaterial: 'sandstone',
    accentMaterial: 'ruby',
    rows: [
      '..@@..',
      '.@@@@.',
      '@@@@@@',
      '#....#',
      '#.##.#',
      '##..##',
    ],
  },
  {
    id: 19,
    name: 'Arrow',
    mainMaterial: 'emerald',
    accentMaterial: 'gold',
    rows: [
      '..##..',
      '.####.',
      '######',
      '..@@..',
      '..@@..',
      '..@@..',
    ],
  },
  {
    id: 20,
    name: 'Cross',
    mainMaterial: 'ruby',
    accentMaterial: 'frost',
    rows: [
      '..##..',
      '..##..',
      '##@@##',
      '##@@##',
      '..##..',
      '..##..',
    ],
  },
  {
    id: 21,
    name: 'Hourglass',
    mainMaterial: 'sandstone',
    accentMaterial: 'gold',
    rows: [
      '######',
      '.#@@#.',
      '..##..',
      '..##..',
      '.#??#.',
      '######',
    ],
  },
  {
    id: 22,
    name: 'Ghost',
    mainMaterial: 'frost',
    accentMaterial: 'sapphire_crystal',
    rows: [
      '.####.',
      '######',
      '#@##@#',
      '######',
      '######',
      '#.##.#',
    ],
  },
  {
    id: 23,
    name: 'Cat',
    mainMaterial: 'sandstone',
    accentMaterial: 'emerald',
    rows: [
      '#....#',
      '##..##',
      '######',
      '#@##@#',
      '##@@##',
      '.####.',
    ],
  },
  {
    id: 24,
    name: 'Apple',
    mainMaterial: 'ruby',
    accentMaterial: 'emerald',
    rows: [
      '...@..',
      '.#@##.',
      '######',
      '######',
      '######',
      '.#..#.',
    ],
  },
  {
    id: 25,
    name: 'Umbrella',
    mainMaterial: 'ruby',
    accentMaterial: 'sandstone',
    rows: [
      '.####.',
      '######',
      '#.##.#',
      '..@@..',
      '..@...',
      '.@@...',
    ],
  },
  {
    id: 26,
    name: 'Sword',
    mainMaterial: 'frost',
    accentMaterial: 'gold',
    rows: [
      '..##..',
      '..##..',
      '..##..',
      '@@@@@@',
      '..##..',
      '..@@..',
    ],
  },
  {
    id: 27,
    name: 'Moon',
    mainMaterial: 'gold',
    accentMaterial: 'frost',
    rows: [
      '..###.',
      '.##...',
      '###...',
      '###...',
      '.##...',
      '..###.',
    ],
  },
  {
    id: 28,
    name: 'Robot',
    mainMaterial: 'sapphire_crystal',
    accentMaterial: 'ruby',
    rows: [
      '..@@..',
      '######',
      '#@##@#',
      '######',
      '.#??#.',
      '##..##',
    ],
  },
  {
    id: 29,
    name: 'Butterfly',
    mainMaterial: 'cyan',
    accentMaterial: 'ruby',
    rows: [
      '#....#',
      '##@@##',
      '######',
      '.#@@#.',
      '######',
      '#....#',
    ],
  },
  {
    id: 30,
    name: 'Gem',
    mainMaterial: 'emerald',
    accentMaterial: 'cyan',
    rows: [
      '.####.',
      '#@##@#',
      '######',
      '.#**#.',
      '..##..',
      '......',
    ],
  },
];

export interface ShapeAssignment {
  shape: ShapeDef;
  mirrored: boolean;
  sideRows: readonly number[];
  sideMaterial: BrickMaterial;
}

export function isShapeStageNumber(stage: number): boolean {
  if (stage < 1 || stage > 300) return false;
  if (stage % 10 === 0 || stage === 75 || stage === 225) return false;
  const mod10 = stage % 10;
  return mod10 === 3 || mod10 === 4;
}

export function getShapeAssignmentForStage(stage: number): ShapeAssignment | null {
  if (!isShapeStageNumber(stage)) return null;
  const mirrored = stage > 150;
  const baseStage = mirrored ? stage - 150 : stage;
  const decade = Math.floor(baseStage / 10); // 0..14
  const offset = baseStage % 10 === 3 ? 0 : 1; // 0 or 1
  const shapeIndex = decade * 2 + offset; // 0..29
  const shape = SHAPES[shapeIndex];
  if (!shape) return null;

  // First use of shape n takes pattern (n-1) mod 5; second use takes the next pattern
  const basePatternIdx = (shape.id - 1) % SIDE_PATTERNS.length;
  const patternIdx = mirrored ? (basePatternIdx + 1) % SIDE_PATTERNS.length : basePatternIdx;
  const sideRows = SIDE_PATTERNS[patternIdx];
  const usesFrost = shape.mainMaterial === 'frost' || shape.accentMaterial === 'frost';
  const sideMaterial: BrickMaterial = usesFrost ? 'jade' : 'frost';

  return {
    shape,
    mirrored,
    sideRows,
    sideMaterial,
  };
}
