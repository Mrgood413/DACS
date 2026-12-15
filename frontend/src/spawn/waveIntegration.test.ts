import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BUILDING_IRON_WALL,
  BUILDING_TURRET,
  isEnemyType,
  MAP_HEIGHT,
  MAP_WIDTH,
  TURRET_DAMAGE,
  TURRET_MAX_AMMO,
  UNIT_BUG,
  UNIT_SMALL_SPIDER,
} from '../config';
import { updateEnemyAI } from '../enemy/enemyAI';
import { createEnemy } from '../entity/createEnemy';
import { createEntity } from '../entity/createEntity';
import { createStartingEntities } from '../entity/createStartingEntities';
import { isEntityVisibleInMap } from '../entity/isEntityVisibleInMap';
import { updateBullets } from '../logistics/updateBullets';
import { updateTurrets } from '../logistics/updateTurrets';
import type { Bullet } from '../types';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import { createLaneEnvironment } from '../map/createLaneEnvironment';
import { getLaneLayout } from '../map/getLaneLayout';
import { parseTiledMap } from '../map/parseTiledMap';
import type { SpawnGroupRuntime, SpawnNodeGroup, SpawnNodeGroupRuntime } from './types';
import { bindWavesToMap, createWaveTemplates, SPAWN_NODE_GROUPS } from './waveConfig';
import { createWaveRuntime, updateWave } from './waveManager';

