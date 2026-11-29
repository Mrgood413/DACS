import { describe, expect, it } from 'vitest';
import { BUILDING_ELECTRIC_TURRET, BUILDING_TURRET } from '../config';
import {
  addTurretShotEffects,
  type TurretShotEffect,
  updateTurretShotEffects,
} from './drawTurretShots';

describe('drawTurretShots', () => {
  it('thêm hiệu ứng đạn và tự xoá khi hết thời lượng', () => {
    const effects: TurretShotEffect[] = [];
    addTurretShotEffects(effects, [
      {
        turretId: 1,
        turretType: BUILDING_TURRET,
        fromX: 0,
        fromY: 0,
        toX: 100,
        toY: 0,
        targetId: 2,
        damage: 10,
        killed: false,
      },
      {
        turretId: 3,
        turretType: BUILDING_ELECTRIC_TURRET,
        fromX: 0,
        fromY: 0,
        toX: 0,
        toY: 100,
        targetId: 4,
        damage: 10,
        killed: false,
      },
    ]);

    expect(effects).toHaveLength(2);
    updateTurretShotEffects(effects, 0.17);
    expect(effects).toHaveLength(1);
    expect(effects[0].turretType).toBe(BUILDING_ELECTRIC_TURRET);

    updateTurretShotEffects(effects, 0.05);
    expect(effects).toHaveLength(0);
  });
});
