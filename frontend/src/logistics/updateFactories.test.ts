import { describe, expect, it } from 'vitest';
import {
  BUILDING_CONVEYOR,
  BUILDING_GLASS_FURNACE,
  BUILDING_POWER_PLANT,
  BUILDING_STEEL_FURNACE,
  ITEM_COAL,
  ITEM_CRYSTAL,
  ITEM_GLASS,
  ITEM_IRON,
  ITEM_STEEL,
} from '../config';
import { createEntity } from '../entity/createEntity';
import type { ConveyorItems, Entity } from '../types';
import { updateFactories } from './updateFactories';

const block = (type: number, inventory: [number, number][], powerEfficiency = 1): Entity => ({
  ...createEntity(type, 5, 5),
  id: 1,
  inventory: new Map(inventory),
  powerEfficiency,
});

const step = (entities: Entity[], seconds: number, items: ConveyorItems = new Map()) =>
  updateFactories(entities, items, new Map(), seconds, () => 0);

describe('updateFactories', () => {
  it('lò thép: 4 than + 4 sắt thành 1 thép sau 1 giây, đẩy ra băng chuyền kề bên', () => {
    const furnace = block(BUILDING_STEEL_FURNACE, [[ITEM_COAL, 4], [ITEM_IRON, 4]]);
    const belt = { ...createEntity(BUILDING_CONVEYOR, 7, 5, 1), id: 2 };
    const items: ConveyorItems = new Map();
    step([furnace, belt], 0.1, items);
    expect(furnace.working).toBe(true);
    expect([...furnace.inventory!.values()]).toEqual([0, 0]);
    step([furnace, belt], 0.9, items);
    expect(items.get(2) ?? []).toHaveLength(0);
    step([furnace, belt], 0.1, items);
    expect(items.get(2)?.map((item) => item.type)).toEqual([ITEM_STEEL]);
    expect(furnace.working).toBe(false);
  });

  it('không có chỗ đẩy ra thì giữ thành phẩm và không nấu mẻ mới', () => {
    const furnace = block(BUILDING_GLASS_FURNACE, [[ITEM_CRYSTAL, 8]]);
    step([furnace], 0.1);
    step([furnace], 1);
    furnace.inventory!.set(ITEM_CRYSTAL, 8);
    step([furnace], 1);
    expect(furnace.storedItems).toBe(1);
    expect(furnace.working).toBe(false);
    expect(furnace.inventory!.get(ITEM_CRYSTAL)).toBe(8);

    const belt = { ...createEntity(BUILDING_CONVEYOR, 7, 5, 1), id: 2 };
    const items: ConveyorItems = new Map();
    step([furnace, belt], 0.1, items);
    expect(items.get(2)?.[0].type).toBe(ITEM_GLASS);
    expect(furnace.working).toBe(true);
  });

  it('thiếu điện thì chậm theo tỉ lệ, mất điện thì đứng yên', () => {
    const inputs: [number, number][] = [[ITEM_COAL, 4], [ITEM_IRON, 4]];
    const half = block(BUILDING_STEEL_FURNACE, inputs, 0.5);
    step([half], 0.1);
    step([half], 1);
    expect(half.craftProgress).toBeCloseTo(0.5);

    const off = block(BUILDING_STEEL_FURNACE, inputs, 0);
    step([off], 1);
    expect(off.working).toBe(false);
    expect(off.inventory!.get(ITEM_COAL)).toBe(4);
  });

  it('nhà máy điện: đủ 6 than mới chạy, chạy 5 giây rồi tắt', () => {
    const plant = block(BUILDING_POWER_PLANT, [[ITEM_COAL, 5]]);
    step([plant], 0.1);
    expect(plant.working).toBe(false);
    plant.inventory!.set(ITEM_COAL, 6);
    step([plant], 0.1);
    expect(plant.working).toBe(true);
    expect(plant.inventory!.get(ITEM_COAL)).toBe(0);
    step([plant], 4.9);
    expect(plant.working).toBe(true);
    step([plant], 0.2);
    expect(plant.working).toBe(false);
  });
});
