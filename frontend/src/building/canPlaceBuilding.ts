import type { BuildPlan, Entity, EntityType, EnvironmentMap } from '../types';
import { getBlockedTiles } from './getBlockedTiles';

export function canPlaceBuilding(
  map: EnvironmentMap,
  entities: Entity[],
  plans: BuildPlan[],
  type: EntityType,
  x: number,
  y: number,
  rotation = 0,
): boolean {
  return getBlockedTiles(map, entities, plans, type, x, y, rotation).length === 0;
}
