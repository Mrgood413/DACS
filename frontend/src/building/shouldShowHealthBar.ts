import { HEALTH_BAR_HOVER_RADIUS, isEnemyType, TILE_SIZE } from '../config';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import type { Entity, Point } from '../types';

export function shouldShowHealthBar(entity: Entity, mouseWorld: Point | null): boolean {
  if (isEnemyType(entity.type) && entity.hp < entity.maxHp) {
    return true;
  }
  if (getEntityDefinition(entity.type).group === 'Unit') {
    return false;
  }
  if (entity.constructing || entity.hp < entity.maxHp) {
    return true;
  }
  if (mouseWorld === null) {
    return false;
  }
  const centerX = (entity.x + entity.width / 2) * TILE_SIZE;
  const centerY = (entity.y + entity.height / 2) * TILE_SIZE;
  const distance = Math.hypot(mouseWorld.x - centerX, mouseWorld.y - centerY);
  return distance <= HEALTH_BAR_HOVER_RADIUS * TILE_SIZE;
}
