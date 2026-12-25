import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BUILDING_CONVEYOR, getEnemyStat, isEnemyType, ITEM_COPPER, UNIT_DRONE } from '../config';
import { parseTiledMap } from '../map/parseTiledMap';
import { getUnitCount } from '../spawn/waveMath';
import { parseDifficulty, parseScriptMap } from '../spawn/parseScriptMap';
import { applyCommand } from './commands';
import { createGameState, stepGame } from './gameState';
import { createSnapshotEncoder, fromWireEntity } from './snapshot';

function readMapsJson(path: string): unknown {
  return JSON.parse(readFileSync(new URL(`../../../backend/maps/${path}`, import.meta.url), 'utf8'));
}

function loadState(cheat = false, mapId = 'map-1') {
  const parsed = parseTiledMap(readMapsJson(`${mapId}/map.json`));
  return createGameState({
    mode: 'endless',
    map: parsed.environment,
    corePosition: parsed.corePosition,
    spawnNodeGroups: parsed.spawnNodeGroups,
    script: parseScriptMap(readMapsJson(`${mapId}/scriptmap.json`), parsed.spawnNodeGroups.length),
    difficulty: parseDifficulty(readMapsJson('difficulty.json')),
    cheat,
  });
}

describe('mô phỏng phía server', () => {
  it('chạy được nhiều bước mà không lỗi và tăng thời gian', () => {
    const state = loadState();
    for (let i = 0; i < 600; i++) {
      stepGame(state, 1 / 30);
    }
    expect(state.elapsedSeconds).toBeCloseTo(20, 1);
    expect(state.outcome).toBe('playing');
  });

  it('lệnh không hợp lệ bị từ chối', () => {
    const state = loadState();
    expect(applyCommand(state, null)).toBe(false);
    expect(applyCommand(state, { kind: 'nope' })).toBe(false);
    expect(applyCommand(state, { kind: 'build', droneId: 9999, buildType: BUILDING_CONVEYOR, rotation: 0, shift: false, dragStart: { x: 1, y: 1 }, release: { x: 1, y: 1 } })).toBe(false);
    expect(applyCommand(state, { kind: 'build', droneId: 2, buildType: 9999, rotation: 0, shift: false, dragStart: { x: 1, y: 1 }, release: { x: 1, y: 1 } })).toBe(false);
    expect(applyCommand(state, { kind: 'move', ids: [2], x: Number.NaN, y: 0 })).toBe(false);
  });

  it('đặt công trình qua lệnh tạo kế hoạch xây cho drone', () => {
    const state = loadState(true);
    const core = state.entities[0];
    const drone = state.entities.find((entity) => entity.type === UNIT_DRONE);
    expect(drone).toBeDefined();
    const tile = { x: core.x + 6, y: core.y + 6 };
    const ok = applyCommand(state, {
      kind: 'build',
      droneId: drone!.id,
      buildType: BUILDING_CONVEYOR,
      rotation: 0,
      shift: false,
      dragStart: tile,
      release: tile,
    });
    expect(ok).toBe(true);
    expect(state.buildQueues.get(drone!.id)?.length ?? 0).toBeGreaterThan(0);
  });

  it('snapshot đầy đủ rồi delta chỉ gồm phần thay đổi', () => {
    const state = loadState();
    const encoder = createSnapshotEncoder();
    const full = encoder.encode(state, { full: true });
    expect(full.entities.length).toBe(state.entities.length);
    stepGame(state, 1 / 30);
    const delta = encoder.encode(state);
    expect(delta.entities.length).toBeLessThanOrEqual(state.entities.length);
    expect(delta.full).toBe(false);
    expect(fromWireEntity(full.entities[0]).id).toBe(state.entities[0].id);
    const copper = full.resources.find(([item]) => item === ITEM_COPPER);
    expect(copper === undefined || copper[1] >= 0).toBe(true);
  });

  it('chế độ cheat luôn đầy tài nguyên', () => {
    const state = loadState(true);
    stepGame(state, 1 / 30);
    expect(state.coreResources.get(ITEM_COPPER)).toBeGreaterThan(100000);
  });

  it('đồng hồ wave chạy tự do: wave 1 sau first giây, các wave sau cách nhau space giây dù quái còn sống', () => {
    const state = loadState();
    state.entities[0].hp = 1_000_000;
    const startedAt: number[] = [];
    while (startedAt.length < 3) {
      const before = state.waveNumber;
      stepGame(state, 1 / 30);
      if (state.waveNumber !== before) {
        startedAt.push(Math.round(state.elapsedSeconds));
      }
    }
    const { firstWaveSeconds, waveSpaceSeconds } = state.script;
    expect(startedAt).toEqual([0, 1, 2].map((wave) => firstWaveSeconds + wave * waveSpaceSeconds));
    expect(state.entities.some((entity) => isEnemyType(entity.type))).toBe(true);
  });

  it('vô tận: qua waveend wave vẫn tiếp tục tăng', () => {
    const state = loadState();
    state.waveNumber = state.script.waveEnd;
    state.waveCountdown = 0.01;
    stepGame(state, 1 / 30);
    expect(state.waveNumber).toBe(state.script.waveEnd + 1);
    expect(state.entities.some((entity) => isEnemyType(entity.type))).toBe(true);
  });

  it('sinh tồn: hết wave cuối thì không ra wave mới, diệt hết quái mới hoàn thành map', () => {
    const state = loadState();
    state.mode = 'survival';
    state.waveNumber = state.script.waveEnd - 1;
    state.waveCountdown = 0.01;
    stepGame(state, 1 / 30);
    for (let i = 0; i < 100; i++) {
      stepGame(state, 1);
    }
    expect(state.waveNumber).toBe(state.script.waveEnd);
    expect(state.outcome).toBe('playing');
    state.entities = state.entities.filter((entity) => !isEnemyType(entity.type));
    stepGame(state, 1 / 30);
    expect(state.outcome).toBe('complete');
  });

  it('startlevel chỉ tăng máu và sát thương, không đổi số quái', () => {
    const state = loadState(false, 'map-2');
    state.waveCountdown = 0.01;
    stepGame(state, 1 / 30);
    const enemies = state.entities.filter((entity) => isEnemyType(entity.type));
    const expected = state.script.groups.reduce((sum, group) => sum + getUnitCount(group, state.difficulty, 1), 0);
    expect(enemies).toHaveLength(expected);
    expect(enemies.every((enemy) => enemy.maxHp > getEnemyStat(enemy.type).health)).toBe(true);
  });

  it('đếm tài nguyên đưa vào core, không tính tiền hoàn khi phá công trình', () => {
    const state = loadState();
    const drone = state.entities.find((entity) => entity.type === UNIT_DRONE)!;
    Object.assign(drone, { cargoItem: ITEM_COPPER, cargoCount: 7, x: state.corePosition.x, y: state.corePosition.y });
    state.coreResources.set(ITEM_COPPER, 50);
    stepGame(state, 1 / 30);
    expect(state.coreResources.get(ITEM_COPPER)).toBe(57);
    expect(state.delivered.get(ITEM_COPPER)).toBe(7);
  });

  it.each(['map-1', 'map-2'])('%s: hàng đợi thoát hết và mọi quái tới được nhà chính', (mapId) => {
    const state = loadState(false, mapId);
    state.entities[0].hp = 1_000_000;
    state.waveNumber = 9;
    state.waveCountdown = 0.01;
    stepGame(state, 0.1);
    state.waveCountdown = Number.POSITIVE_INFINITY;
    for (let step = 0; step < 2500; step++) {
      stepGame(state, 0.1);
    }
    const enemies = state.entities.filter((entity) => isEnemyType(entity.type));
    const expected = state.script.groups.reduce((sum, group) => sum + getUnitCount(group, state.difficulty, 10), 0);
    expect(enemies).toHaveLength(expected);
    expect(state.spawnQueues.every((queue) => queue.enemies.length === 0)).toBe(true);
    expect(enemies.every((enemy) => enemy.enemyState === 'attacking')).toBe(true);
  }, 60_000);
});
