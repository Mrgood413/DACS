import type { BuildPlan, Entity, EntityType, EnvironmentMap } from '../types';
import { getBlockedTiles } from './getBlockedTiles';

export function canPlaceBuilding(
  map: EnvironmentMap,
  entities: Entity[],
  plans: BuildPlan[],
  type: EntityType,
  x: number,
  y: number,
): boolean {
  return getBlockedTiles(map, entities, plans, type, x, y).length === 0;
}
