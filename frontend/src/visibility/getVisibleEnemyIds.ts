import { isEnemyType } from '../config';
import type { Entity } from '../types';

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
