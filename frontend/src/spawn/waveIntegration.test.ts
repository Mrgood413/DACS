import { describe, expect, it } from 'vitest';
import {
  BUILDING_IRON_WALL,
  BUILDING_TURRET,
  MAP_HEIGHT,
  MAP_WIDTH,
  TURRET_DAMAGE,
  TURRET_MAX_AMMO,
  UNIT_BUG,
} from '../config';
import { updateEnemyAI } from '../enemy/enemyAI';
import { createEnemy } from '../entity/createEnemy';
import { createEntity } from '../entity/createEntity';
import { createStartingEntities } from '../entity/createStartingEntities';
import { updateBullets } from '../logistics/updateBullets';
import { updateTurrets } from '../logistics/updateTurrets';
import type { Bullet } from '../types';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import { createLaneEnvironment } from '../map/createLaneEnvironment';
import { getLaneLayout } from '../map/getLaneLayout';

describe('wave spawn -> tìm đường -> tấn công nhà chính (tích hợp thực tế)', () => {
  it('trụ súng có đạn sẽ bắn hạ bug trong tầm trước khi bug chạm Core', () => {
    const map = createLaneEnvironment(createEnvironmentMap(MAP_WIDTH, MAP_HEIGHT));
    const entities = createStartingEntities(getLaneLayout(map.width, map.height).core);
    const core = entities[0];

    const turret = { ...createEntity(BUILDING_TURRET, 49, 68), id: 10 };
    turret.ammo = TURRET_MAX_AMMO;
    entities.push(turret);

    const bug = createEnemy(entities, 49, 55, 1);
    bug.hp = 2 * TURRET_DAMAGE;
    bug.enemyState = 'seeking';
    entities.push(bug);

    const bullets: Bullet[] = [];
    for (let step = 0; step < 150; step++) {
      updateTurrets(entities, 0.1, bullets);
      updateBullets(bullets, entities, 0.1);
      for (const entity of [...entities]) {
        if (entity.type === UNIT_BUG) {
          updateEnemyAI(entity, entities, map, 0.1);
        }
      }
    }

    expect(entities.some((e) => e.id === bug.id)).toBe(false);
    expect(turret.ammo).toBe(TURRET_MAX_AMMO - 2);
    expect(core.hp).toBe(1000);
  });

  it('đường tới Core bị tường chặn kín → bug tìm tới block yếu nhất, phá vỡ và tiếp tục tới Core', () => {
    const map = createLaneEnvironment(createEnvironmentMap(MAP_WIDTH, MAP_HEIGHT));
    const layout = getLaneLayout(map.width, map.height);
    const entities = createStartingEntities(layout.core);
    const core = entities[0];

    let nextId = 100;
    let weakWallId = -1;
    for (let x = layout.corridorLeft; x <= layout.corridorRight; x++) {
      const wall = { ...createEntity(BUILDING_IRON_WALL, x, 65), id: nextId++ };
      if (x === 54) {
        wall.hp = 5;
        weakWallId = wall.id;
      }
      entities.push(wall);
    }

    const bug = createEnemy(entities, 48, 60, 1);
    bug.enemyState = 'seeking';
    entities.push(bug);

    for (let step = 0; step < 250; step++) {
      updateEnemyAI(bug, entities, map, 0.1);
    }

    expect(entities.some((e) => e.id === weakWallId)).toBe(false);
    expect(entities.filter((e) => e.type === BUILDING_IRON_WALL)).toHaveLength(
      layout.corridorRight - layout.corridorLeft,
    );
    expect(bug.enemyState).toBe('attacking');
    expect(core.hp).toBeLessThan(1000);
  });

  it('enemy bước qua border y=0 lập tức tiến xuống hành lang và tự vòng qua tường xây giữa đường', () => {
    const map = createLaneEnvironment(createEnvironmentMap(MAP_WIDTH, MAP_HEIGHT));
    const layout = getLaneLayout(map.width, map.height);
    const entities = createStartingEntities(layout.core);
    const core = entities[0];

    const bug = createEnemy(entities, 43, -1, 1);
    bug.enemySpawnDirection = { x: 0, y: 1 };
    entities.push(bug);

    for (let step = 0; step < 20; step++) {
      updateEnemyAI(bug, entities, map, 0.1);
    }
    expect(bug.y).toBeGreaterThan(2);
    expect(bug.enemyState).toBe('moving');

    let nextId = 50;
    for (let x = 41; x <= 46; x++) {
      entities.push({ ...createEntity(BUILDING_IRON_WALL, x, 10), id: nextId++ });
    }

    for (let step = 0; step < 450; step++) {
      updateEnemyAI(bug, entities, map, 0.1);
    }
    expect(bug.enemyState).toBe('attacking');
    expect(core.hp).toBeLessThan(1000);
  });
});
