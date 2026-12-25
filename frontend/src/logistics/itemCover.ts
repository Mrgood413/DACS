import {
  BUILDING_CORE,
  BUILDING_DRILL,
  BUILDING_ELECTRIC_TURRET,
  BUILDING_GLASS_FURNACE,
  BUILDING_JUNCTION,
  BUILDING_POWER_PLANT,
  BUILDING_ROUTER,
  BUILDING_SORTER,
  BUILDING_STEEL_FURNACE,
  BUILDING_TURRET,
  BUILDING_TURRET_2,
  BUILDING_WALL_DRILL,
  TILE_SIZE,
} from '../config';
import type { Entity } from '../types';

export type Rect = { x: number; y: number; width: number; height: number };

const COVER_INSET: Record<number, number> = {
  [BUILDING_JUNCTION]: 0,
  [BUILDING_SORTER]: 0,
  [BUILDING_ROUTER]: 3,
  [BUILDING_TURRET]: 3,
  [BUILDING_ELECTRIC_TURRET]: 3,
  [BUILDING_DRILL]: 3,
  [BUILDING_TURRET_2]: 3,
  [BUILDING_STEEL_FURNACE]: 3,
  [BUILDING_GLASS_FURNACE]: 3,
  [BUILDING_POWER_PLANT]: 3,
  [BUILDING_WALL_DRILL]: 3,
  [BUILDING_CORE]: 4,
};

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
