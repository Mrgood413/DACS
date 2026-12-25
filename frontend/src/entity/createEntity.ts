import { DEFAULT_MAX_HP, getStorage, STAT_BY_BUILDING, TURRET_STATS } from '../config';
import type { Entity, EntityType } from '../types';
import { getEntityDefinition } from './getEntityDefinition';

export function createEntity(type: EntityType, x: number, y: number, rotation = 0): Entity {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0) {
    throw new Error('Toạ độ thực thể không hợp lệ');
  }
  const definition = getEntityDefinition(type);
  const normalizedRotation = definition.rotatable ? ((Math.round(rotation) % 4) + 4) % 4 : 0;
  const maxHp = STAT_BY_BUILDING[type]?.health ?? DEFAULT_MAX_HP;
  const entity: Entity = {
    id: 0,
    type,
    x,
    y,
    width: definition.width,
    height: definition.height,
    rotation: normalizedRotation,
    hp: maxHp,
    maxHp,
    constructing: false,
  };
  const turret = TURRET_STATS[type];
  if (turret !== undefined) {
    entity.cooldown = 0;
    if (turret.kind === 'bullet') {
      entity.ammo = 0;
      entity.maxAmmo = getStorage(type);
    }
  }
  return entity;
}
