import { BUILDING_CORE, DRONE_GAP_ABOVE_CORE, UNIT_DRONE } from '../config';
import type { Entity, Point } from '../types';
import { createEntity } from './createEntity';
import { getEntityDefinition } from './getEntityDefinition';

/**
 * Tạo các thực thể có sẵn khi bắt đầu màn: nhà chính (id 1) và drone của người chơi (id 2).
 * @param corePosition Vị trí góc trên-trái của nhà chính trong map.
 * @returns [nhà chính, drone], đã xây xong và đầy máu.
 */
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
