import type { FingerId } from './types';

export interface KeyCapDef {
  code: string;
  label: string;
  shiftLabel?: string;
  width: number; // in key units (1 = standard key)
  finger: FingerId;
  homeBump?: boolean;
  row: number;
}

export const FINGER_META: Record<
  FingerId,
  {
    name: string;
    short: string;
    color: string;
    bgTint: string;
    homeKey: string;
    assignedKeys: string[];
  }
> = {
  'left-pinky': {
    name: 'Left Pinky',
    short: 'L-Pinky',
    color: '#D97757',
    bgTint: 'rgba(217, 119, 87, 0.22)',
    homeKey: 'A',
    assignedKeys: ['` ~', '1 !', 'Q', 'A', 'Z', 'Tab', 'Caps', 'L-Shift'],
  },
  'left-ring': {
    name: 'Left Ring',
    short: 'L-Ring',
    color: '#E09F3E',
    bgTint: 'rgba(224, 159, 62, 0.22)',
    homeKey: 'S',
    assignedKeys: ['2 @', 'W', 'S', 'X'],
  },
  'left-middle': {
    name: 'Left Middle',
    short: 'L-Mid',
    color: '#52B788',
    bgTint: 'rgba(82, 183, 136, 0.22)',
    homeKey: 'D',
    assignedKeys: ['3 #', 'E', 'D', 'C'],
  },
  'left-index': {
    name: 'Left Index',
    short: 'L-Idx',
    color: '#4EA8DE',
    bgTint: 'rgba(78, 168, 222, 0.22)',
    homeKey: 'F',
    assignedKeys: ['4 $', '5 %', 'R', 'T', 'F', 'G', 'V', 'B'],
  },
  thumb: {
    name: 'Thumbs',
    short: 'Thumb',
    color: '#A7A298',
    bgTint: 'rgba(167, 162, 152, 0.20)',
    homeKey: 'Space',
    assignedKeys: ['Space'],
  },
  'right-index': {
    name: 'Right Index',
    short: 'R-Idx',
    color: '#5B9BD5',
    bgTint: 'rgba(91, 155, 213, 0.22)',
    homeKey: 'J',
    assignedKeys: ['6 ^', '7 &', 'Y', 'U', 'H', 'J', 'N', 'M'],
  },
  'right-middle': {
    name: 'Right Middle',
    short: 'R-Mid',
    color: '#52B788',
    bgTint: 'rgba(82, 183, 136, 0.22)',
    homeKey: 'K',
    assignedKeys: ['8 *', 'I', 'K', ', <'],
  },
  'right-ring': {
    name: 'Right Ring',
    short: 'R-Ring',
    color: '#E09F3E',
    bgTint: 'rgba(224, 159, 62, 0.22)',
    homeKey: 'L',
    assignedKeys: ['9 (', 'O', 'L', '. >'],
  },
  'right-pinky': {
    name: 'Right Pinky',
    short: 'R-Pinky',
    color: '#D97757',
    bgTint: 'rgba(217, 119, 87, 0.22)',
    homeKey: ';',
    assignedKeys: [
      '0 )',
      '- _',
      '= +',
      'P',
      '[ {',
      '] }',
      '\\ |',
      '; :',
      '\' "',
      '/ ?',
      'Enter',
      'Bksp',
      'R-Shift',
    ],
  },
};

