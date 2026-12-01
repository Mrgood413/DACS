import type { Point } from '../types';

/**
 * Kích thước hiển thị của nhện địch (3×2 ô ở TILE_SIZE = 32).
 * Mọi bộ phận được xuất từ Figma trong cùng một khung 96×64 để xếp chồng khít nhau.
 */
export const ENEMY_SPRITE_WIDTH = 96;
export const ENEMY_SPRITE_HEIGHT = 64;

/** Tốc độ chu kỳ bước chân (rad/giây) khi nhện đang di chuyển. */
export const ENEMY_WALK_RADIANS_PER_SECOND = 11;

/** Biên độ xoay của mỗi chân quanh khớp (rad). */
export const ENEMY_LEG_SWING_RADIANS = 0.22;

/** Một chân rời: ảnh, khớp xoay trong khung 96×64, phía chân và pha bước. */
export interface EnemyLegPart {
  id: string;
  url: string;
  /** Toạ độ khớp háng trong khung 96×64 (pixel). */
  pivot: Point;
  /** 1 = chân bên trái, -1 = chân bên phải (đảo chiều xoay để hai bên đối xứng). */
  side: 1 | -1;
  /** Lệch pha trong chu kỳ bước; dáng bước 3 chân xen kẽ (tripod). */
  phase: number;
}

/** Bộ phận của một loại kẻ địch: các chân vẽ dưới, rồi thân, rồi mắt. */
export interface EnemyPartsDefinition {
  bodyUrl: string;
  eyeUrl: string;
  legs: readonly EnemyLegPart[];
}

/**
 * Nhện địch tách từ Figma thành 8 lớp: 6 chân, thân và 4 mắt.
 * Toạ độ khớp lấy từ file `leg.svg` gốc (đã quy về khung 96×64).
 */
export const BUG_PARTS: EnemyPartsDefinition = {
  bodyUrl: './assets/enemies/Spider/parts/body.svg',
  eyeUrl: './assets/enemies/Spider/parts/eye.svg',
  legs: [
    { id: 'fl', url: './assets/enemies/Spider/parts/leg_fl.svg', pivot: { x: 23.74, y: 21.95 }, side: 1, phase: 0 },
    { id: 'ml', url: './assets/enemies/Spider/parts/leg_ml.svg', pivot: { x: 21.68, y: 30.65 }, side: 1, phase: Math.PI },
    { id: 'bl', url: './assets/enemies/Spider/parts/leg_bl.svg', pivot: { x: 25.78, y: 37.02 }, side: 1, phase: 0 },
    { id: 'fr', url: './assets/enemies/Spider/parts/leg_fr.svg', pivot: { x: 68.19, y: 22.07 }, side: -1, phase: Math.PI },
    { id: 'mr', url: './assets/enemies/Spider/parts/leg_mr.svg', pivot: { x: 70.48, y: 30.65 }, side: -1, phase: 0 },
    { id: 'br', url: './assets/enemies/Spider/parts/leg_br.svg', pivot: { x: 68.19, y: 37.89 }, side: -1, phase: Math.PI },
  ],
};

/** Toàn bộ đường dẫn ảnh bộ phận cần tải trước khi vào game. */
export const ENEMY_PART_URLS: readonly string[] = [
  BUG_PARTS.bodyUrl,
  BUG_PARTS.eyeUrl,
  ...BUG_PARTS.legs.map((leg) => leg.url),
];
