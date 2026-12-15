import { BUILDING_DRILL, isEnemyType } from '../config';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import { isOreTerrain } from '../map/isOreTerrain';
import type { BuildPlan, Entity, EntityType, EnvironmentMap, Point } from '../types';
import { isTerrainBuildable } from './isTerrainBuildable';

export function getBlockedTiles(
  map: EnvironmentMap,
  entities: Entity[],
  plans: BuildPlan[],
  type: EntityType,
  x: number,
  y: number,
): Point[] {
  const { width, height } = getEntityDefinition(type);
  const isDrill = type === BUILDING_DRILL;
  const footprint: Point[] = [];
  const blocked: Point[] = [];
  let oreCount = 0;

  for (let tileY = y; tileY < y + height; tileY++) {
    for (let tileX = x; tileX < x + width; tileX++) {
      footprint.push({ x: tileX, y: tileY });
      const onOre = isTerrainBuildable(map, tileX, tileY) && isOreTerrain(map.terrain[tileY * map.width + tileX] ?? 0);
      if (onOre) {
        oreCount++;
      }
      if (
        !isTerrainBuildable(map, tileX, tileY) ||
        (onOre && !isDrill) ||
        isCoveredByBuilding(entities, plans, tileX, tileY) ||
        isEnemyOnTile(entities, tileX, tileY)
      ) {
        blocked.push({ x: tileX, y: tileY });
      }
    }
  }

  if (isDrill && oreCount === 0) {
    return footprint;
  }
  return blocked;
}

const ENEMY_OVERLAP_TOLERANCE = 0.05;

export function isEnemyOnTile(entities: Entity[], x: number, y: number): boolean {
  const limit = 1 - ENEMY_OVERLAP_TOLERANCE;
  return entities.some(
    (entity) =>
      isEnemyType(entity.type) &&
      entity.x - x < limit &&
      x - entity.x < entity.width - ENEMY_OVERLAP_TOLERANCE &&
      entity.y - y < limit &&
      y - entity.y < entity.height - ENEMY_OVERLAP_TOLERANCE,
  );
}

function isCoveredByBuilding(entities: Entity[], plans: BuildPlan[], x: number, y: number): boolean {
  for (const entity of entities) {
    if (getEntityDefinition(entity.type).group === 'Unit') {
      continue;
    }
    if (x >= entity.x && x < entity.x + entity.width && y >= entity.y && y < entity.y + entity.height) {
      return true;
    }
  }
  for (const plan of plans) {
    if (plan.action === 'deconstruct' || plan.action === 'repair' || plan.action === 'mine') {
      continue;
    }
    const { width, height } = getEntityDefinition(plan.type);
    if (x >= plan.x && x < plan.x + width && y >= plan.y && y < plan.y + height) {
      return true;
    }
  }
  return false;
}
