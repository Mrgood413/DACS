import { describe, expect, it } from 'vitest';
import { ENV_WALL_STONE } from '../config';
import { createEnemy } from '../entity/createEnemy';
import { createStartingEntities } from '../entity/createStartingEntities';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import { updateEnemyAI } from './enemyAI';
import { pushStuckEnemy, STUCK_SECONDS } from './pushStuckEnemy';

describe('pushStuckEnemy', () => {
  it('quái bị đá vây kín đứng yên 30 giây thì được đẩy về phía core rồi tự đi tiếp', () => {
    const map = createEnvironmentMap(30, 30);
    for (const [x, y] of [[4, 4], [5, 4], [6, 4], [4, 5], [6, 5], [4, 6], [5, 6], [6, 6]]) {
      map.wall[y * map.width + x] = ENV_WALL_STONE;
    }
    const core = { x: 20, y: 20 };
    const entities = createStartingEntities(core);
    const enemy = createEnemy(entities, 5, 5, 1);
    enemy.enemyState = 'seeking';
    entities.push(enemy);
    const run = (seconds: number) => {
      for (let time = 0; time < seconds; time += 0.1) {
        updateEnemyAI(enemy, entities, map, 0.1);
        pushStuckEnemy(enemy, core, 0.1);
      }
    };

    run(STUCK_SECONDS - 1);
    expect([enemy.x, enemy.y]).toEqual([5, 5]);
    run(30);
    expect(enemy.enemyState).toBe('attacking');
  });
});
