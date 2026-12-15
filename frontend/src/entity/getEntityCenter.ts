import { TILE_SIZE } from '../config';
import type { Entity, Point } from '../types';

export function getEntityCenter(entity: Entity): Point {
  return {
    x: (entity.x + entity.width / 2) * TILE_SIZE,
    y: (entity.y + entity.height / 2) * TILE_SIZE,
  };
}
