import { describe, expect, it } from 'vitest';
import { BUILDING_CONVEYOR, BUILDING_CORE, BUILDING_TURRET, ITEM_COPPER, ITEM_IRON, BUILDING_STEEL_FURNACE, getStorage, ITEM_COAL } from '../config';
import { createEntity } from '../entity/createEntity';
import type { ConveyorItems, CoreResources } from '../types';
import { getConveyorTarget } from './getConveyorTarget';
import { tryDeliverItem } from './tryDeliverItem';

describe('tryDeliverItem', () => {
  it('trụ súng nhận đồng: mỗi đồng vào kho đạn, tối đa bằng storage; từ chối sắt', () => {
    const turret = createEntity(BUILDING_TURRET, 1, 0);
    turret.id = 11;
    const conveyor = createEntity(BUILDING_CONVEYOR, 0, 0, 1);
    const items: ConveyorItems = new Map();
    const resources: CoreResources = new Map();
    const target = getConveyorTarget(conveyor, [conveyor, turret]);

    expect(tryDeliverItem(target, ITEM_COPPER, conveyor, items, resources)).toBe(true);
    expect(turret.ammo).toBe(1);
    expect(tryDeliverItem(target, ITEM_IRON, conveyor, items, resources)).toBe(false);
    expect(turret.ammo).toBe(1);
    for (let i = 0; i < getStorage(BUILDING_TURRET); i++) {
      tryDeliverItem(target, ITEM_COPPER, conveyor, items, resources);
    }
    expect(turret.ammo).toBe(10);
    expect(tryDeliverItem(target, ITEM_COPPER, conveyor, items, resources)).toBe(false);
  });

  it('lò thép chỉ nhận than và sắt, mỗi loại tối đa 4', () => {
    const furnace = { ...createEntity(BUILDING_STEEL_FURNACE, 1, 0), id: 11 };
    const conveyor = createEntity(BUILDING_CONVEYOR, 0, 0, 1);
    const target = getConveyorTarget(conveyor, [conveyor, furnace]);
    const give = (item: number) => tryDeliverItem(target, item, conveyor, new Map(), new Map());
    expect(give(ITEM_COPPER)).toBe(false);
    expect([1, 2, 3, 4, 5].map(() => give(ITEM_COAL))).toEqual([true, true, true, true, false]);
    expect(give(ITEM_IRON)).toBe(true);
    expect(furnace.inventory).toEqual(new Map([[ITEM_COAL, 4], [ITEM_IRON, 1]]));
  });

  it('nhà chính nhận mọi loại vào kho', () => {
    const core = createEntity(BUILDING_CORE, 0, 0);
    core.id = 10;
    const conveyor = createEntity(BUILDING_CONVEYOR, 0, 3, 0);
    const items: ConveyorItems = new Map();
    const resources: CoreResources = new Map();
    const target = getConveyorTarget(conveyor, [conveyor, core]);

    expect(tryDeliverItem(target, ITEM_COPPER, conveyor, items, resources)).toBe(true);
    expect(tryDeliverItem(target, ITEM_IRON, conveyor, items, resources)).toBe(true);
    expect(resources.get(ITEM_COPPER)).toBe(1);
    expect(resources.get(ITEM_IRON)).toBe(1);
  });

  it('băng chuyền khác nhận theo khoảng trống phía đuôi, không giới hạn 1 item/ô', () => {
    const first = createEntity(BUILDING_CONVEYOR, 0, 0, 2);
    first.id = 1;
    const second = createEntity(BUILDING_CONVEYOR, 0, 1, 2);
    second.id = 2;
    const items: ConveyorItems = new Map();
    const resources: CoreResources = new Map();
    const target = getConveyorTarget(first, [first, second]);

    expect(tryDeliverItem(target, ITEM_COPPER, first, items, resources)).toBe(true);
    expect(items.get(second.id)).toEqual([{ type: ITEM_COPPER, progress: 0 }]);

    expect(tryDeliverItem(target, ITEM_IRON, first, items, resources)).toBe(false);

    const existing = items.get(second.id);
    if (existing !== undefined) {
      existing[0].progress = 0.4;
    }
    expect(tryDeliverItem(target, ITEM_IRON, first, items, resources)).toBe(true);
    expect(items.get(second.id)).toEqual([
      { type: ITEM_IRON, progress: 0 },
      { type: ITEM_COPPER, progress: 0.4 },
    ]);
  });

  it('không có đích thì trả false', () => {
    const conveyor = createEntity(BUILDING_CONVEYOR, 0, 0, 1);
    const target = getConveyorTarget(conveyor, [conveyor]);
    expect(tryDeliverItem(target, ITEM_COPPER, conveyor, new Map(), new Map())).toBe(false);
  });
});
