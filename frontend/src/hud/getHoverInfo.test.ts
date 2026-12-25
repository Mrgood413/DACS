import { describe, expect, it } from 'vitest';
import {
  BUILDING_CONVEYOR,
  BUILDING_ELECTRIC_TURRET,
  BUILDING_POWER_NODE,
  BUILDING_SORTER,
  BUILDING_TURRET,
  BUILDING_WINDMILL,
  ITEM_COPPER,
  ITEM_IRON,
} from '../config';
import { createEntity } from '../entity/createEntity';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import { getHoverInfo } from './getHoverInfo';

const map = createEnvironmentMap(20, 20);

describe('thông tin khi trỏ vào công trình', () => {
  it('ô trống → null; trụ súng → máu và đạn', () => {
    const turret = { ...createEntity(BUILDING_TURRET, 3, 3), id: 1, ammo: 4 };
    expect(getHoverInfo({ x: 0, y: 0 }, [turret], map, new Map(), new Map())).toBeNull();
    expect(getHoverInfo({ x: 3, y: 3 }, [turret], map, new Map(), new Map())).toEqual({
      title: 'Trụ súng',
      lines: ['Máu: 200/200', 'Đạn: 4/10 Đồng'],
    });
  });

  it('băng chuyền → đang chở gì, bao nhiêu', () => {
    const belt = { ...createEntity(BUILDING_CONVEYOR, 2, 2), id: 1 };
    const items = new Map([[1, [ITEM_COPPER, ITEM_IRON, ITEM_COPPER].map((type) => ({ type, progress: 0.5 }))]]);
    expect(getHoverInfo({ x: 2, y: 2 }, [belt], map, items, new Map())?.lines).toEqual([
      'Máu: 5/5',
      'Đang chở: 3/4',
      'Đồng 2 · Sắt 1',
    ]);
  });

  it('bộ lọc → đang lọc item nào, đủ gọn trong khung 4 dòng', () => {
    const sorter = { ...createEntity(BUILDING_SORTER, 3, 3), id: 1 };
    const lines = () =>
      getHoverInfo({ x: 3, y: 3 }, [sorter], map, new Map([[1, [{ type: ITEM_IRON, progress: 0 }]]]), new Map())?.lines;
    expect(lines()).toEqual(['Máu: 5/5', 'Đang lọc: chưa chọn', 'Đang chở: 1/4 · Sắt 1']);
    Object.assign(sorter, { filterItem: ITEM_COPPER });
    expect(lines()?.[1]).toBe('Đang lọc: Đồng');
  });

  it('công trình điện → công suất của cụm đang nối', () => {
    const entities = [
      { ...createEntity(BUILDING_WINDMILL, 1, 1), id: 1 },
      { ...createEntity(BUILDING_POWER_NODE, 3, 1), id: 2 },
      { ...createEntity(BUILDING_ELECTRIC_TURRET, 5, 1), id: 3, powerEfficiency: 1 / 3 },
    ];
    expect(getHoverInfo({ x: 5, y: 1 }, entities, map, new Map(), new Map())?.lines).toEqual([
      'Máu: 100/100',
      'Lưới điện: phát 10 / cần 50',
      'Hiệu suất: 33%',
    ]);
  });
});
