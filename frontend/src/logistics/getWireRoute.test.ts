import { describe, expect, it } from 'vitest';
import { BUILDING_ELECTRIC_TURRET, BUILDING_POWER_NODE, ENV_WALL_STONE, TERRAIN_GRASS, TERRAIN_WATER } from '../config';
import { createEntity } from '../entity/createEntity';
import type { EnvironmentMap } from '../types';
import { getWireRoute } from './getWireRoute';
import { computePowerGrid } from './updatePowerGrid';

/** Map 20×20 toàn cỏ; cột x = 5 bị chặn ở các hàng y trong khoảng [0, height). */
function mapWithBarrier(height: number, kind: 'water' | 'wall' = 'water'): EnvironmentMap {
  const map = { width: 20, height: 20, terrain: new Uint8Array(400).fill(TERRAIN_GRASS), wall: new Uint8Array(400) };
  for (let y = 0; y < height; y++) {
    if (kind === 'water') {
      map.terrain[y * 20 + 5] = TERRAIN_WATER;
    } else {
      map.wall[y * 20 + 5] = ENV_WALL_STONE;
    }
  }
  return map;
}

describe('getWireRoute', () => {
  it('đường trống thì đi chữ L ngang trước; chữ L đó vướng thì đi dọc trước', () => {
    expect(getWireRoute(mapWithBarrier(0), { x: 2, y: 2 }, { x: 8, y: 6 })).toEqual([
      { x: 2, y: 2 },
      { x: 8, y: 2 },
      { x: 8, y: 6 },
    ]);
    expect(getWireRoute(mapWithBarrier(4), { x: 2, y: 2 }, { x: 8, y: 6 })).toEqual([
      { x: 2, y: 2 },
      { x: 2, y: 6 },
      { x: 8, y: 6 },
    ]);
  });

  it('đi vòng qua đầu tường; vòng quá xa thì không nối', () => {
    const route = getWireRoute(mapWithBarrier(5, 'wall'), { x: 3, y: 2 }, { x: 7, y: 2 });
    expect(route?.some((point) => point.y === 5)).toBe(true);
    expect(getWireRoute(mapWithBarrier(20), { x: 3, y: 2 }, { x: 7, y: 2 })).toBeNull();
    expect(getWireRoute(mapWithBarrier(15), { x: 3, y: 2 }, { x: 7, y: 2 })).toBeNull();
  });

  it('lưới điện: khối bị nước chắn hẳn thì không được nối', () => {
    const pole = { ...createEntity(BUILDING_POWER_NODE, 3, 2), id: 1 };
    const turret = { ...createEntity(BUILDING_ELECTRIC_TURRET, 7, 2), id: 2 };
    expect(computePowerGrid([pole, turret], mapWithBarrier(20)).state.links).toHaveLength(0);
    expect(computePowerGrid([pole, turret], mapWithBarrier(3)).state.links).toHaveLength(1);
  });
});
