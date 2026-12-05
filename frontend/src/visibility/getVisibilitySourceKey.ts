import { isEnemyType } from '../config';
import type { Entity } from '../types';

/**
 * Tạo khóa đổi khi một nguồn nhìn thấy hoặc vị trí ô nguồn thay đổi.
 * @param entities Các thực thể hiện có.
 * @returns Khóa xác định vị trí các nguồn nhìn thấy theo ô.
 */
export function getVisibilitySourceKey(entities: Entity[]): string {
  return entities
    .filter((entity) => !isEnemyType(entity.type))
    .map((entity) => {
      const centerX = Math.floor(entity.x + entity.width / 2);
      const centerY = Math.floor(entity.y + entity.height / 2);
      return `${entity.id}:${entity.type}:${centerX}:${centerY}`;
    })
    .sort()
    .join('|');
}
