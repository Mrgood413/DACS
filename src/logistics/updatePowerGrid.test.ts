import { describe, expect, it } from 'vitest';
import {
  BUILDING_ELECTRIC_TURRET,
  BUILDING_POWER_NODE,
  BUILDING_TURRET,
  BUILDING_WINDMILL,
  ELECTRIC_TURRET_CHARGE_RATE,
  ELECTRIC_TURRET_POWER_DEMAND,
  POWER_NODE_RANGE,
  TURRET_MAX_AMMO,
  WINDMILL_POWER_OUTPUT,
} from '../config';
import { createEntity } from '../entity/createEntity';
import { canPowerConnect, updatePowerGrid } from './updatePowerGrid';

describe('updatePowerGrid', () => {
  it('cối xay gió không nối trực tiếp tới trụ súng điện nếu thiếu trụ cột nối điện', () => {
    const windmill = { ...createEntity(BUILDING_WINDMILL, 2, 2), id: 1 };
    const arcTurret = { ...createEntity(BUILDING_ELECTRIC_TURRET, 4, 2), id: 2 };

    expect(canPowerConnect(windmill, arcTurret)).toBe(false);
    const grid = updatePowerGrid([windmill, arcTurret], 2);
    expect(grid.links).toHaveLength(0);
    expect(arcTurret.powered).toBe(false);
    expect(arcTurret.ammo).toBe(0);
  });

  it('nối chuỗi nhiều trụ cột nối điện truyền điện từ cối xay gió tới trụ súng điện ở xa', () => {
    const windmill = { ...createEntity(BUILDING_WINDMILL, 0, 0), id: 1 }; // center (1, 1)
    const pole1 = { ...createEntity(BUILDING_POWER_NODE, 5, 1), id: 2 }; // center (5.5, 1.5), dist ~4.53 <= 6
    const pole2 = { ...createEntity(BUILDING_POWER_NODE, 10, 1), id: 3 }; // center (10.5, 1.5), dist 5 <= 6
    const arcTurret = { ...createEntity(BUILDING_ELECTRIC_TURRET, 14, 1), id: 4 }; // center (14.5, 1.5), dist 4 <= 6
    const entities = [windmill, pole1, pole2, arcTurret];

    const grid = updatePowerGrid(entities, 2);
    expect(grid.totalGenerated).toBe(WINDMILL_POWER_OUTPUT);
    expect(grid.totalDemand).toBe(ELECTRIC_TURRET_POWER_DEMAND);
    expect(grid.links.length).toBeGreaterThanOrEqual(3);
    expect(grid.links.every((l) => l.active)).toBe(true);
    expect(arcTurret.powered).toBe(true);
    // 2s * 0.5 ammo/s = +1 đạn
    expect(arcTurret.ammo).toBe(Math.floor(2 * ELECTRIC_TURRET_CHARGE_RATE));
  });

  it('cụm chỉ có trụ cột nối điện và trụ điện (chưa nối cối xay gió) → dây idle, không nạp đạn', () => {
    const pole = { ...createEntity(BUILDING_POWER_NODE, 2, 2), id: 1 };
    const arcTurret = { ...createEntity(BUILDING_ELECTRIC_TURRET, 5, 2), id: 2 };

    const grid = updatePowerGrid([pole, arcTurret], 4);
    expect(grid.links).toEqual([{ fromId: 1, toId: 2, active: false }]);
    expect(pole.powered).toBe(false);
    expect(arcTurret.powered).toBe(false);
    expect(arcTurret.ammo).toBe(0);
  });

  it('vượt quá tầm POWER_NODE_RANGE hoặc công trình đang xây → không nối dây', () => {
    const windmill = { ...createEntity(BUILDING_WINDMILL, 0, 0), id: 1 };
    const farPole = { ...createEntity(BUILDING_POWER_NODE, Math.ceil(POWER_NODE_RANGE) + 2, 0), id: 2 };
    const buildingPole = { ...createEntity(BUILDING_POWER_NODE, 3, 0), id: 3, constructing: true };

    expect(canPowerConnect(windmill, farPole)).toBe(false);
    expect(canPowerConnect(windmill, buildingPole)).toBe(false);
  });

  it('khi nhiều trụ súng điện chia tải vượt công suất → hiệu suất giảm tỉ lệ và không vượt quá maxAmmo', () => {
    const windmill = { ...createEntity(BUILDING_WINDMILL, 5, 5), id: 1 }; // 10 output
    const pole = { ...createEntity(BUILDING_POWER_NODE, 7, 5), id: 2 };
    const t1 = { ...createEntity(BUILDING_ELECTRIC_TURRET, 8, 4), id: 3 };
    const t2 = { ...createEntity(BUILDING_ELECTRIC_TURRET, 8, 5), id: 4 };
    const t3 = { ...createEntity(BUILDING_ELECTRIC_TURRET, 8, 6), id: 5 };
    const t4 = { ...createEntity(BUILDING_ELECTRIC_TURRET, 8, 7), id: 6 };
    const regularTurret = { ...createEntity(BUILDING_TURRET, 6, 4), id: 7 };
    // 4 electric turrets * 4 demand = 16 demand -> 10 / 16 = 0.625 efficiency -> 0.5 * 0.625 = 0.3125/s -> 4s = 1.25 -> +1 ammo
    const entities = [windmill, pole, t1, t2, t3, t4, regularTurret];

    updatePowerGrid(entities, 4);
    expect(t1.ammo).toBe(1);
    expect(regularTurret.ammo).toBe(0);

    // Nạp lâu cũng không vượt quá TURRET_MAX_AMMO
    for (let i = 0; i < 40; i++) {
      updatePowerGrid(entities, 1);
    }
    expect(t1.ammo).toBe(TURRET_MAX_AMMO);
  });
});
