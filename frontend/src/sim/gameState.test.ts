import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BUILDING_CONVEYOR, ITEM_COPPER, UNIT_DRONE } from '../config';
import { parseTiledMap } from '../map/parseTiledMap';
import { bindWavesToMap } from '../spawn/waveConfig';
import { applyCommand } from './commands';
import { createGameState, stepGame } from './gameState';
import { createSnapshotEncoder, fromWireEntity } from './snapshot';

function loadState(cheat = false) {
  const mapJson = JSON.parse(readFileSync(new URL('../../../backend/maps/map-1/map.json', import.meta.url), 'utf8'));
  const waveJson = JSON.parse(readFileSync(new URL('../../../backend/maps/map-1/wave.json', import.meta.url), 'utf8'));
  const parsed = parseTiledMap(mapJson);
  const bundle = bindWavesToMap(waveJson, parsed.spawnNodeGroups, parsed.mapId);
  return createGameState({
    map: parsed.environment,
    corePosition: parsed.corePosition,
    spawnNodeGroups: parsed.spawnNodeGroups,
    waves: bundle.waves,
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
});
