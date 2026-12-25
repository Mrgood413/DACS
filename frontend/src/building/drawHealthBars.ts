import type { Graphics } from 'pixi.js';
import {
  AMMO_BAR_BACKGROUND_COLOR,
  AMMO_BAR_COLOR,
  ENEMY_HEALTH_BAR_COLOR,
  HEALTH_BAR_BACKGROUND_COLOR,
  HEALTH_BAR_COLOR,
  HEALTH_BAR_HEIGHT,
  HEALTH_BAR_OFFSET,
  isEnemyType,
  TILE_SIZE,
  TURRET_STATS,
} from '../config';
import type { Entity, Point } from '../types';
import { shouldShowHealthBar } from './shouldShowHealthBar';

export function drawHealthBars(
  graphics: Graphics,
  entities: Entity[],
  mouseWorld: Point | null,
): void {
  graphics.clear();
  const hpWorkIds = new Set(
    entities.flatMap((entity) => (entity.work && entity.work.action !== 'build' ? [entity.work.targetId] : [])),
  );
  for (const entity of entities) {
    if (!shouldShowHealthBar(entity, mouseWorld)) {
      continue;
    }
    const x = entity.x * TILE_SIZE;
    const y = (entity.y + entity.height) * TILE_SIZE + HEALTH_BAR_OFFSET;
    const width = entity.width * TILE_SIZE;
    const turret = TURRET_STATS[entity.type];
    if (turret !== undefined && !entity.constructing && !hpWorkIds.has(entity.id)) {
      const maxAmmo = entity.maxAmmo ?? 0;
      const ammo = entity.ammo ?? 0;
      const ratio =
        turret.kind !== 'bullet'
          ? (entity.powerEfficiency ?? 0)
          : maxAmmo > 0
            ? Math.max(0, Math.min(1, ammo / maxAmmo))
            : 0;
      graphics.rect(x, y, width, HEALTH_BAR_HEIGHT).fill(AMMO_BAR_BACKGROUND_COLOR);
      if (ratio > 0) {
        graphics.rect(x, y, width * ratio, HEALTH_BAR_HEIGHT).fill(AMMO_BAR_COLOR);
      }
    } else {
      const ratio = entity.maxHp > 0 ? Math.max(0, Math.min(1, entity.hp / entity.maxHp)) : 0;
      const fillColor = isEnemyType(entity.type) ? ENEMY_HEALTH_BAR_COLOR : HEALTH_BAR_COLOR;
      graphics.rect(x, y, width, HEALTH_BAR_HEIGHT).fill(HEALTH_BAR_BACKGROUND_COLOR);
      if (ratio > 0) {
        graphics.rect(x, y, width * ratio, HEALTH_BAR_HEIGHT).fill(fillColor);
      }
    }
  }
}
