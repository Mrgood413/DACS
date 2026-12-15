import { ENEMY_MAX_SPAWNS, ENEMY_SPAWN_INTERVAL, isEnemyType } from '../config';
import { createEnemy } from '../entity/createEnemy';
import { getRandomSpawnNode, getSpawnPosition } from '../map/enemySpawnNode';
import { updateEnemyAI } from '../enemy/enemyAI';
import type { Entity, EnvironmentMap } from '../types';

export function updateEnemies(
  entities: Entity[],
  map: EnvironmentMap,
  enemySpawnAccumulator: number,
  deltaSeconds: number,
): number {
  enemySpawnAccumulator += deltaSeconds;

  const currentEnemies = entities.filter((e) => isEnemyType(e.type));
  if (currentEnemies.length < ENEMY_MAX_SPAWNS && enemySpawnAccumulator >= ENEMY_SPAWN_INTERVAL) {
    enemySpawnAccumulator = 0;
    const node = getRandomSpawnNode();
    const pos = getSpawnPosition(node, map.width, map.height);
    const newEnemy = createEnemy(entities, pos.x, pos.y, entities.length + 1);
    entities.push(newEnemy);
  }

  for (const enemy of entities) {
    if (isEnemyType(enemy.type)) {
      updateEnemyAI(enemy, entities, map, deltaSeconds);
    }
  }

  return enemySpawnAccumulator;
}
