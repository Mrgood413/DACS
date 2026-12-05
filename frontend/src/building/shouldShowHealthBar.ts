import { HEALTH_BAR_HOVER_RADIUS, isEnemyType, TILE_SIZE } from '../config';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import type { Entity, Point } from '../types';

/**
 * Cho biết có vẽ thanh máu dưới công trình hoặc enemy đang bị thương không.
 * - Drone hoặc enemy đầy máu: không.
 * - Enemy (bug) đã mất máu: luôn hiện để người chơi thấy sát thương từ trụ súng.
 * - Công trình đang xây hoặc mất máu: luôn hiện.
 * - Công trình đã xây xong và đầy máu: chỉ hiện khi chuột cách tâm công trình không quá HEALTH_BAR_HOVER_RADIUS ô.
 * @param entity Thực thể cần xét.
 * @param mouseWorld Vị trí chuột trong thế giới (pixel), hoặc null khi chuột không ở trên map.
 * @returns true nếu cần vẽ thanh máu.
 */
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
