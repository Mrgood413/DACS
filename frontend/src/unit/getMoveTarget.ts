import { TILE_SIZE } from '../config';
import type { Entity, Point } from '../types';

export function getMoveTarget(
  worldX: number,
  worldY: number,
  entity: Entity,
  map: { width: number; height: number },
): Point {
  const x = worldX / TILE_SIZE - entity.width / 2;
  const y = worldY / TILE_SIZE - entity.height / 2;
  return {
    x: Math.max(0, Math.min(map.width - entity.width, x)),
    y: Math.max(0, Math.min(map.height - entity.height, y)),
  };
}
