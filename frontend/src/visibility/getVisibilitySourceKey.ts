import { isEnemyType } from '../config';
import type { Entity } from '../types';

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
