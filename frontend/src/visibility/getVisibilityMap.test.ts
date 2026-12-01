import { describe, expect, it } from 'vitest';
import { ENV_WALL_STONE, UNIT_BUG, UNIT_DRONE } from '../config';
import { createEntity } from '../entity/createEntity';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import { getVisibilityMap } from './getVisibilityMap';

describe('getVisibilityMap', () => {
  it('tạo tầm nhìn tròn 10 ô từ đơn vị đồng minh, không dùng kẻ địch làm nguồn nhìn', () => {
    const map = createEnvironmentMap(30, 20);
    const drone = createEntity(UNIT_DRONE, 5, 5);
    const bug = createEntity(UNIT_BUG, 25, 5);

    const visibility = getVisibilityMap(map, [drone, bug], 10);

    expect(visibility[5 * map.width + 15]).toBe(1);
    expect(visibility[5 * map.width + 16]).toBe(0);
    expect(visibility[5 * map.width + 25]).toBe(0);
  });

  it('tường môi trường được nhìn thấy nhưng chặn tầm nhìn phía sau', () => {
    const map = createEnvironmentMap(20, 12);
    map.wall[5 * map.width + 8] = ENV_WALL_STONE;
    const drone = createEntity(UNIT_DRONE, 5, 5);

    const visibility = getVisibilityMap(map, [drone], 10);

    expect(visibility[5 * map.width + 8]).toBe(1);
    expect(visibility[5 * map.width + 9]).toBe(0);
  });
});
