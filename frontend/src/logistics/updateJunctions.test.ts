import { describe, expect, it } from 'vitest';
import {
  BUILDING_BANNER,
  BUILDING_CORE,
  BUILDING_JUNCTION,
  BUILDING_TURRET,
  ITEM_COPPER,
  ITEM_IRON,
  CONVEYOR_ITEM_SPACING, JUNCTION_CAPACITY,
} from '../config';
import { createConstructionSite } from '../entity/createConstructionSite';
import { createEntity } from '../entity/createEntity';
import type { ConveyorItems, CoreResources } from '../types';
import { getConveyorTarget } from './getConveyorTarget';
import { tryDeliverItem } from './tryDeliverItem';
import { updateConveyors } from './updateConveyors';
import { updateJunctions } from './updateJunctions';

describe('updateJunctions', () => {
  it('hai băng chuyền giao cắt nhau qua junction đi thẳng đúng tuyến, không trộn lẫn hàng hóa', () => {
    // Tuyến ngang (trái -> phải): (4,5) -> junction (5,5) -> (6,5) chở Đồng
    // Tuyến dọc (trên -> dưới): (5,4) -> junction (5,5) -> (5,6) chở Sắt
    const leftConv = createEntity(BUILDING_BANNER, 4, 5, 1);
    leftConv.id = 1;
    const rightConv = createEntity(BUILDING_BANNER, 6, 5, 1);
    rightConv.id = 2;

    const topConv = createEntity(BUILDING_BANNER, 5, 4, 2);
    topConv.id = 3;
    const bottomConv = createEntity(BUILDING_BANNER, 5, 6, 2);
    bottomConv.id = 4;

    const junction = createEntity(BUILDING_JUNCTION, 5, 5);
    junction.id = 5;

    const entities = [leftConv, rightConv, topConv, bottomConv, junction];
    const items: ConveyorItems = new Map([
      [leftConv.id, [{ type: ITEM_COPPER, progress: 1 }]],
      [topConv.id, [{ type: ITEM_IRON, progress: 1 }]],
    ]);
    const resources: CoreResources = new Map();

    // Bước 1: 2 băng chuyền đầu vào đẩy item vào junction.
    updateConveyors(entities, items, resources, 0);
    expect(items.has(leftConv.id)).toBe(false);
    expect(items.has(topConv.id)).toBe(false);
    expect(junction.junctionBuffers?.get(1)).toEqual([{ type: ITEM_COPPER, progress: 0 }]);
    expect(junction.junctionBuffers?.get(2)).toEqual([{ type: ITEM_IRON, progress: 0 }]);

    // Bước 2: cập nhật junction đủ thời gian để vượt qua 1 ô (1 / 1.2s -> dùng 1s).
    updateJunctions(entities, items, resources, 1);

    // Đồng chỉ sang rightConv, Sắt chỉ sang bottomConv — không trộn lẫn.
    expect(items.get(rightConv.id)).toEqual([{ type: ITEM_COPPER, progress: 0 }]);
    expect(items.get(bottomConv.id)).toEqual([{ type: ITEM_IRON, progress: 0 }]);
    expect(junction.junctionBuffers?.size).toBe(0);
  });

  it('một tuyến bị nghẽn đầu ra không làm tắc tuyến vuông góc còn lại', () => {
    // Tuyến ngang bị nghẽn (không có băng chuyền ra bên phải), tuyến dọc vẫn thoát bình thường.
    const leftConv = createEntity(BUILDING_BANNER, 4, 5, 1);
    leftConv.id = 1;
    const topConv = createEntity(BUILDING_BANNER, 5, 4, 2);
    topConv.id = 2;
    const bottomConv = createEntity(BUILDING_BANNER, 5, 6, 2);
    bottomConv.id = 3;
    const junction = createEntity(BUILDING_JUNCTION, 5, 5);
    junction.id = 4;

    const entities = [leftConv, topConv, bottomConv, junction];
    const items: ConveyorItems = new Map([
      [leftConv.id, [{ type: ITEM_COPPER, progress: 1 }]],
      [topConv.id, [{ type: ITEM_IRON, progress: 1 }]],
    ]);
    const resources: CoreResources = new Map();

    updateConveyors(entities, items, resources, 0);
    updateJunctions(entities, items, resources, 1);

    // Đồng dừng lại ở cuối làn ngang trong junction, Sắt vẫn thoát ra bottomConv.
    expect(junction.junctionBuffers?.get(1)).toEqual([{ type: ITEM_COPPER, progress: 1 }]);
    expect(items.get(bottomConv.id)).toEqual([{ type: ITEM_IRON, progress: 0 }]);
    expect(junction.junctionBuffers?.has(2)).toBe(false);
  });

  it('giới hạn sức chứa mỗi làn là JUNCTION_CAPACITY', () => {
    const leftConv = createEntity(BUILDING_BANNER, 4, 5, 1);
    leftConv.id = 1;
    const junction = createEntity(BUILDING_JUNCTION, 5, 5);
    junction.id = 2;

    const items: ConveyorItems = new Map();
    const resources: CoreResources = new Map();
    const target = getConveyorTarget(leftConv, [leftConv, junction]);

    for (let i = 0; i < JUNCTION_CAPACITY; i++) {
      // Nhích các item cũ về phía trước để đuôi trống đủ một khoảng cách khi test đầy sức chứa.
      const lane = junction.junctionBuffers?.get(1) ?? [];
      for (const item of lane) {
        item.progress = Math.min(1, item.progress + CONVEYOR_ITEM_SPACING);
      }
      expect(tryDeliverItem(target, ITEM_COPPER, leftConv, items, resources)).toBe(true);
    }
    expect(junction.junctionBuffers?.get(1)).toHaveLength(JUNCTION_CAPACITY);
    expect(tryDeliverItem(target, ITEM_COPPER, leftConv, items, resources)).toBe(false);
  });

  it('junction truyền thẳng vào trụ súng hoặc nhà chính ở đầu ra', () => {
    const leftConv = createEntity(BUILDING_BANNER, 4, 5, 1);
    leftConv.id = 1;
    const junction = createEntity(BUILDING_JUNCTION, 5, 5);
    junction.id = 2;
    const turret = createEntity(BUILDING_TURRET, 6, 5);
    turret.id = 3;

    const topConv = createEntity(BUILDING_BANNER, 5, 4, 2);
    topConv.id = 4;
    const core = createEntity(BUILDING_CORE, 4, 6); // chiếm (4..6, 6..8), có ô (5,6)
    core.id = 5;

    const entities = [leftConv, junction, turret, topConv, core];
    const items: ConveyorItems = new Map([
      [leftConv.id, [{ type: ITEM_COPPER, progress: 1 }]],
      [topConv.id, [{ type: ITEM_IRON, progress: 1 }]],
    ]);
    const resources: CoreResources = new Map();
    turret.ammoCharge = 1; // đã có sẵn 1 đồng, thêm 1 đồng là đủ 1 đạn

    updateConveyors(entities, items, resources, 0);
    updateJunctions(entities, items, resources, 1);

    expect(turret.ammo).toBe(1);
    expect(resources.get(ITEM_IRON)).toBe(1);
  });

  it('junction đang xây không nhận và không xử lý hàng hóa', () => {
    const leftConv = createEntity(BUILDING_BANNER, 4, 5, 1);
    leftConv.id = 1;
    const site = createConstructionSite(2, BUILDING_JUNCTION, 5, 5);

    expect(getConveyorTarget(leftConv, [leftConv, site]).kind).toBe('none');

    site.junctionBuffers = new Map([[1, [{ type: ITEM_COPPER, progress: 0 }]]]);
    updateJunctions([leftConv, site], new Map(), new Map(), 1);
    expect(site.junctionBuffers.get(1)?.[0]?.progress).toBe(0);
  });
});
