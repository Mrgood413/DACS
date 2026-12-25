import { describe, expect, it } from 'vitest';
import { BUILDING_CORE, BUILDING_COPPER_WALL, ENV_WALL_NONE, UNIT_BUG, UNIT_SNAIL } from '../config';
import { createEntity } from '../entity/createEntity';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import type { Entity } from '../types';
import { canReach, updateEnemyAI } from './enemyAI';
import { separateEnemies } from './separateEnemies';

const core = (): Entity => ({ ...createEntity(BUILDING_CORE, 15, 9), id: 1 });
const makeEnemy = (id: number, x: number, y: number, extra: Partial<Entity> = {}): Entity => ({
  ...createEntity(UNIT_BUG, x, y),
  id,
  enemyRadius: 0.5,
  enemyState: 'moving',
  enemyTargetId: 1,
  enemyPath: [{ x: x + 1, y }],
  enemyPathIndex: 0,
  ...extra,
});
const distance = (a: Entity, b: Entity): number => Math.hypot(a.x - b.x, a.y - b.y);
const separate = (entities: Entity[], map = createEnvironmentMap(20, 20), steps = 60): void => {
  for (let i = 0; i < steps; i++) {
    separateEnemies(entities, map, 1 / 30);
  }
};

describe('separateEnemies', () => {
  it('hai con trùng đúng một điểm vẫn tách ra', () => {
    const [a, b] = [makeEnemy(2, 5, 5), makeEnemy(3, 5, 5)];
    separate([core(), a, b]);
    expect(distance(a, b)).toBeGreaterThan(0.75);
  });

  it('con đứng xa nhau thì không bị đẩy', () => {
    const [a, b] = [makeEnemy(2, 5, 5), makeEnemy(3, 7, 5)];
    separate([core(), a, b]);
    expect([a.x, a.y, b.x, b.y]).toEqual([5, 5, 7, 5]);
  });

  it('con to bị đẩy ít hơn con nhỏ', () => {
    const snail = makeEnemy(2, 5, 5, { type: UNIT_SNAIL, enemyRadius: 0.875 });
    const small = makeEnemy(3, 5, 5, { x: 5.3, enemyRadius: 0.25 });
    separate([core(), snail, small]);
    expect(Math.abs(snail.x - 5)).toBeLessThan(Math.abs(small.x - 5.3));
  });

  it('không đẩy vào tường địa hình hay công trình', () => {
    const map = createEnvironmentMap(20, 20);
    for (let x = 0; x < 20; x++) {
      map.wall[4 * 20 + x] = ENV_WALL_NONE + 1;
    }
    const wall = { ...createEntity(BUILDING_COPPER_WALL, 5, 6), id: 9 };
    const enemies = [2, 3, 4, 5].map((id) => makeEnemy(id, 5, 5));
    separate([core(), wall, ...enemies], map);
    for (const enemy of enemies) {
      const tile = [Math.floor(enemy.x + 0.5), Math.floor(enemy.y + 0.5)];
      expect(tile[1]).not.toBe(4);
      expect(tile).not.toEqual([5, 6]);
    }
  });

  it('con đang đánh không bị đẩy ra khỏi tầm đánh', () => {
    const map = createEnvironmentMap(20, 20);
    const home = core();
    const enemies = [2, 3, 4, 5, 6].map((id) => makeEnemy(id, 14, 10, { enemyState: 'attacking' }));
    separate([home, ...enemies], map);
    expect(enemies.every((enemy) => canReach(enemy, home, map))).toBe(true);
    expect(distance(enemies[0], enemies[1])).toBeGreaterThan(0);
  });

  it('đám đông dồn một chỗ vẫn tới được nhà chính', () => {
    const map = createEnvironmentMap(20, 20);
    const home = core();
    const enemies = [2, 3, 4, 5, 6, 7].map((id) => makeEnemy(id, 2, 10, { enemyState: 'seeking', enemyPath: [] }));
    const entities = [home, ...enemies];
    for (let i = 0; i < 30 * 15; i++) {
      for (const enemy of enemies) {
        updateEnemyAI(enemy, entities, map, 1 / 30);
      }
      home.hp = home.maxHp;
      separateEnemies(entities, map, 1 / 30);
    }
    expect(enemies.every((enemy) => enemy.enemyState === 'attacking')).toBe(true);
  });
});
