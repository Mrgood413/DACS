import type { Entity } from '../types';

export function getNextEntityId(entities: Entity[]): number {
  let maxId = 0;
  for (const entity of entities) {
    if (entity.id > maxId) {
      maxId = entity.id;
    }
  }
  return maxId + 1;
}
