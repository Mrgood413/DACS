import type { Entity, EnvironmentMap } from '../types';

export function isEntityVisibleInMap(
  entity: Pick<Entity, 'x' | 'y' | 'width' | 'height'>,
  map: Pick<EnvironmentMap, 'width' | 'height'>,
): boolean {
  return (
    entity.x + entity.width > 0 &&
    entity.y + entity.height > 0 &&
    entity.x < map.width &&
    entity.y < map.height
  );
}
