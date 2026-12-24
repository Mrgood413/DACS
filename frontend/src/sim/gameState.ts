import { DRONE_SPEED, isEnemyType, ITEM_COPPER, ITEM_IRON, CHEAT_RESOURCE_AMOUNT, BUILDING_CORE } from '../config';
import { applyBuildQueues } from '../building/applyBuildQueues';
import { createStartingEntities } from '../entity/createStartingEntities';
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
import { createSpawnStrip, drainSpawnQueue, MAX_QUEUE_LENGTH, type SpawnStrip } from '../spawn/autospawn';
import type { Difficulty, QueuedEnemy, ScriptMap, SpawnNodeGroup } from '../spawn/types';
import { allocateWave } from '../spawn/waveMath';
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

export type SpawnQueue = { nodeId: number; strip: SpawnStrip; enemies: QueuedEnemy[] };

export type GameState = {
  map: EnvironmentMap;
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
  script: ScriptMap;
  difficulty: Difficulty;
  waveNumber: number;
  waveCountdown: number;
  spawnQueues: SpawnQueue[];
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
  script: ScriptMap;
  difficulty: Difficulty;
  cheat: boolean;
};

function createEmptyEvents(): SimEvents {
  return { muzzles: [], chains: [], hits: [], sunk: [] };
}

export function createGameState(init: GameStateInit): GameState {
  const state: GameState = {
    map: init.map,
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
    script: init.script,
    difficulty: init.difficulty,
    waveNumber: 0,
    waveCountdown: init.script.firstWaveSeconds,
    spawnQueues: init.spawnNodeGroups.map((group) => ({
      nodeId: group.id,
      strip: createSpawnStrip(group),
      enemies: [],
    })),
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
  state.waveCountdown -= deltaSeconds;
  while (state.waveCountdown <= 0) {
    state.waveNumber += 1;
    state.waveCountdown += state.script.waveSpaceSeconds;
    queueWave(state);
  }
  for (const { enemies, strip, nodeId } of state.spawnQueues) {
    drainSpawnQueue(enemies, strip, nodeId, state.entities, state.difficulty);
  }
}

function queueWave(state: GameState): void {
  const wave = state.waveNumber;
  for (const { nodeNumber, units } of allocateWave(state.script, state.difficulty, wave)) {
    const { enemies } = state.spawnQueues[nodeNumber - 1];
    for (const { unit, count } of units) {
      for (let i = 0; i < count && enemies.length < MAX_QUEUE_LENGTH; i++) {
        enemies.push({ unit, wave });
      }
    }
  }
}
