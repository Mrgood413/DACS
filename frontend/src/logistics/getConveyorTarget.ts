import { BUILDING_CORE, BUILDING_JUNCTION, BUILDING_ROUTER, BUILDING_SORTER, isBelt, STAT_BY_BUILDING, TURRET_STATS } from '../config';
import type { Entity } from '../types';
import { findBuildingAt } from './findBuildingAt';
import { getConveyorDirection } from './getConveyorDirection';

export type ConveyorTarget =
  | { kind: 'conveyor' | 'turret' | 'router' | 'junction' | 'core' | 'storage'; entity: Entity }
  | { kind: 'none' };

export function getTargetAt(entities: Entity[], x: number, y: number): ConveyorTarget {
  const entity = findBuildingAt(entities, x, y);
  if (entity === undefined || entity.constructing) {
    return { kind: 'none' };
  }
  if (isBelt(entity.type) || entity.type === BUILDING_SORTER) {
    return { kind: 'conveyor', entity };
  }
  if (entity.type === BUILDING_ROUTER) {
    return { kind: 'router', entity };
  }
  if (entity.type === BUILDING_JUNCTION) {
    return { kind: 'junction', entity };
  }
  if (TURRET_STATS[entity.type] !== undefined) {
    return { kind: 'turret', entity };
  }
  if (entity.type === BUILDING_CORE) {
    return { kind: 'core', entity };
  }
  if (STAT_BY_BUILDING[entity.type]?.tag?.item?.onlytake !== undefined) {
    return { kind: 'storage', entity };
  }
  return { kind: 'none' };
}

export function getTargetInDirection(origin: Entity, direction: number, entities: Entity[]): ConveyorTarget {
  const dir = getConveyorDirection(direction);
  return getTargetAt(entities, origin.x + dir.x, origin.y + dir.y);
}

export function getConveyorTarget(conveyor: Entity, entities: Entity[]): ConveyorTarget {
  return getTargetInDirection(conveyor, conveyor.rotation, entities);
}
