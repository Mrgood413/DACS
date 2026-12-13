import { describe, expect, it } from 'vitest';
import {
  BUILDING_ELECTRIC_TURRET,
  BUILDING_POWER_NODE,
  BUILDING_WINDMILL,
  ELECTRIC_TURRET_POWER_DEMAND,
  POWER_NODE_RANGE,
  POWER_NODE_MAX_LINKS,
  WINDMILL_POWER_OUTPUT,
} from '../config';
import { createEntity } from '../entity/createEntity';
import { canPowerConnect, updatePowerGrid } from './updatePowerGrid';

describe('updatePowerGrid', () => {
  it('cối xay gió không nối trực tiếp tới trụ súng điện nếu thiếu trụ cột nối điện', () => {
    const windmill = { ...createEntity(BUILDING_WINDMILL, 2, 2), id: 1 };
    const arcTurret = { ...createEntity(BUILDING_ELECTRIC_TURRET, 4, 2), id: 2 };

    expect(canPowerConnect(windmill, arcTurret)).toBe(false);
    const grid = updatePowerGrid([windmill, arcTurret]);
    expect(grid.links).toHaveLength(0);
    expect(arcTurret.powered).toBe(false);
    expect(arcTurret.powerEfficiency).toBe(0);
  });

  it('nối chuỗi nhiều trụ cột nối điện truyền điện từ cối xay gió tới trụ súng điện ở xa', () => {
    const windmill = { ...createEntity(BUILDING_WINDMILL, 0, 0), id: 1 }; // center (1, 1)
    const pole1 = { ...createEntity(BUILDING_POWER_NODE, 5, 1), id: 2 }; // center (5.5, 1.5), dist ~4.53 <= 8
    const pole2 = { ...createEntity(BUILDING_POWER_NODE, 10, 1), id: 3 }; // center (10.5, 1.5), dist 5 <= 8
    const arcTurret = { ...createEntity(BUILDING_ELECTRIC_TURRET, 14, 1), id: 4 }; // center (14.5, 1.5), dist 4 <= 8
    const entities = [windmill, pole1, pole2, arcTurret];

    const grid = updatePowerGrid(entities);
    expect(grid.totalGenerated).toBe(WINDMILL_POWER_OUTPUT);
    expect(grid.totalDemand).toBe(ELECTRIC_TURRET_POWER_DEMAND);
    expect(grid.links.length).toBeGreaterThanOrEqual(3);
    expect(grid.links.every((l) => l.active)).toBe(true);
    expect(arcTurret.powered).toBe(true);
    // 1 cối xay gió 10 điện cho trụ cần 30 điện → chạy 1/3 công suất
    expect(arcTurret.powerEfficiency).toBeCloseTo(WINDMILL_POWER_OUTPUT / ELECTRIC_TURRET_POWER_DEMAND);
  });

  it('cụm chỉ có trụ cột nối điện và trụ điện (chưa nối cối xay gió) → dây idle, trụ điện không hoạt động', () => {
    const pole = { ...createEntity(BUILDING_POWER_NODE, 2, 2), id: 1 };
    const arcTurret = { ...createEntity(BUILDING_ELECTRIC_TURRET, 5, 2), id: 2 };

    const grid = updatePowerGrid([pole, arcTurret]);
    expect(grid.links).toEqual([{ fromId: 1, toId: 2, active: false }]);
    expect(pole.powered).toBe(false);
    expect(arcTurret.powered).toBe(false);
    expect(arcTurret.powerEfficiency).toBe(0);
  });

  it('vượt quá tầm POWER_NODE_RANGE hoặc công trình đang xây → không nối dây', () => {
    const windmill = { ...createEntity(BUILDING_WINDMILL, 0, 0), id: 1 };
    const farPole = { ...createEntity(BUILDING_POWER_NODE, Math.ceil(POWER_NODE_RANGE) + 2, 0), id: 2 };
    const buildingPole = { ...createEntity(BUILDING_POWER_NODE, 3, 0), id: 3, constructing: true };

    expect(canPowerConnect(windmill, farPole)).toBe(false);
    expect(canPowerConnect(windmill, buildingPole)).toBe(false);
  });

  it('đủ 3 cối xay gió → trụ điện 100%; 2 trụ điện dùng chung thì còn 50% (không tích điện)', () => {
    const pole = { ...createEntity(BUILDING_POWER_NODE, 5, 5), id: 1 };
    const mills = [0, 1, 2].map((i) => ({ ...createEntity(BUILDING_WINDMILL, 3 + i, 3), id: 2 + i }));
    const first = { ...createEntity(BUILDING_ELECTRIC_TURRET, 7, 5), id: 5 };

    updatePowerGrid([pole, ...mills, first]);
    expect(first.powerEfficiency).toBe(1);

    const second = { ...createEntity(BUILDING_ELECTRIC_TURRET, 7, 6), id: 6 };
    updatePowerGrid([pole, ...mills, first, second]);
    expect(first.powerEfficiency).toBeCloseTo(0.5);

    // Mất hết nguồn → dừng ngay, không còn điện dự trữ
    updatePowerGrid([pole, first, second]);
    expect(first.powerEfficiency).toBe(0);
  });

  it('trụ nối chừa một dây: nguồn phát / trụ điện chỉ dùng tối đa POWER_NODE_MAX_LINKS - 1 dây', () => {
    const pole = { ...createEntity(BUILDING_POWER_NODE, 10, 10), id: 1 };
    const turrets = Array.from({ length: POWER_NODE_MAX_LINKS }, (_, i) => ({
      ...createEntity(BUILDING_ELECTRIC_TURRET, 7 + i, 12),
      id: 2 + i,
    }));
    const otherPole = { ...createEntity(BUILDING_POWER_NODE, 10, 6), id: 20 };

    const full = updatePowerGrid([pole, ...turrets]);
    expect(full.links).toHaveLength(POWER_NODE_MAX_LINKS - 1);
    expect(full.links.some((link) => link.toId === turrets[POWER_NODE_MAX_LINKS - 1].id)).toBe(false);

    const grid = updatePowerGrid([pole, ...turrets, otherPole]);
    expect(grid.links).toContainEqual(expect.objectContaining({ fromId: pole.id, toId: otherPole.id }));
  });

  it('mỗi nguồn phát / trụ điện chỉ cắm một dây vào trụ nối gần nhất', () => {
    const near = { ...createEntity(BUILDING_POWER_NODE, 5, 5), id: 1 };
    const far = { ...createEntity(BUILDING_POWER_NODE, 11, 5), id: 2 };
    const mill = { ...createEntity(BUILDING_WINDMILL, 6, 6), id: 3 };
    const turret = { ...createEntity(BUILDING_ELECTRIC_TURRET, 10, 6), id: 4 };

    const grid = updatePowerGrid([near, far, mill, turret]);
    const linksOf = (id: number) => grid.links.filter((link) => link.fromId === id || link.toId === id);
    expect(linksOf(mill.id)).toHaveLength(1);
    expect(linksOf(turret.id)).toHaveLength(1);
    expect(grid.links).toHaveLength(3);
    expect(turret.powered).toBe(true);
  });

  it('các trụ nối đã chung lưới thì không kéo thêm dây vòng', () => {
    const poles = [0, 1, 2].map((i) => ({ ...createEntity(BUILDING_POWER_NODE, 5 + i * 2, 5), id: 1 + i }));
    expect(updatePowerGrid(poles).links).toHaveLength(2);
  });

  it('chế độ không giới hạn điện: trụ điện chạy 100% dù không có nguồn và dây', () => {
    const turret = { ...createEntity(BUILDING_ELECTRIC_TURRET, 5, 5), id: 1 };
    updatePowerGrid([turret], true);
    expect(turret.powered).toBe(true);
    expect(turret.powerEfficiency).toBe(1);
  });
});
