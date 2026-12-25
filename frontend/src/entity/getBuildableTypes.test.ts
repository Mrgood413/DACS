import { describe, expect, it } from 'vitest';
import {
  BUILDING_CONVEYOR,
  BUILDING_CORE,
  BUILDING_ELECTRIC_TURRET,
  BUILDING_JUNCTION,
  BUILDING_POWER_NODE,
  BUILDING_ROUTER,
  BUILDING_WINDMILL,
  STAT_BY_BUILDING,
} from '../config';
import { getBuildableTypes } from './getBuildableTypes';
import { getEntityDefinition } from './getEntityDefinition';

describe('getBuildableTypes', () => {
  it('có 19 loại công trình, mỗi loại xây được đều có trong bảng thông số', () => {
    const types = getBuildableTypes();
    expect(types).toHaveLength(19);
    expect(types.every((type) => STAT_BY_BUILDING[type]?.cost != null)).toBe(true);
    expect(types[0]).toBe(BUILDING_CONVEYOR);
    expect(types[1]).toBe(BUILDING_ROUTER);
    expect(types[2]).toBe(BUILDING_JUNCTION);
    expect(types).toContain(BUILDING_WINDMILL);
    expect(types).toContain(BUILDING_POWER_NODE);
    expect(types).toContain(BUILDING_ELECTRIC_TURRET);
  });

  it('không có nhà chính và không có đơn vị — chỉ công trình', () => {
    const types = getBuildableTypes();
    expect(types).not.toContain(BUILDING_CORE);
    for (const type of types) {
      expect(getEntityDefinition(type).group).toBe('Architecture');
    }
  });

  it('không trùng loại', () => {
    const types = getBuildableTypes();
    expect(new Set(types).size).toBe(types.length);
  });

  it('trả mảng mới: sửa kết quả không làm hỏng lần gọi sau', () => {
    getBuildableTypes().pop();
    expect(getBuildableTypes()).toHaveLength(19);
  });
});
