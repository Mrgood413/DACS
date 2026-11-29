import { describe, expect, it } from 'vitest';
import { BUILDING_TURRET, MAP_HEIGHT, MAP_WIDTH, TURRET_MAX_AMMO, UNIT_BUG } from '../config';
import { updateEnemyAI } from '../enemy/enemyAI';
import { createEntity } from '../entity/createEntity';
import { createStartingEntities } from '../entity/createStartingEntities';
import { updateBullets } from '../logistics/updateBullets';
import { updateTurrets } from '../logistics/updateTurrets';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import { createLaneEnvironment } from '../map/createLaneEnvironment';
import { getLaneLayout } from '../map/getLaneLayout';
import type { SpawnGroupRuntime, SpawnNodeGroup, SpawnNodeGroupRuntime } from '../spawn/types';
import { createWaveTemplates, SPAWN_NODE_GROUPS } from '../spawn/waveConfig';
import { createWaveRuntime, isWaveCompleted, updateWave } from '../spawn/waveManager';
import type { Bullet } from '../types';
import { shouldTriggerGameOver } from './createGameOverModal';
import { shouldTriggerVictory } from './createVictoryModal';

describe('tích hợp điều kiện thắng / thua trận đấu', () => {
  it('khi kẻ địch phá hết máu nhà chính → kích hoạt màn hình thua', () => {
    const map = createLaneEnvironment(createEnvironmentMap(MAP_WIDTH, MAP_HEIGHT));
    const entities = createStartingEntities(getLaneLayout(map.width, map.height));
    const core = entities[0];
    core.hp = 10;

    const waveTemplates = createWaveTemplates();
    const wave = { ...waveTemplates[0], preWaveDelaySeconds: 0 };
    const runtime = createWaveRuntime(wave);
    runtime.waitingBeforeFirstWave = false;

    const groupRuntimes = new Map<number, SpawnGroupRuntime>();
    const nodeGroupRuntimes = new Map<number, SpawnNodeGroupRuntime>();
    const spawnNodeGroups = SPAWN_NODE_GROUPS as SpawnNodeGroup[];

    expect(shouldTriggerGameOver(entities)).toBe(false);

    const dt = 0.1;
    for (let step = 0; step < 600 && !shouldTriggerGameOver(entities); step++) {
      if (!isWaveCompleted(runtime)) {
        updateWave(wave, runtime, entities, map, spawnNodeGroups, groupRuntimes, nodeGroupRuntimes, dt);
      }
      for (const entity of [...entities]) {
        if (entity.type === UNIT_BUG) {
          updateEnemyAI(entity, entities, map, dt);
        }
      }
    }

    expect(core.hp).toBe(0);
    expect(shouldTriggerGameOver(entities)).toBe(true);
    expect(shouldTriggerVictory(0, waveTemplates.length, runtime, entities)).toBe(false);
  });

  it('khi tiêu diệt hết toàn bộ wave và không còn kẻ địch → kích hoạt màn hình thắng', () => {
    const map = createLaneEnvironment(createEnvironmentMap(MAP_WIDTH, MAP_HEIGHT));
    const entities = createStartingEntities(getLaneLayout(map.width, map.height));

    // Đặt 12 trụ súng (2 hàng x 6 trụ) ngay phía trên Core để mọi trụ đều bắn tới vùng tiếp cận Core.
    let nextId = 20;
    for (const y of [69, 71]) {
      for (const x of [43, 46, 48, 50, 52, 55]) {
        const turret = { ...createEntity(BUILDING_TURRET, x, y), id: nextId++ };
        turret.ammo = TURRET_MAX_AMMO;
        entities.push(turret);
      }
    }

    const waveTemplates = createWaveTemplates().map((w) => ({
      ...w,
      preWaveDelaySeconds: 0,
      interWaveIntervalSeconds: 20,
    }));
    let waveIndex = 0;
    let waveTemplate = waveTemplates[0];
    let waveRuntime = createWaveRuntime(waveTemplate);
    const groupRuntimes = new Map<number, SpawnGroupRuntime>();
    const nodeGroupRuntimes = new Map<number, SpawnNodeGroupRuntime>();
    const spawnNodeGroups = SPAWN_NODE_GROUPS as SpawnNodeGroup[];
    const bullets: Bullet[] = [];
    const nextBulletId = { current: 1 };

    const dt = 0.1;
    let kills = 0;
    for (let step = 0; step < 1500; step++) {
      const countBeforeSpawn = entities.length;
      if (!isWaveCompleted(waveRuntime)) {
        updateWave(waveTemplate, waveRuntime, entities, map, spawnNodeGroups, groupRuntimes, nodeGroupRuntimes, dt);
        for (let i = countBeforeSpawn; i < entities.length; i++) {
          if (entities[i].type === UNIT_BUG) {
            entities[i].hp = 4;
            entities[i].maxHp = 4;
          }
        }
      } else if (waveIndex < waveTemplates.length - 1) {
        waveRuntime.interWaveAccumulator += dt;
        if (waveRuntime.interWaveAccumulator >= waveTemplate.interWaveIntervalSeconds) {
          waveIndex++;
          waveTemplate = waveTemplates[waveIndex];
          waveRuntime = createWaveRuntime(waveTemplate);
          waveRuntime.waitingBeforeFirstWave = false;
          groupRuntimes.clear();
          nodeGroupRuntimes.clear();
        }
      }

      updateTurrets(entities, dt, bullets, nextBulletId);
      kills += updateBullets(bullets, entities, dt).length;
      for (const entity of [...entities]) {
        if (entity.type === UNIT_BUG && entities.includes(entity)) {
          updateEnemyAI(entity, entities, map, dt);
        }
      }

      // Nạp lại đạn nếu trụ sắp cạn để mô phỏng dây chuyền tiếp đạn liên tục.
      for (const entity of entities) {
        if (entity.type === BUILDING_TURRET && (entity.ammo ?? 0) === 0) {
          entity.ammo = TURRET_MAX_AMMO;
        }
      }

      if (shouldTriggerVictory(waveIndex, waveTemplates.length, waveRuntime, entities)) {
        break;
      }
    }

    expect(waveIndex).toBe(waveTemplates.length - 1);
    expect(isWaveCompleted(waveRuntime)).toBe(true);
    expect(entities.some((e) => e.type === UNIT_BUG)).toBe(false);
    expect(kills).toBe(12);
    expect(shouldTriggerGameOver(entities)).toBe(false);
    expect(shouldTriggerVictory(waveIndex, waveTemplates.length, waveRuntime, entities)).toBe(true);
  });
});
