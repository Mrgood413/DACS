import { DRONE_SPEED, isEnemyType, ITEM_COPPER, ITEM_IRON, CHEAT_RESOURCE_AMOUNT, BUILDING_CORE } from '../config';
import { applyBuildQueues } from '../building/applyBuildQueues';
import { createStartingEntities } from '../entity/createStartingEntities';
import { applyCycleScaling, getWaveCycle } from '../enemy/applyCycleScaling';
import { updateEnemyAI } from '../enemy/enemyAI';
import { updateBullets, type BulletHit } from '../logistics/updateBullets';
import { updateConveyors } from '../logistics/updateConveyors';
import { updateDrills } from '../logistics/updateDrills';
import { updateJunctions } from '../logistics/updateJunctions';
import { updatePowerGrid } from '../logistics/updatePowerGrid';
import { updateRouters } from '../logistics/updateRouters';
import type { ChainStrike, MuzzleShot } from '../logistics/updateTurrets';
import { updateTurrets } from '../logistics/updateTurrets';
import type { SinkingItem } from '../logistics/sinkingItems';
import { getCycleWave } from '../spawn/getCycleWave';
import { getNextWaveIndex } from '../spawn/getNextWaveIndex';
import { createWaveRuntime, isWaveCompleted, updateWave } from '../spawn/waveManager';
import type {
  SpawnGroupRuntime,
  SpawnNodeGroup,
  SpawnNodeGroupRuntime,
  Wave,
  WaveRuntime,
} from '../spawn/types';
import { glideUnits } from '../unit/applyUnitMovement';
import { applyMoveOrders } from '../unit/applyMoveOrders';
import type {
  BuildQueues,
  Bullet,
  ConveyorItems,
  CoreResources,
  DrillAccumulators,
  Entity,
  EnvironmentMap,
  MoveOrders,
  Point,
} from '../types';

export type SimOutcome = 'playing' | 'defeat';

export type SimEvents = {
  muzzles: MuzzleShot[];
  chains: ChainStrike[];
  hits: BulletHit[];
  sunk: Array<{ x: number; y: number; direction: number; type: number }>;
};

export type PowerLink = ReturnType<typeof updatePowerGrid>['links'][number];

export type GameState = {
  map: EnvironmentMap;
  spawnNodeGroups: SpawnNodeGroup[];
  corePosition: Point;
  cheat: boolean;
  entities: Entity[];
  conveyorItems: ConveyorItems;
  sinkingItems: SinkingItem[];
  drillAccumulators: DrillAccumulators;
  coreResources: CoreResources;
  bullets: Bullet[];
  nextBulletId: { current: number };
  moveOrders: MoveOrders;
  buildQueues: BuildQueues;
  baseWaves: Wave[];
  waveTemplates: Wave[];
  currentWaveIndex: number;
  waveNumber: number;
  waveRuntime: WaveRuntime | null;
  waveTemplate: Wave | null;
  groupRuntimes: Map<number, SpawnGroupRuntime>;
  nodeGroupRuntimes: Map<number, SpawnNodeGroupRuntime>;
  enemiesDefeated: number;
  elapsedSeconds: number;
  tick: number;
  outcome: SimOutcome;
  events: SimEvents;
};

export type GameStateInit = {
  map: EnvironmentMap;
  corePosition: Point;
  spawnNodeGroups: SpawnNodeGroup[];
  waves: Wave[];
  cheat: boolean;
};

function cloneWaves(waves: Wave[]): Wave[] {
  return waves.map((wave) => ({
    ...wave,
    spawnGroups: wave.spawnGroups.map((group) => ({ ...group })),
  }));
}

function createEmptyEvents(): SimEvents {
  return { muzzles: [], chains: [], hits: [], sunk: [] };
}

export function createGameState(init: GameStateInit): GameState {
  const waveTemplates = cloneWaves(init.waves);
  const waveTemplate = waveTemplates[0] ?? null;
  const state: GameState = {
    map: init.map,
    spawnNodeGroups: init.spawnNodeGroups,
    corePosition: init.corePosition,
    cheat: init.cheat,
    entities: createStartingEntities(init.corePosition),
    conveyorItems: new Map(),
    sinkingItems: [],
    drillAccumulators: new Map(),
    coreResources: new Map(),
    bullets: [],
    nextBulletId: { current: 1 },
    moveOrders: new Map(),
    buildQueues: new Map(),
    baseWaves: init.waves,
    waveTemplates,
    currentWaveIndex: 0,
    waveNumber: 1,
    waveRuntime: waveTemplate === null ? null : createWaveRuntime(waveTemplate),
    waveTemplate,
    groupRuntimes: new Map(),
    nodeGroupRuntimes: new Map(),
    enemiesDefeated: 0,
    elapsedSeconds: 0,
    tick: 0,
    outcome: 'playing',
    events: createEmptyEvents(),
  };
  refillCheatResources(state);
  return state;
}

