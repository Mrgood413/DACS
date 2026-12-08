import {
  BUILDING_CORE,
  BUILDING_DRILL,
  BUILDING_ELECTRIC_TURRET,
  BUILDING_JUNCTION,
  BUILDING_ROUTER,
  BUILDING_TURRET,
  TILE_SIZE,
} from '../config';
import type { Entity } from '../types';

export type Rect = { x: number; y: number; width: number; height: number };

/** Độ thụt vào (px) từ mép ô của phần che: vật phẩm chui xuống từ đây. */
const COVER_INSET: Record<number, number> = {
  [BUILDING_JUNCTION]: 3,
  [BUILDING_ROUTER]: 3,
  [BUILDING_TURRET]: 3,
  [BUILDING_ELECTRIC_TURRET]: 3,
  [BUILDING_DRILL]: 3,
  [BUILDING_CORE]: 4,
};

/** Các vùng che vật phẩm: vật phẩm đi "bên dưới" những công trình này. */
export function getItemCovers(entities: Entity[]): Rect[] {
  const covers: Rect[] = [];
  for (const entity of entities) {
    const inset = COVER_INSET[entity.type];
    if (inset === undefined || entity.constructing) {
      continue;
    }
    covers.push({
      x: entity.x * TILE_SIZE + inset,
      y: entity.y * TILE_SIZE + inset,
      width: entity.width * TILE_SIZE - inset * 2,
      height: entity.height * TILE_SIZE - inset * 2,
    });
  }
  return covers;
}

/** Phần còn nhìn thấy của một hình chữ nhật sau khi trừ đi các vùng che. */
export function subtractRects(rect: Rect, covers: Rect[]): Rect[] {
  let pieces = [rect];
  for (const cover of covers) {
    const next: Rect[] = [];
    for (const piece of pieces) {
      const left = Math.max(piece.x, cover.x);
      const top = Math.max(piece.y, cover.y);
      const right = Math.min(piece.x + piece.width, cover.x + cover.width);
      const bottom = Math.min(piece.y + piece.height, cover.y + cover.height);
      if (left >= right || top >= bottom) {
        next.push(piece);
        continue;
      }
      // Cắt thành tối đa 4 mảnh: trên, dưới, trái, phải của vùng giao.
      if (top > piece.y) {
        next.push({ x: piece.x, y: piece.y, width: piece.width, height: top - piece.y });
      }
      if (bottom < piece.y + piece.height) {
        next.push({ x: piece.x, y: bottom, width: piece.width, height: piece.y + piece.height - bottom });
      }
      if (left > piece.x) {
        next.push({ x: piece.x, y: top, width: left - piece.x, height: bottom - top });
      }
      if (right < piece.x + piece.width) {
        next.push({ x: right, y: top, width: piece.x + piece.width - right, height: bottom - top });
      }
    }
    pieces = next;
  }
  return pieces;
}
