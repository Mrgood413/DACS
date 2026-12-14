import { describe, expect, it } from 'vitest';
import { createEnemy } from '../entity/createEnemy';
import { applyCycleScaling, getWaveCycle } from './applyCycleScaling';

describe('tăng sức quái theo cycle', () => {
  it('đổi cycle sau mỗi vòng lịch wave', () => {
    expect([1, 5, 6, 11].map((wave) => getWaveCycle(wave, 5))).toEqual([0, 0, 1, 2]);
    expect(getWaveCycle(3, 0)).toBe(0);
  });

  it('vòng đầu giữ chỉ số gốc, mỗi cycle thêm 30% máu và 10% damage', () => {
    const first = createEnemy([], 0, 0, 1);
    applyCycleScaling(first, 0);
    expect([first.hp, first.enemyDamageScale]).toEqual([30, 1]);

    const third = createEnemy([], 0, 0, 1);
    applyCycleScaling(third, 2);
    expect([third.hp, third.maxHp]).toEqual([48, 48]);
    expect(third.enemyDamageScale).toBeCloseTo(1.2);
  });
});
