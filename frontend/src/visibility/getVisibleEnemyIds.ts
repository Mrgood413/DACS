import { isEnemyType } from '../config';
import type { Entity } from '../types';

/**
 * Lấy ID kẻ địch có ô trung tâm nằm trong vùng nhìn thấy.
 * @param entities Các thực thể hiện có.
 * @param visibility Mảng tầm nhìn phẳng theo kích thước map.
 * @param mapWidth Chiều rộng map tính bằng ô.
 * @returns Tập ID kẻ địch đang nhìn thấy.
 */
export function getVisibleEnemyIds(
  entities: Entity[],
  visibility: Uint8Array,
  mapWidth: number,
): Set<number> {
  const visibleIds = new Set<number>();
  for (const entity of entities) {
    if (!isEnemyType(entity.type)) {
      continue;
    }
    const x = Math.floor(entity.x + entity.width / 2);
    const y = Math.floor(entity.y + entity.height / 2);
    if (x >= 0 && x < mapWidth && y >= 0 && y * mapWidth + x < visibility.length) {
      if (visibility[y * mapWidth + x] === 1) {
        visibleIds.add(entity.id);
      }
    }
  }
  return visibleIds;
}
