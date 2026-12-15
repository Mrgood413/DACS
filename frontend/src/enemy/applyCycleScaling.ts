import { ENEMY_DAMAGE_PER_CYCLE, ENEMY_HP_PER_CYCLE } from '../config';
import type { Entity } from '../types';

export function getWaveCycle(waveNumber: number, wavesPerCycle: number): number {
  return wavesPerCycle > 0 ? Math.max(0, Math.floor((waveNumber - 1) / wavesPerCycle)) : 0;
}

export function applyCycleScaling(enemy: Entity, cycle: number): void {
  const maxHp = Math.round((enemy.maxHp ?? enemy.hp) * (1 + ENEMY_HP_PER_CYCLE * cycle));
  enemy.maxHp = maxHp;
  enemy.hp = maxHp;
  enemy.enemyDamageScale = 1 + ENEMY_DAMAGE_PER_CYCLE * cycle;
}
