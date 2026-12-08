import { describe, expect, it } from 'vitest';
import { BUILDING_CORE, UNIT_DRONE } from '../config';
import { createStartingEntities } from './createStartingEntities';

describe('createStartingEntities', () => {
  const corePosition = { x: 33, y: 80 };
  const entities = createStartingEntities(corePosition);

  it('đúng 2 thực thể: nhà chính id 1 và drone id 2', () => {
    expect(entities.map((e) => [e.id, e.type])).toEqual([
      [1, BUILDING_CORE],
      [2, UNIT_DRONE],
    ]);
  });

  it('đặt đúng vị trí của bố cục, đầy máu, không đang xây', () => {
    const [core, drone] = entities;
    expect(core).toMatchObject({ x: corePosition.x, y: corePosition.y, width: 3, height: 3, hp: 1000, constructing: false });
    expect(drone).toMatchObject({ x: corePosition.x + 1, y: corePosition.y - 2 });
  });
});
