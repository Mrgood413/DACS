import { getEntityDefinition } from '../entity/getEntityDefinition';
import type { EntityType, Point } from '../types';

export function getPlacementOrigin(tile: Point, type: EntityType): Point {
  const definition = getEntityDefinition(type);
  return {
    x: tile.x - Math.floor((definition.width - 1) / 2),
    y: tile.y - Math.floor((definition.height - 1) / 2),
  };
}
