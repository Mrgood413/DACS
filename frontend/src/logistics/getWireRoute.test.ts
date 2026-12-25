import { describe, expect, it } from 'vitest';
import { BUILDING_COPPER_WALL, BUILDING_ELECTRIC_TURRET, BUILDING_LASER_TURRET, BUILDING_POWER_NODE, ENV_WALL_STONE, TERRAIN_GRASS, TERRAIN_WATER } from '../config';
import { createEntity } from '../entity/createEntity';
import type { EnvironmentMap } from '../types';
import { getWireRoute } from './getWireRoute';
import { computePowerGrid, updatePowerGrid } from './updatePowerGrid';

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

  const at = (type: number, x: number, y: number, id: number) => ({ ...createEntity(type, x, y), id });

  it('khối 2×2: dây vào đúng tâm, khúc gấp ngắn nằm khuất dưới khối', () => {
    const map = mapWithBarrier(0);
    const node = at(BUILDING_POWER_NODE, 3, 4, 1);
    const [link] = computePowerGrid([node, at(BUILDING_LASER_TURRET, 8, 3, 2)], map).state.links;
    expect(link.route).toEqual([{ x: 3, y: 4 }, { x: 8.5, y: 4 }, { x: 8.5, y: 3.5 }]);
  });

  it('tránh chui qua khối khác và tránh đè dây có sẵn', () => {
    const map = mapWithBarrier(0);
    const node = at(BUILDING_POWER_NODE, 3, 3, 1);
    const blocked = [node, at(BUILDING_COPPER_WALL, 6, 3, 2), at(BUILDING_ELECTRIC_TURRET, 8, 6, 3)];
    expect(computePowerGrid(blocked, map).state.links[0].route?.[1]).toEqual({ x: 3, y: 6 });

    const shared = [node, at(BUILDING_ELECTRIC_TURRET, 9, 3, 2), at(BUILDING_ELECTRIC_TURRET, 6, 7, 3)];
    expect(computePowerGrid(shared, map).state.links[1].route?.[1]).toEqual({ x: 3, y: 7 });
  });

  it('đi vòng địa hình tới khối 2×2 vẫn chỉ lưu toạ độ', () => {
    const [link] = computePowerGrid(
      [at(BUILDING_POWER_NODE, 3, 2, 1), at(BUILDING_LASER_TURRET, 7, 1, 2)],
      mapWithBarrier(5, 'wall'),
    ).state.links;
    expect(link.route?.at(-1)).toEqual({ x: 7.5, y: 1.5 });
    expect(link.route?.every((point) => Object.keys(point).length === 2)).toBe(true);
  });

  it('đặt khối lên dây hoặc phá khối khác thì dây cũ giữ nguyên đường', () => {
    const map = mapWithBarrier(0);
    const entities = [
      at(BUILDING_POWER_NODE, 3, 3, 1),
      at(BUILDING_ELECTRIC_TURRET, 8, 6, 2),
      at(BUILDING_ELECTRIC_TURRET, 3, 8, 3),
    ];
    const before = updatePowerGrid(entities, false, map).links;
    entities.push(at(BUILDING_COPPER_WALL, 6, 3, 4));
    expect(updatePowerGrid(entities, false, map).links).toEqual(before);
    entities.splice(2, 1);
    expect(updatePowerGrid(entities, false, map).links).toEqual([before[0]]);
  });

  it('lưới điện: khối bị nước chắn hẳn thì không được nối', () => {
    const pole = { ...createEntity(BUILDING_POWER_NODE, 3, 2), id: 1 };
    const turret = { ...createEntity(BUILDING_ELECTRIC_TURRET, 7, 2), id: 2 };
    expect(computePowerGrid([pole, turret], mapWithBarrier(20)).state.links).toHaveLength(0);
    expect(computePowerGrid([pole, turret], mapWithBarrier(3)).state.links).toHaveLength(1);
  });
});
