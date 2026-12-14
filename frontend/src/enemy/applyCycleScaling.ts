import { ENEMY_DAMAGE_PER_CYCLE, ENEMY_HP_PER_CYCLE } from '../config';
import type { Entity } from '../types';

/**
 * Số cycle đã qua của một wave (một cycle = một vòng lịch wave).
 * @param waveNumber Số wave đếm từ 1, tăng liên tục qua các vòng.
 * @param wavesPerCycle Số wave trong lịch.
 * @returns 0 ở vòng đầu, 1 ở vòng thứ hai...
 */
export function getWaveCycle(waveNumber: number, wavesPerCycle: number): number {
  return wavesPerCycle > 0 ? Math.max(0, Math.floor((waveNumber - 1) / wavesPerCycle)) : 0;
}

/** Tăng máu và damage của một con quái vừa sinh theo cycle (tăng tuyến tính trên chỉ số gốc). */
export function applyCycleScaling(enemy: Entity, cycle: number): void {
  const maxHp = Math.round((enemy.maxHp ?? enemy.hp) * (1 + ENEMY_HP_PER_CYCLE * cycle));
  enemy.maxHp = maxHp;
  enemy.hp = maxHp;
  enemy.enemyDamageScale = 1 + ENEMY_DAMAGE_PER_CYCLE * cycle;
}
