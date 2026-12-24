import type { Entity, Point } from '../types';
import { getEnemySpeed } from './enemyAI';

export const STUCK_SECONDS = 30;

export function pushStuckEnemy(enemy: Entity, core: Point, deltaSeconds: number): void {
  if (enemy.enemyState !== 'seeking') {
    enemy.enemyStuckSeconds = 0;
    return;
  }
  enemy.enemyStuckSeconds = (enemy.enemyStuckSeconds ?? 0) + deltaSeconds;
  if (enemy.enemyStuckSeconds < STUCK_SECONDS) {
    return;
  }
  const dx = core.x - enemy.x;
  const dy = core.y - enemy.y;
  const distance = Math.hypot(dx, dy);
  const step = Math.min(distance, getEnemySpeed(enemy) * deltaSeconds);
  if (distance > 0) {
    enemy.x += (dx / distance) * step;
    enemy.y += (dy / distance) * step;
  }
}
