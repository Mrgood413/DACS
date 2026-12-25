import { describe, expect, it } from 'vitest';
import {
  BUILDING_DRILL,
  BUILDING_WALL_DRILL,
  ENV_WALL_STONE,
  ITEM_COAL,
  ITEM_COPPER,
  ITEM_IRON,
  TERRAIN_COAL_ORE,
  TERRAIN_COPPER_ORE,
  TERRAIN_IRON_ORE,
} from '../config';
import { createEntity } from '../entity/createEntity';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import { getDrillOutput } from './getDrillOutput';

describe('getDrillOutput', () => {
  it('mỗi ô quặng dưới máy đào = 0.5 item/s; ưu tiên loại quặng chiếm đa số', () => {
    const map = createEnvironmentMap(20, 20);
    map.terrain[5 * 20 + 5] = TERRAIN_IRON_ORE;
    map.terrain[5 * 20 + 6] = TERRAIN_IRON_ORE;
    map.terrain[6 * 20 + 5] = TERRAIN_COPPER_ORE;
    const drill = createEntity(BUILDING_DRILL, 5, 5);
    expect(getDrillOutput(drill, map)).toMatchObject({ itemsPerSecond: 1.5, itemType: ITEM_IRON });
  });

  it('không có quặng thì itemsPerSecond = 0', () => {
    const map = createEnvironmentMap(20, 20);
    const drill = createEntity(BUILDING_DRILL, 5, 5);
    expect(getDrillOutput(drill, map).itemsPerSecond).toBe(0);
  });

  it('1 ô đồng thì itemType là đồng và 0.5 item/s', () => {
    const map = createEnvironmentMap(20, 20);
    map.terrain[5 * 20 + 5] = TERRAIN_COPPER_ORE;
    const drill = createEntity(BUILDING_DRILL, 5, 5);
    expect(getDrillOutput(drill, map).itemType).toBe(ITEM_COPPER);
    expect(getDrillOutput(drill, map).itemsPerSecond).toBe(0.5);
  });

  it('1 ô sắt thì itemType là sắt và 0.5 item/s', () => {
    const map = createEnvironmentMap(20, 20);
    map.terrain[5 * 20 + 5] = TERRAIN_IRON_ORE;
    const drill = createEntity(BUILDING_DRILL, 5, 5);
    expect(getDrillOutput(drill, map).itemType).toBe(ITEM_IRON);
    expect(getDrillOutput(drill, map).itemsPerSecond).toBe(0.5);
  });

  it('quặng nằm trong tường: máy đào không lấy được, máy khoan tường lấy 5 item/s ở ô trước mặt', () => {
    const map = createEnvironmentMap(20, 20);
    map.terrain[5 * 20 + 5] = TERRAIN_COAL_ORE;
    map.wall[5 * 20 + 5] = ENV_WALL_STONE;
    expect(getDrillOutput(createEntity(BUILDING_DRILL, 5, 5), map).itemsPerSecond).toBe(0);
    expect(getDrillOutput(createEntity(BUILDING_WALL_DRILL, 5, 6, 0), map)).toEqual({ itemsPerSecond: 5, itemType: ITEM_COAL });
    expect(getDrillOutput(createEntity(BUILDING_WALL_DRILL, 5, 6, 1), map).itemsPerSecond).toBe(0);

    map.wall[5 * 20 + 5] = 0;
    expect(getDrillOutput(createEntity(BUILDING_WALL_DRILL, 5, 6, 0), map).itemsPerSecond).toBe(0);
    expect(getDrillOutput(createEntity(BUILDING_DRILL, 5, 5), map)).toEqual({ itemsPerSecond: 0.5, itemType: ITEM_COAL });
  });
});
