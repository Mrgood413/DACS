import { describe, expect, it } from 'vitest';
import { BUILDING_IRON_WALL, BUILDING_TURRET, MAP_HEIGHT, MAP_WIDTH, TURRET_MAX_AMMO, UNIT_BUG } from '../config';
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
import type { SpawnGroupRuntime, SpawnNodeGroup, SpawnNodeGroupRuntime } from './types';
import { createWaveTemplates, SPAWN_NODE_GROUPS } from './waveConfig';
import { createWaveRuntime, updateWave } from './waveManager';

describe('wave spawn -> tìm đường -> tấn công nhà chính (tích hợp thực tế)', () => {
  it('wave 1 spawn 4 bug, đi từ spawn node vào hành lang tới sát nhà chính (tầm 0.5 ô) và gây 1 HP/giây', () => {
    const map = createLaneEnvironment(createEnvironmentMap(MAP_WIDTH, MAP_HEIGHT));
    const entities = createStartingEntities(getLaneLayout(map.width, map.height).core);
    const core = entities[0];
    expect(core.hp).toBe(100);

    const waveTemplates = createWaveTemplates();
    const wave = { ...waveTemplates[0], preWaveDelaySeconds: 0 };
    const runtime = createWaveRuntime(wave);
    runtime.waitingBeforeFirstWave = false;

    const groupRuntimes = new Map<number, SpawnGroupRuntime>();
    const nodeGroupRuntimes = new Map<number, SpawnNodeGroupRuntime>();
    const spawnNodeGroups = SPAWN_NODE_GROUPS as SpawnNodeGroup[];

    const dt = 0.1;
    // Chạy giả lập 50 giây: đủ thời gian spawn hết 2 group (cách 2s), đi hết hành lang (~89 ô ở tốc độ 2 ô/s ≈ 44.5s + 2s trễ group 2),
    // và cả 4 bug bắt đầu tấn công Core.
    for (let step = 0; step < 500; step++) {
      if (!runtime.completed) {
        updateWave(wave, runtime, entities, map, spawnNodeGroups, groupRuntimes, nodeGroupRuntimes, dt);
      }
      for (const entity of entities) {
        if (entity.type === UNIT_BUG) {
          updateEnemyAI(entity, entities, map, dt);
        }
      }
    }

    const bugs = entities.filter((e) => e.type === UNIT_BUG);
    expect(bugs).toHaveLength(4);
    expect(bugs.every((b) => b.enemyState === 'attacking')).toBe(true);

    // Core phải bị mất máu từ các đòn 1 HP/s.
    const hpAfter45s = core.hp;
    expect(hpAfter45s).toBeLessThan(100);

    // Trong đúng 1 giây tiếp theo, 4 bug đang tấn công đều đặn gây thêm đúng 4 damage (1 HP mỗi con/giây).
    for (let step = 0; step < 10; step++) {
      for (const bug of bugs) {
        updateEnemyAI(bug, entities, map, dt);
      }
    }
    expect(core.hp).toBe(hpAfter45s - 4);
  });

  it('trụ súng có đạn sẽ bắn hạ bug trong tầm trước khi bug chạm Core', () => {
    const map = createLaneEnvironment(createEnvironmentMap(MAP_WIDTH, MAP_HEIGHT));
    const entities = createStartingEntities(getLaneLayout(map.width, map.height).core);
    const core = entities[0];

    const turret = { ...createEntity(BUILDING_TURRET, 49, 68), id: 10 };
    turret.ammo = TURRET_MAX_AMMO;
    entities.push(turret);

    const bug = createEnemy(entities, 49, 55, 1);
    bug.hp = 3;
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
    expect(turret.ammo).toBe(TURRET_MAX_AMMO - 3);
    expect(core.hp).toBe(100);
  });

  it('đường tới Core bị tường chặn kín → bug tìm tới block yếu nhất, phá vỡ và tiếp tục tới Core', () => {
    const map = createLaneEnvironment(createEnvironmentMap(MAP_WIDTH, MAP_HEIGHT));
    const layout = getLaneLayout(map.width, map.height);
    const entities = createStartingEntities(layout.core);
    const core = entities[0];

    // Dựng tường kín ngang hành lang tại y = 65; ô x = 54 yếu chỉ còn 5 HP (các ô khác 100 HP).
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

    // Cho bug di chuyển tới ô yếu (54, 64), phá wall 5 HP (mất ~5s), rồi đi tiếp tới Core (48, 75).
    for (let step = 0; step < 250; step++) {
      updateEnemyAI(bug, entities, map, 0.1);
    }

    // Ô tường yếu nhất ở (54, 65) đã bị phá hoàn toàn, các tường khác còn nguyên, và bug đã tới tấn công Core.
    expect(entities.some((e) => e.id === weakWallId)).toBe(false);
    expect(entities.filter((e) => e.type === BUILDING_IRON_WALL)).toHaveLength(
      layout.corridorRight - layout.corridorLeft,
    );
    expect(bug.enemyState).toBe('attacking');
    expect(core.hp).toBeLessThan(100);
  });

  it('enemy bước qua border y=0 lập tức tiến xuống hành lang và tự vòng qua tường xây giữa đường', () => {
    const map = createLaneEnvironment(createEnvironmentMap(MAP_WIDTH, MAP_HEIGHT));
    const layout = getLaneLayout(map.width, map.height);
    const entities = createStartingEntities(layout.core);
    const core = entities[0];

    const bug = createEnemy(entities, 43, -1, 1);
    bug.enemySpawnDirection = { x: 0, y: 1 };
    entities.push(bug);

    // Sau 2 giây: bug phải đã bước qua border (y > 1) tiến thẳng xuống hành lang, không đứng yên hay đi ngang ở y=0.
    for (let step = 0; step < 20; step++) {
      updateEnemyAI(bug, entities, map, 0.1);
    }
    expect(bug.y).toBeGreaterThan(2);
    expect(bug.enemyState).toBe('moving');

    // Đặt một đoạn tường chắn ngay phía trước bug (x = 41..46 tại y = 10), vẫn chừa lối bên phải.
    let nextId = 50;
    for (let x = 41; x <= 46; x++) {
      entities.push({ ...createEntity(BUILDING_IRON_WALL, x, 10), id: nextId++ });
    }

    // Bug tiếp tục di chuyển vòng qua đoạn tường và tới tấn công Core (không bị đứng im).
    for (let step = 0; step < 450; step++) {
      updateEnemyAI(bug, entities, map, 0.1);
    }
    expect(bug.enemyState).toBe('attacking');
    expect(core.hp).toBeLessThan(100);
  });
});
