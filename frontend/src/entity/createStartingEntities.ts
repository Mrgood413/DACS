import { BUILDING_CORE, DRONE_GAP_ABOVE_CORE, UNIT_DRONE } from '../config';
import type { Entity, Point } from '../types';
import { createEntity } from './createEntity';
import { getEntityDefinition } from './getEntityDefinition';

export function createStartingEntities(corePosition: Point): Entity[] {
  const coreWidth = getEntityDefinition(BUILDING_CORE).width;
  return [
    { ...createEntity(BUILDING_CORE, corePosition.x, corePosition.y), id: 1 },
    {
      ...createEntity(
        UNIT_DRONE,
        corePosition.x + Math.floor(coreWidth / 2),
        corePosition.y - DRONE_GAP_ABOVE_CORE,
      ),
      id: 2,
    },
  ];
}
