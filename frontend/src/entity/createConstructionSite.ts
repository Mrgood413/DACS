import type { Entity, EntityType } from '../types';
import { createEntity } from './createEntity';

export function createConstructionSite(id: number, type: EntityType, x: number, y: number, rotation = 0): Entity {
  const entity = createEntity(type, x, y, rotation);
  entity.id = id;
  entity.hp = 0;
  entity.constructing = true;
  return entity;
}
