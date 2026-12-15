import type { Graphics } from 'pixi.js';
import {
  isEnemyType,
  MINIMAP_BACKGROUND_COLOR,
  MINIMAP_ENEMY_COLOR,
  MINIMAP_OWN_COLOR,
  UNIT_DRONE,
} from '../config';
import type { Entity } from '../types';

const MIN_DOT = 2;
const MIN_ENEMY_DOT = 3;

export function drawMinimapEntities(
  graphics: Graphics,
  entities: readonly Entity[],
  visibleEnemyIds: ReadonlySet<number>,
  tilePx: number,
): void {
  graphics.clear();
  const own = entities.filter((entity) => !isEnemyType(entity.type) && entity.type !== UNIT_DRONE);
  const enemies = entities.filter(
    (entity) => isEnemyType(entity.type) && visibleEnemyIds.has(entity.id) && entity.x >= 0 && entity.y >= 0,
  );
  const dot = (entity: Entity, min: number, grow: number, color: number): void => {
    graphics
      .rect(
        entity.x * tilePx - grow,
        entity.y * tilePx - grow,
        Math.max(min, entity.width * tilePx) + grow * 2,
        Math.max(min, entity.height * tilePx) + grow * 2,
      )
      .fill(color);
  };
  for (const entity of own) {
    dot(entity, MIN_DOT, 1, MINIMAP_BACKGROUND_COLOR);
  }
  for (const entity of own) {
    dot(entity, MIN_DOT, 0, MINIMAP_OWN_COLOR);
  }
  for (const entity of enemies) {
    dot(entity, MIN_ENEMY_DOT, 0, MINIMAP_ENEMY_COLOR);
  }
}
