import { BUILDING_CONVEYOR } from '../config';
import { findBuildingAt } from './findBuildingAt';
import type { Entity } from '../types';

export function findConveyorAt(entities: Entity[], x: number, y: number): Entity | undefined {
  const building = findBuildingAt(entities, x, y, BUILDING_CONVEYOR);
  return building !== undefined && !building.constructing ? building : undefined;
}
