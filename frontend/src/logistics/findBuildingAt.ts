import { getEntityDefinition } from '../entity/getEntityDefinition';
import type { Entity, EntityType, Point } from '../types';

export function findBuildingAt(entities: Entity[], x: number, y: number, type?: EntityType): Entity | undefined {
  return entities.find(
    (entity) =>
      (type === undefined || entity.type === type) &&
      x >= entity.x &&
      x < entity.x + entity.width &&
      y >= entity.y &&
      y < entity.y + entity.height &&
      getEntityDefinition(entity.type).group === 'Architecture',
  );
}
