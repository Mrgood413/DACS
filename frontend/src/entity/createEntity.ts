import {
  BUILDING_ELECTRIC_TURRET,
  BUILDING_MAX_HP,
  BUILDING_TURRET,
  DEFAULT_MAX_HP,
  TURRET_MAX_AMMO,
} from '../config';
import type { Entity, EntityType } from '../types';
import { getEntityDefinition } from './getEntityDefinition';

export function createEntity(type: EntityType, x: number, y: number, rotation = 0): Entity {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0) {
    throw new Error('Toạ độ thực thể không hợp lệ');
  }
  const definition = getEntityDefinition(type);
  const normalizedRotation = definition.rotatable ? ((Math.round(rotation) % 4) + 4) % 4 : 0;
  const entity: Entity = {
    id: 0,
    type,
    x,
    y,
    width: definition.width,
    height: definition.height,
    rotation: normalizedRotation,
    hp: BUILDING_MAX_HP[type] ?? DEFAULT_MAX_HP,
    maxHp: BUILDING_MAX_HP[type] ?? DEFAULT_MAX_HP,
    constructing: false,
  };
  if (type === BUILDING_TURRET) {
    entity.ammo = 0;
    entity.maxAmmo = TURRET_MAX_AMMO;
    entity.cooldown = 0;
  } else if (type === BUILDING_ELECTRIC_TURRET) {
    entity.cooldown = 0;
  }
  return entity;
}
