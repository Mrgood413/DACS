import {
  BUILDING_CONVEYOR,
  BUILDING_DUCT,
  BUILDING_ROUTER,
  BUILDING_SORTER,
  BUILDING_WALL_DRILL,
  ENEMY_UNITS,
  STAT_BY_BUILDING,
  UNIT_DRONE,
} from '../config';
import type { EntityDefinition, EntityType } from '../types';

const ROTATABLE = new Set<EntityType>([BUILDING_CONVEYOR, BUILDING_DUCT, BUILDING_ROUTER, BUILDING_SORTER, BUILDING_WALL_DRILL]);

const ENTITY_DEFINITIONS: Record<EntityType, EntityDefinition> = {};
for (const [key, stat] of Object.entries(STAT_BY_BUILDING)) {
  const type = Number(key);
  const [width, height] = stat.size.split('x').map(Number);
  ENTITY_DEFINITIONS[type] = { type, width, height, group: 'Architecture', rotatable: ROTATABLE.has(type) };
}
for (const type of [UNIT_DRONE, ...Object.values(ENEMY_UNITS).map((unit) => unit.type)]) {
  ENTITY_DEFINITIONS[type] = { type, width: 1, height: 1, group: 'Unit', rotatable: false };
}

export function getEntityDefinition(type: EntityType): EntityDefinition {
  const definition = ENTITY_DEFINITIONS[type];
  if (definition === undefined) {
    throw new Error(`Loại thực thể không hợp lệ: ${type}`);
  }
  return definition;
}
