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
import type { Entity } from '../types';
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

  /** Trụ nối ở (10, 10) và các cối xay / trụ điện đặt rời nhau quanh nó. */
  const at = (type: number, x: number, y: number, id: number) => ({ ...createEntity(type, x, y), id });
  const pairsOf = (entities: Entity[]) => updatePowerGrid(entities).links.map((link) => [link.fromId, link.toId]);

  it('cụm 3×3: toả nhánh từ khối gần nhất, không chạy một mạch hay nhảy qua khối khác', () => {
    const mills = Array.from({ length: 9 }, (_, i) => at(BUILDING_WINDMILL, 9 + (i % 3), 6 + Math.floor(i / 3), i + 1));
    expect(pairsOf([...mills, at(BUILDING_POWER_NODE, 10, 10, 10)])).toEqual([
      [10, 8],
      [8, 7],
      [8, 9],
      [8, 5],
      [7, 4],
      [9, 6],
      [5, 2],
      [4, 1],
      [6, 3],
    ]);
  });

  it('trụ mới nối khối gần nhất rồi đi tiếp từng khối gần nhau, hết cụm thì quay lại trụ', () => {
    const entities = [
      at(BUILDING_ELECTRIC_TURRET, 12, 10, 1),
      at(BUILDING_ELECTRIC_TURRET, 13, 10, 2),
      at(BUILDING_ELECTRIC_TURRET, 14, 10, 3),
      at(BUILDING_ELECTRIC_TURRET, 6, 10, 4),
      at(BUILDING_POWER_NODE, 10, 10, 5),
    ];
    expect(pairsOf(entities)).toEqual([
      [5, 1],
      [1, 2],
      [2, 3],
      [5, 4],
    ]);
  });

  it('khối xây sau nối vào khối gần nhất trong cụm, dây cũ giữ nguyên', () => {
    const entities = [
      at(BUILDING_POWER_NODE, 10, 10, 1),
      at(BUILDING_ELECTRIC_TURRET, 12, 10, 2),
      at(BUILDING_ELECTRIC_TURRET, 14, 10, 3),
    ];
    expect(pairsOf(entities)).toEqual([
      [1, 2],
      [2, 3],
    ]);
  });

  it('khối nối tiếp không vượt ra ngoài vòng tròn của trụ nối', () => {
    const edge = 10 + POWER_NODE_RANGE;
    const entities = [
      at(BUILDING_POWER_NODE, 10, 10, 1),
      at(BUILDING_ELECTRIC_TURRET, edge, 10, 2),
      at(BUILDING_ELECTRIC_TURRET, edge + 1, 10, 3),
    ];
    expect(pairsOf(entities)).toEqual([[1, 2]]);
  });

  it('nằm giữa hai vòng tròn thì ưu tiên điểm gần nhất, bằng nhau thì cái xây trước', () => {
    const left = at(BUILDING_POWER_NODE, 5, 5, 1);
    const right = at(BUILDING_POWER_NODE, 17, 5, 2);
    expect(pairsOf([left, right, at(BUILDING_ELECTRIC_TURRET, 12, 5, 3)])).toEqual([[2, 3]]);
    expect(pairsOf([left, right, at(BUILDING_ELECTRIC_TURRET, 11, 5, 3)])).toEqual([[1, 3]]);
  });

  it('trụ nối chừa một dây cho trụ khác; hết chỗ thì khối nối tiếp vào khối gần nhất', () => {
    const spots = [[7, 10], [13, 10], [10, 7], [10, 13], [6, 6], [14, 14]];
    const turrets = spots.map(([x, y], i) => at(BUILDING_ELECTRIC_TURRET, x, y, 2 + i));
    const grid = updatePowerGrid([at(BUILDING_POWER_NODE, 10, 10, 1), ...turrets, at(BUILDING_POWER_NODE, 10, 3, 20)]);
    const poleLinks = grid.links.filter((link) => link.fromId === 1 || link.toId === 1);

    expect(poleLinks).toHaveLength(POWER_NODE_MAX_LINKS);
    expect(grid.links).toContainEqual(expect.objectContaining({ fromId: 1, toId: 20 }));
    expect(grid.links.filter((link) => link.toId === 7)).toHaveLength(1);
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
