import {
  BUILDING_CONVEYOR,
  BUILDING_COPPER_WALL,
  BUILDING_CORE,
  BUILDING_DRILL,
  BUILDING_ELECTRIC_TURRET,
  BUILDING_IRON_WALL,
  BUILDING_JUNCTION,
  BUILDING_POWER_NODE,
  BUILDING_ROUTER,
  BUILDING_TURRET,
  BUILDING_WINDMILL,
  UNIT_BUG,
  UNIT_DRONE,
  UNIT_SMALL_SPIDER,
} from '../config';
import type { EntityDefinition, EntityType } from '../types';

const ENTITY_DEFINITIONS: Record<EntityType, EntityDefinition> = {
  [BUILDING_CORE]: { type: BUILDING_CORE, width: 3, height: 3, group: 'Architecture', rotatable: false },
  [BUILDING_TURRET]: { type: BUILDING_TURRET, width: 1, height: 1, group: 'Architecture', rotatable: false },
  [BUILDING_ELECTRIC_TURRET]: { type: BUILDING_ELECTRIC_TURRET, width: 1, height: 1, group: 'Architecture', rotatable: false },
  [BUILDING_DRILL]: { type: BUILDING_DRILL, width: 2, height: 2, group: 'Architecture', rotatable: false },
  [BUILDING_IRON_WALL]: { type: BUILDING_IRON_WALL, width: 1, height: 1, group: 'Architecture', rotatable: false },
  [BUILDING_COPPER_WALL]: { type: BUILDING_COPPER_WALL, width: 1, height: 1, group: 'Architecture', rotatable: false },
  [BUILDING_CONVEYOR]: { type: BUILDING_CONVEYOR, width: 1, height: 1, group: 'Architecture', rotatable: true },
  [BUILDING_ROUTER]: { type: BUILDING_ROUTER, width: 1, height: 1, group: 'Architecture', rotatable: true },
  [BUILDING_JUNCTION]: { type: BUILDING_JUNCTION, width: 1, height: 1, group: 'Architecture', rotatable: false },
  [BUILDING_WINDMILL]: { type: BUILDING_WINDMILL, width: 1, height: 1, group: 'Architecture', rotatable: false },
  [BUILDING_POWER_NODE]: { type: BUILDING_POWER_NODE, width: 1, height: 1, group: 'Architecture', rotatable: false },
  [UNIT_DRONE]: { type: UNIT_DRONE, width: 1, height: 1, group: 'Unit', rotatable: false },
  [UNIT_BUG]: { type: UNIT_BUG, width: 1, height: 1, group: 'Unit', rotatable: false },
  [UNIT_SMALL_SPIDER]: { type: UNIT_SMALL_SPIDER, width: 1, height: 1, group: 'Unit', rotatable: false },
};

export function getEntityDefinition(type: EntityType): EntityDefinition {
  const definition = ENTITY_DEFINITIONS[type];
  if (definition === undefined) {
    throw new Error(`Loại thực thể không hợp lệ: ${type}`);
  }
  return definition;
}