describe('wave spawn -> tìm đường -> tấn công nhà chính (tích hợp thực tế)', () => {
  it('wave 1 spawn 1 spider, đi từ spawn node vào hành lang tới sát nhà chính (tầm 0.5 ô) và gây 30 HP/giây', () => {
    const map = createLaneEnvironment(createEnvironmentMap(MAP_WIDTH, MAP_HEIGHT));
    const entities = createStartingEntities(getLaneLayout(map.width, map.height).core);
    const core = entities[0];
    expect(core.hp).toBe(1000);

    const waveTemplates = createWaveTemplates();
    const wave = { ...waveTemplates[0], preWaveDelaySeconds: 0 };
    const runtime = createWaveRuntime(wave);
    runtime.waitingBeforeFirstWave = false;

    const groupRuntimes = new Map<number, SpawnGroupRuntime>();
    const nodeGroupRuntimes = new Map<number, SpawnNodeGroupRuntime>();
    const spawnNodeGroups = SPAWN_NODE_GROUPS as SpawnNodeGroup[];

    const dt = 0.1;
    for (let step = 0; step < 500; step++) {
      if (!runtime.completed) {
        updateWave(wave, runtime, entities, map, spawnNodeGroups, groupRuntimes, nodeGroupRuntimes, dt);
      }
      for (const entity of entities) {
        if (isEnemyType(entity.type)) {
          updateEnemyAI(entity, entities, map, dt);
        }
      }
    }

    const bugs = entities.filter((e) => isEnemyType(e.type));
    expect(bugs).toHaveLength(1);
    expect(bugs.every((b) => b.enemyState === 'attacking')).toBe(true);

    const hpAfter50s = core.hp;
    expect(hpAfter50s).toBeLessThan(1000);

    for (let step = 0; step < 10; step++) {
      for (const bug of bugs) {
        updateEnemyAI(bug, entities, map, dt);
      }
    }
    expect(core.hp).toBe(hpAfter50s - 30);
  });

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

  it('map-1: kiểm tra lịch 5 wave, khoảng nghỉ 10s giữa đợt và bot bước từ spawnnode edge qua nước tới Core', () => {
    const mapRaw = JSON.parse(readFileSync(resolve(process.cwd(), '../backend/maps/map-1/map.json'), 'utf8'));
    const waveRaw = JSON.parse(readFileSync(resolve(process.cwd(), '../backend/maps/map-1/wave.json'), 'utf8'));
    const parsedMap = parseTiledMap(mapRaw);
    const bundle = bindWavesToMap(waveRaw, parsedMap.spawnNodeGroups, parsedMap.mapId);

    expect(bundle.waves).toHaveLength(5);
    expect(bundle.waves[0].preWaveDelaySeconds).toBe(180);
    expect(bundle.waves[0].interWaveIntervalSeconds).toBe(300);
    expect(bundle.waves[1].interWaveIntervalSeconds).toBe(300);
    expect(bundle.waves[2].interWaveIntervalSeconds).toBe(420);
    expect(bundle.waves[3].interWaveIntervalSeconds).toBe(300);
    expect(bundle.waves[2].spawnGroups).toHaveLength(2);
    expect(bundle.waves[3].spawnGroups).toHaveLength(2);
    expect(bundle.waves[4].spawnGroups).toHaveLength(3);
    expect(bundle.waves.every((w) => w.interGroupIntervalSeconds === 10)).toBe(true);

    const entities = createStartingEntities(parsedMap.corePosition);
    const core = entities[0];
    const wave4 = bundle.waves[3];
    const runtime = createWaveRuntime(wave4);
    runtime.waitingBeforeFirstWave = false;
    const groupRuntimes = new Map<number, SpawnGroupRuntime>();
    const nodeGroupRuntimes = new Map<number, SpawnNodeGroupRuntime>();

    updateWave(wave4, runtime, entities, parsedMap.environment, parsedMap.spawnNodeGroups, groupRuntimes, nodeGroupRuntimes, 0.05);
    const batch1Enemies = entities.filter((e) => isEnemyType(e.type));
    expect(batch1Enemies.filter((e) => e.type === UNIT_BUG)).toHaveLength(4);
    expect(batch1Enemies.filter((e) => e.type === UNIT_SMALL_SPIDER)).toHaveLength(2);
    expect(batch1Enemies.every((e) => !isEntityVisibleInMap(e, parsedMap.environment))).toBe(true);

    const dt = 0.1;
    for (let step = 0; step < 90; step++) {
      updateWave(wave4, runtime, entities, parsedMap.environment, parsedMap.spawnNodeGroups, groupRuntimes, nodeGroupRuntimes, dt);
      for (const entity of entities) {
        if (isEnemyType(entity.type)) {
          updateEnemyAI(entity, entities, parsedMap.environment, dt);
        }
      }
    }
    expect(entities.filter((e) => isEnemyType(e.type))).toHaveLength(6);
    expect(batch1Enemies.every((e) => isEntityVisibleInMap(e, parsedMap.environment))).toBe(true);
    expect(batch1Enemies.every((e) => e.enemyState === 'moving' || e.enemyState === 'attacking')).toBe(true);

    for (let step = 0; step < 15; step++) {
      updateWave(wave4, runtime, entities, parsedMap.environment, parsedMap.spawnNodeGroups, groupRuntimes, nodeGroupRuntimes, dt);
      for (const entity of entities) {
        if (isEnemyType(entity.type)) {
          updateEnemyAI(entity, entities, parsedMap.environment, dt);
        }
      }
    }
    const allWave4Enemies = entities.filter((e) => isEnemyType(e.type));
    expect(allWave4Enemies.filter((e) => e.type === UNIT_BUG)).toHaveLength(6);
    expect(allWave4Enemies.filter((e) => e.type === UNIT_SMALL_SPIDER)).toHaveLength(10);
    expect(runtime.completed).toBe(true);

    core.hp = 1_000_000;
    for (let step = 0; step < 2000; step++) {
      for (const entity of entities) {
        if (isEnemyType(entity.type)) {
          updateEnemyAI(entity, entities, parsedMap.environment, dt);
        }
      }
    }
    expect(allWave4Enemies.every((e) => e.enemyState === 'attacking')).toBe(true);
    expect(core.hp).toBeLessThan(1_000_000);
  }, 30_000);
});
