import { getEnemyStat, UNIT_BUG } from '../config';
import type { Entity, EntityType } from '../types';
import { getEntityDefinition } from './getEntityDefinition';
import { getNextEntityId } from './getNextEntityId';

export function createEnemy(
  entities: Entity[],
  x: number,
  y: number,
  spawnNodeId: number,
  enemyEntityType: EntityType = UNIT_BUG,
): Entity {
  const definition = getEntityDefinition(enemyEntityType);
  const maxHp = getEnemyStat(enemyEntityType).health;
  const entity: Entity = {
    id: getNextEntityId(entities),
    type: enemyEntityType,
    x,
    y,
    width: definition.width,
    height: definition.height,
    rotation: 0,
    hp: maxHp,
    maxHp,
    constructing: false,
    enemyState: 'spawning',
    enemyTargetId: 1,
    enemyPath: [],
    enemyPathIndex: 0,
    enemyLastAttackTime: 0,
    enemySpawnNodeId: spawnNodeId,
  };
  return entity;
}