export function refillCheatResources(state: GameState): void {
  if (state.cheat) {
    state.coreResources.set(ITEM_COPPER, CHEAT_RESOURCE_AMOUNT);
    state.coreResources.set(ITEM_IRON, CHEAT_RESOURCE_AMOUNT);
  }
}

export function getTotalCoreResources(state: GameState): number {
  let total = 0;
  for (const amount of state.coreResources.values()) {
    total += amount;
  }
  return total;
}

export function isCoreDestroyed(entities: Entity[]): boolean {
  const core = entities.find((entity) => entity.type === BUILDING_CORE);
  return core === undefined || core.hp <= 0;
}

export function stepGame(state: GameState, deltaSeconds: number): void {
  if (state.outcome !== 'playing') {
    return;
  }
  const { entities, map } = state;
  state.events = createEmptyEvents();
  state.sinkingItems.length = 0;
  state.tick += 1;
  state.elapsedSeconds += deltaSeconds;
  refillCheatResources(state);

  applyMoveOrders(entities, state.moveOrders, DRONE_SPEED, deltaSeconds);
  const removedBuildEntityIds: number[] = [];
  applyBuildQueues(
    state.buildQueues,
    entities,
    state.moveOrders,
    map,
    DRONE_SPEED,
    deltaSeconds,
    removedBuildEntityIds,
    state.coreResources,
    state.cheat,
  );
  glideUnits(entities, map, deltaSeconds);
  for (const removedId of removedBuildEntityIds) {
    state.conveyorItems.delete(removedId);
    state.drillAccumulators.delete(removedId);
  }

  updateDrills(entities, map, state.drillAccumulators, state.conveyorItems, deltaSeconds);
  updateConveyors(entities, state.conveyorItems, state.coreResources, deltaSeconds, state.sinkingItems);
  updateJunctions(entities, state.conveyorItems, state.coreResources, deltaSeconds, state.sinkingItems);
  updateRouters(entities, state.conveyorItems, deltaSeconds, state.coreResources);
  updatePowerGrid(entities, state.cheat, map);
  const turretUpdate = updateTurrets(entities, deltaSeconds, state.bullets, state.nextBulletId, map);
  const bulletHits: BulletHit[] = [];
  const deadEnemyIds = [...turretUpdate.deadIds, ...updateBullets(state.bullets, entities, deltaSeconds, bulletHits, map)];
  state.events.muzzles = turretUpdate.muzzles;
  state.events.chains = turretUpdate.chains;
  state.events.hits = bulletHits;
  state.enemiesDefeated += deadEnemyIds.length;

  stepWaves(state, deltaSeconds);

  for (const enemy of [...entities]) {
    if (isEnemyType(enemy.type) && entities.includes(enemy)) {
      const destroyedId = updateEnemyAI(enemy, entities, map, deltaSeconds);
      if (destroyedId !== null) {
        state.conveyorItems.delete(destroyedId);
        state.drillAccumulators.delete(destroyedId);
      }
    }
  }
  refillCheatResources(state);

  for (const sinking of state.sinkingItems) {
    state.events.sunk.push({
      x: sinking.block.x,
      y: sinking.block.y,
      direction: sinking.direction,
      type: sinking.item.type,
    });
  }
  state.sinkingItems.length = 0;

  if (isCoreDestroyed(entities)) {
    state.outcome = 'defeat';
  }
}

function stepWaves(state: GameState, deltaSeconds: number): void {
  const { waveRuntime, waveTemplate, entities } = state;
  if (waveRuntime === null || waveTemplate === null) {
    return;
  }
  if (!isWaveCompleted(waveRuntime)) {
    const countBeforeWave = entities.length;
    updateWave(
      waveTemplate,
      waveRuntime,
      entities,
      state.map,
      state.spawnNodeGroups,
      state.groupRuntimes,
      state.nodeGroupRuntimes,
      deltaSeconds,
    );
    const cycle = getWaveCycle(state.waveNumber, state.waveTemplates.length);
    for (let i = countBeforeWave; i < entities.length; i++) {
      applyCycleScaling(entities[i], cycle);
    }
    return;
  }
  waveRuntime.interWaveAccumulator += deltaSeconds;
  if (waveRuntime.interWaveAccumulator >= waveTemplate.interWaveIntervalSeconds) {
    state.currentWaveIndex = getNextWaveIndex(state.currentWaveIndex, state.waveTemplates.length);
    state.waveNumber += 1;
    state.waveTemplate = getCycleWave(
      state.waveTemplates,
      state.currentWaveIndex,
      getWaveCycle(state.waveNumber, state.waveTemplates.length),
    );
    state.waveRuntime = createWaveRuntime(state.waveTemplate);
    state.waveRuntime.waitingBeforeFirstWave = false;
    state.groupRuntimes.clear();
    state.nodeGroupRuntimes.clear();
  }
}
