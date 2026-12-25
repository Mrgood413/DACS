import { BUILDING_DRILL, BUILDING_WALL_DRILL, isEnemyType, NO_BUILD_RANGE } from '../config';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import { isOreTerrain } from '../map/isOreTerrain';
import { getWallOreItem } from '../map/getOreAt';
import type { BuildPlan, Entity, EntityType, EnvironmentMap, Point } from '../types';
import { getConveyorDirection } from '../logistics/getConveyorDirection';
import { isTerrainBuildable } from './isTerrainBuildable';

export function getBlockedTiles(
  map: EnvironmentMap,
  entities: Entity[],
  plans: BuildPlan[],
  type: EntityType,
  x: number,
  y: number,
  rotation = 0,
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
        isEnemyNearTile(entities, tileX, tileY)
      ) {
        blocked.push({ x: tileX, y: tileY });
      }
    }
  }

  if (isDrill && oreCount === 0) {
    return footprint;
  }
  if (type === BUILDING_WALL_DRILL) {
    const front = getConveyorDirection(rotation);
    if (getWallOreItem(map, x + front.x, y + front.y) === null) {
      return footprint;
    }
  }
  return blocked;
}

/** Ô nằm trong vùng cấm xây quanh quái, đo từ tâm quái tới mép ô. */
export function isEnemyNearTile(entities: Entity[], x: number, y: number): boolean {
  return entities.some((entity) => {
    if (!isEnemyType(entity.type)) {
      return false;
    }
    const centerX = entity.x + entity.width / 2;
    const centerY = entity.y + entity.height / 2;
    const dx = centerX - Math.max(x, Math.min(centerX, x + 1));
    const dy = centerY - Math.max(y, Math.min(centerY, y + 1));
    return Math.hypot(dx, dy) < NO_BUILD_RANGE;
  });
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
