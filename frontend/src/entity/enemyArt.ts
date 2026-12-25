import type { EnemyKind } from '../config';

/** Khung vẽ của kiến lửa và ốc sên: 64 đơn vị ứng với kích thước của con đó. */
export const ENEMY_FRAME = 64;

export type EnemyPart = { key: string; x: number; y: number; width: number; height: number; mirrored?: boolean };

const ANT = 'enemies/ant/parts';
const SNAIL = 'enemies/snail/parts';

export const ANT_JAW_KEYS = [0, 1, 2, 3].map((frame) => `${ANT}/jaw_${frame}`);

export const ANT_LEGS = [
  { key: `${ANT}/leg_front`, y: 33, offset: 0 },
  { key: `${ANT}/leg_back`, y: 40, offset: Math.PI },
].flatMap(({ key, y, offset }) => [
  { part: { key, x: 12, y: 24, width: 20, height: 24 }, pivot: { x: 28, y }, side: -1, offset },
  { part: { key, x: 12, y: 24, width: 20, height: 24, mirrored: true }, pivot: { x: 36, y }, side: 1, offset: offset + Math.PI },
]);
export const ANT_BODY: EnemyPart = { key: `${ANT}/body`, x: 20, y: 24, width: 24, height: 40 };
export const ANT_JAW: EnemyPart = { key: ANT_JAW_KEYS[0], x: 16, y: 2, width: 32, height: 20 };
export const ANT_HEAD: EnemyPart = { key: `${ANT}/head`, x: 20, y: 12, width: 24, height: 20 };

export const SNAIL_STALKS = [
  { part: { key: `${SNAIL}/stalk`, x: 20, y: 0, width: 12, height: 18 }, pivot: { x: 27, y: 14 }, side: 1 },
  { part: { key: `${SNAIL}/stalk`, x: 20, y: 0, width: 12, height: 18, mirrored: true }, pivot: { x: 37, y: 14 }, side: -1 },
];
export const SNAIL_HEAD: EnemyPart = { key: `${SNAIL}/head`, x: 22, y: 10, width: 20, height: 18 };
export const SNAIL_SHELL: EnemyPart = { key: `${SNAIL}/shell`, x: 12, y: 19, width: 40, height: 40 };

/** Các bộ phận theo thứ tự vẽ, dùng cho hình đứng yên. */
export const ENEMY_PARTS: Partial<Record<EnemyKind, EnemyPart[]>> = {
  ant: [...ANT_LEGS.map((leg) => leg.part), ANT_BODY, ANT_JAW, ANT_HEAD],
  snail: [...SNAIL_STALKS.map((stalk) => stalk.part), SNAIL_HEAD, SNAIL_SHELL],
};

export const ENEMY_PART_KEYS = [
  ...new Set([...ANT_JAW_KEYS, ...Object.values(ENEMY_PARTS).flatMap((parts) => parts.map((part) => part.key))]),
];