export const KEYBOARD_ROWS: KeyCapDef[][] = [
  // Row 0: Numbers
  [
    { code: '`', label: '`', shiftLabel: '~', width: 1, finger: 'left-pinky', row: 0 },
    { code: '1', label: '1', shiftLabel: '!', width: 1, finger: 'left-pinky', row: 0 },
    { code: '2', label: '2', shiftLabel: '@', width: 1, finger: 'left-ring', row: 0 },
    { code: '3', label: '3', shiftLabel: '#', width: 1, finger: 'left-middle', row: 0 },
    { code: '4', label: '4', shiftLabel: '$', width: 1, finger: 'left-index', row: 0 },
    { code: '5', label: '5', shiftLabel: '%', width: 1, finger: 'left-index', row: 0 },
    { code: '6', label: '6', shiftLabel: '^', width: 1, finger: 'right-index', row: 0 },
    { code: '7', label: '7', shiftLabel: '&', width: 1, finger: 'right-index', row: 0 },
    { code: '8', label: '8', shiftLabel: '*', width: 1, finger: 'right-middle', row: 0 },
    { code: '9', label: '9', shiftLabel: '(', width: 1, finger: 'right-ring', row: 0 },
    { code: '0', label: '0', shiftLabel: ')', width: 1, finger: 'right-pinky', row: 0 },
    { code: '-', label: '-', shiftLabel: '_', width: 1, finger: 'right-pinky', row: 0 },
    { code: '=', label: '=', shiftLabel: '+', width: 1, finger: 'right-pinky', row: 0 },
    { code: 'Backspace', label: 'Bksp', width: 2, finger: 'right-pinky', row: 0 },
  ],
  // Row 1: Top row
  [
    { code: 'Tab', label: 'Tab', width: 1.5, finger: 'left-pinky', row: 1 },
    { code: 'q', label: 'Q', width: 1, finger: 'left-pinky', row: 1 },
    { code: 'w', label: 'W', width: 1, finger: 'left-ring', row: 1 },
    { code: 'e', label: 'E', width: 1, finger: 'left-middle', row: 1 },
    { code: 'r', label: 'R', width: 1, finger: 'left-index', row: 1 },
    { code: 't', label: 'T', width: 1, finger: 'left-index', row: 1 },
    { code: 'y', label: 'Y', width: 1, finger: 'right-index', row: 1 },
    { code: 'u', label: 'U', width: 1, finger: 'right-index', row: 1 },
    { code: 'i', label: 'I', width: 1, finger: 'right-middle', row: 1 },
    { code: 'o', label: 'O', width: 1, finger: 'right-ring', row: 1 },
    { code: 'p', label: 'P', width: 1, finger: 'right-pinky', row: 1 },
    { code: '[', label: '[', shiftLabel: '{', width: 1, finger: 'right-pinky', row: 1 },
    { code: ']', label: ']', shiftLabel: '}', width: 1, finger: 'right-pinky', row: 1 },
    { code: '\\', label: '\\', shiftLabel: '|', width: 1.5, finger: 'right-pinky', row: 1 },
  ],
  // Row 2: Home row
  [
    { code: 'CapsLock', label: 'Caps', width: 1.75, finger: 'left-pinky', row: 2 },
    { code: 'a', label: 'A', width: 1, finger: 'left-pinky', row: 2 },
    { code: 's', label: 'S', width: 1, finger: 'left-ring', row: 2 },
    { code: 'd', label: 'D', width: 1, finger: 'left-middle', row: 2 },
    { code: 'f', label: 'F', width: 1, finger: 'left-index', homeBump: true, row: 2 },
    { code: 'g', label: 'G', width: 1, finger: 'left-index', row: 2 },
    { code: 'h', label: 'H', width: 1, finger: 'right-index', row: 2 },
    { code: 'j', label: 'J', width: 1, finger: 'right-index', homeBump: true, row: 2 },
    { code: 'k', label: 'K', width: 1, finger: 'right-middle', row: 2 },
    { code: 'l', label: 'L', width: 1, finger: 'right-ring', row: 2 },
    { code: ';', label: ';', shiftLabel: ':', width: 1, finger: 'right-pinky', row: 2 },
    { code: "'", label: "'", shiftLabel: '"', width: 1, finger: 'right-pinky', row: 2 },
    { code: 'Enter', label: 'Enter', width: 2.25, finger: 'right-pinky', row: 2 },
  ],
  // Row 3: Bottom row
  [
    { code: 'ShiftLeft', label: 'Shift', width: 2.25, finger: 'left-pinky', row: 3 },
    { code: 'z', label: 'Z', width: 1, finger: 'left-pinky', row: 3 },
    { code: 'x', label: 'X', width: 1, finger: 'left-ring', row: 3 },
    { code: 'c', label: 'C', width: 1, finger: 'left-middle', row: 3 },
    { code: 'v', label: 'V', width: 1, finger: 'left-index', row: 3 },
    { code: 'b', label: 'B', width: 1, finger: 'left-index', row: 3 },
    { code: 'n', label: 'N', width: 1, finger: 'right-index', row: 3 },
    { code: 'm', label: 'M', width: 1, finger: 'right-index', row: 3 },
    { code: ',', label: ',', shiftLabel: '<', width: 1, finger: 'right-middle', row: 3 },
    { code: '.', label: '.', shiftLabel: '>', width: 1, finger: 'right-ring', row: 3 },
    { code: '/', label: '/', shiftLabel: '?', width: 1, finger: 'right-pinky', row: 3 },
    { code: 'ShiftRight', label: 'Shift', width: 2.75, finger: 'right-pinky', row: 3 },
  ],
  // Row 4: Space
  [
    { code: ' ', label: 'Space', width: 6.5, finger: 'thumb', row: 4 },
  ],
];

const CHAR_TO_KEYDEF: Record<string, { def: KeyCapDef; needsShift: boolean }> = {};

for (const row of KEYBOARD_ROWS) {
  for (const def of row) {
    if (def.code.length === 1) {
      CHAR_TO_KEYDEF[def.code] = { def, needsShift: false };
      if (def.code >= 'a' && def.code <= 'z') {
        CHAR_TO_KEYDEF[def.code.toUpperCase()] = { def, needsShift: true };
      }
      if (def.shiftLabel) {
        CHAR_TO_KEYDEF[def.shiftLabel] = { def, needsShift: true };
      }
    } else if (def.code === 'Enter') {
      CHAR_TO_KEYDEF['\n'] = { def, needsShift: false };
      CHAR_TO_KEYDEF['Enter'] = { def, needsShift: false };
    } else if (def.code === 'Tab') {
      CHAR_TO_KEYDEF['\t'] = { def, needsShift: false };
      CHAR_TO_KEYDEF['Tab'] = { def, needsShift: false };
    } else if (def.code === 'Backspace') {
      CHAR_TO_KEYDEF['Backspace'] = { def, needsShift: false };
    }
  }
}

export function lookupCharKey(char: string): {
  def: KeyCapDef;
  needsShift: boolean;
  shiftSide?: 'ShiftLeft' | 'ShiftRight';
} | null {
  const entry = CHAR_TO_KEYDEF[char];
  if (!entry) return null;
  if (!entry.needsShift) {
    return { def: entry.def, needsShift: false };
  }
  const isLeftHand = entry.def.finger.startsWith('left');
  return {
    def: entry.def,
    needsShift: true,
    shiftSide: isLeftHand ? 'ShiftRight' : 'ShiftLeft',
  };
}

export function getFingerForKey(char: string): FingerId {
  const normalized = char.toLowerCase();
  const entry = CHAR_TO_KEYDEF[normalized] || CHAR_TO_KEYDEF[char];
  return entry ? entry.def.finger : 'right-index';
}
