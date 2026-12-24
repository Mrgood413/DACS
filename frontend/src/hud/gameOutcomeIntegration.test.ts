import { describe, expect, it } from 'vitest';
import { BUILDING_TURRET, isEnemyType, MAP_HEIGHT, MAP_WIDTH, TURRET_MAX_AMMO } from '../config';
import { createEntity } from '../entity/createEntity';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import { createLaneEnvironment } from '../map/createLaneEnvironment';
import { getLaneLayout } from '../map/getLaneLayout';
import { createGameState, stepGame, type GameState } from '../sim/gameState';
import type { ScriptMap } from '../spawn/types';
import { shouldTriggerGameOver } from './createGameOverModal';
import { shouldTriggerVictory } from './createVictoryModal';

const SCRIPT: ScriptMap = {
  groups: [
    { unit: 'spider', begin: 1, space: 1, amount: 2, scaling: 1, max: null },
    { unit: 'small_spider', begin: 2, space: 1, amount: 3, scaling: null, max: null },
  ],
  nodes: [{ nodeNumber: 1, begin: 1, space: 1, take: null }],
  waveEnd: 5,
  firstWaveSeconds: 1,
  waveSpaceSeconds: 20,
  score: { base: 1000, par: 100, lose: 2, floor: 50 },
};

function createLaneGame(): GameState {
  const map = createLaneEnvironment(createEnvironmentMap(MAP_WIDTH, MAP_HEIGHT));
  return createGameState({
    map,
    corePosition: getLaneLayout(map.width, map.height).core,
    spawnNodeGroups: [
      {
        id: 1,
        nodes: [43, 44, 45, 46].map((x) => ({ id: x, position: { x, y: -1 }, inwardDirection: { x: 0, y: 1 } })),
      },
    ],
    script: SCRIPT,
    difficulty: {},
    cheat: false,
  });
}

describe('tích hợp điều kiện thắng / thua trận đấu', () => {
  it('khi kẻ địch phá hết máu nhà chính → kích hoạt màn hình thua', () => {
    const state = createLaneGame();
    const core = state.entities[0];
    core.hp = 10;
    expect(shouldTriggerGameOver(state.entities)).toBe(false);

    for (let step = 0; step < 700 && state.outcome === 'playing'; step++) {
      stepGame(state, 0.1);
    }

    expect(core.hp).toBe(0);
    expect(state.outcome).toBe('defeat');
    expect(shouldTriggerGameOver(state.entities)).toBe(true);
    expect(shouldTriggerVictory(0, 900, state.entities)).toBe(false);
  });

  it('khi tiêu diệt hết toàn bộ wave và không còn kẻ địch → kích hoạt màn hình thắng', () => {
    const state = createLaneGame();
    let nextId = 100;
    for (const y of [69, 71]) {
      for (const x of [43, 46, 48, 50, 52, 55]) {
        state.entities.push({ ...createEntity(BUILDING_TURRET, x, y), id: nextId++, ammo: TURRET_MAX_AMMO });
      }
    }

    for (let step = 0; step < 2200; step++) {
      if (state.waveNumber === SCRIPT.waveEnd) {
        state.waveCountdown = Number.POSITIVE_INFINITY;
      }
      stepGame(state, 0.1);
      if (state.waveNumber === SCRIPT.waveEnd && !state.entities.some((entity) => isEnemyType(entity.type))) {
        break;
      }
      for (const entity of state.entities) {
        if (entity.type === BUILDING_TURRET) {
          entity.ammo = TURRET_MAX_AMMO;
        } else if (isEnemyType(entity.type)) {
          entity.hp = Math.min(entity.hp, 4);
        }
      }
    }

    expect(state.waveNumber).toBe(SCRIPT.waveEnd);
    expect(state.entities.some((entity) => isEnemyType(entity.type))).toBe(false);
    expect(state.enemiesDefeated).toBe(2 + 3 + 4 + 5 + 6 + 4 * 3);
    expect(shouldTriggerGameOver(state.entities)).toBe(false);
    expect(shouldTriggerVictory(899, 900, state.entities)).toBe(false);
    expect(shouldTriggerVictory(900, 900, state.entities)).toBe(true);
  }, 30_000);
});
