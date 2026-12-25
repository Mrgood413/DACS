import {
  BUILDING_CORE,
  BUILDING_DUCT,
  CHEAT_RESOURCE_AMOUNT,
  DRONE_SPEED,
  getItemSpeed,
  BUILDING_CONVEYOR,
  isEnemyType,
  ITEM_TYPES,
} from '../config';
import { applyBuildQueues } from '../building/applyBuildQueues';
import { depositCargo } from '../building/mining';
import { getEntityCenter } from '../entity/getEntityCenter';
import { createStartingEntities } from '../entity/createStartingEntities';
import { updateEnemyAI } from '../enemy/enemyAI';
import { pushStuckEnemy } from '../enemy/pushStuckEnemy';
import { separateEnemies } from '../enemy/separateEnemies';
import { updateBullets, updateEnemyBullets, type BulletHit } from '../logistics/updateBullets';
import { updateConveyors } from '../logistics/updateConveyors';
import { updateDrills } from '../logistics/updateDrills';
import { updateFactories } from '../logistics/updateFactories';
import { updateJunctions } from '../logistics/updateJunctions';
import { updatePowerGrid } from '../logistics/updatePowerGrid';
import { updateRouters } from '../logistics/updateRouters';
import type { ChainStrike, LaserBeam, MuzzleShot } from '../logistics/updateTurrets';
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

export type GameMode = 'survival' | 'endless';

export type SimOutcome = 'playing' | 'defeat' | 'complete';

export type SimEvents = {
  muzzles: MuzzleShot[];
  chains: ChainStrike[];
  hits: BulletHit[];
  /** ID các trụ laser vừa bắt đầu nạp. */
  charges: number[];
  beams: LaserBeam[];
  /** Công trình vừa bị phá: tâm (px) và cỡ (ô). */
  destroyed: Array<{ x: number; y: number; tiles: number }>;
  sunk: Array<{ x: number; y: number; direction: number; type: number; speed: number }>;
};

export type PowerLink = ReturnType<typeof updatePowerGrid>['links'][number];

export type SpawnQueue = { nodeId: number; strip: SpawnStrip; enemies: QueuedEnemy[] };

export type GameState = {
  mode: GameMode;
  map: EnvironmentMap;
  corePosition: Point;
  cheat: boolean;
  entities: Entity[];
  conveyorItems: ConveyorItems;
  sinkingItems: SinkingItem[];
  drillAccumulators: DrillAccumulators;
  coreResources: CoreResources;
  delivered: CoreResources;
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
  mode: GameMode;
  map: EnvironmentMap;
  corePosition: Point;
  spawnNodeGroups: SpawnNodeGroup[];
  script: ScriptMap;
  difficulty: Difficulty;
  cheat: boolean;
};

/** Ống dẫn chạy nhanh hơn băng chuyền nhiều lần nên mỗi tick phải chia nhỏ để không hụt item. */
const DUCT_STEPS = Math.ceil(getItemSpeed(BUILDING_DUCT) / getItemSpeed(BUILDING_CONVEYOR));

export function createEmptyEvents(): SimEvents {
  return { muzzles: [], chains: [], hits: [], charges: [], beams: [], destroyed: [], sunk: [] };
}

export function createGameState(init: GameStateInit): GameState {
  const state: GameState = {
    mode: init.mode,
    map: init.map,
    corePosition: init.corePosition,
    cheat: init.cheat,
    entities: createStartingEntities(init.corePosition),
    conveyorItems: new Map(),
    sinkingItems: [],
    drillAccumulators: new Map(),
    coreResources: new Map(),
    delivered: new Map(),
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
    for (const item of ITEM_TYPES) {
      state.coreResources.set(item, CHEAT_RESOURCE_AMOUNT);
    }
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

  const stored = new Map(state.coreResources);
  depositCargo(entities, state.coreResources);
  updateDrills(entities, map, state.drillAccumulators, state.conveyorItems, deltaSeconds, Math.random, state.coreResources);
  updateFactories(entities, state.conveyorItems, state.coreResources, deltaSeconds);
  const steps = entities.some((entity) => entity.type === BUILDING_DUCT) ? DUCT_STEPS : 1;
  for (let step = 0; step < steps; step++) {
    const seconds = deltaSeconds / steps;
    updateConveyors(entities, state.conveyorItems, state.coreResources, seconds, state.sinkingItems);
    updateJunctions(entities, state.conveyorItems, state.coreResources, seconds, state.sinkingItems);
    updateRouters(entities, state.conveyorItems, seconds, state.coreResources);
  }
  for (const [item, amount] of state.coreResources) {
    state.delivered.set(item, (state.delivered.get(item) ?? 0) + amount - (stored.get(item) ?? 0));
  }
  updatePowerGrid(entities, state.cheat, map);
  const turretUpdate = updateTurrets(entities, deltaSeconds, state.bullets, state.nextBulletId, map);
  const bulletHits: BulletHit[] = [];
  const deadEnemyIds = [...turretUpdate.deadIds, ...updateBullets(state.bullets, entities, deltaSeconds, bulletHits, map)];
  state.events.muzzles = turretUpdate.muzzles;
  state.events.chains = turretUpdate.chains;
  state.events.charges = turretUpdate.charges;
  state.events.beams = turretUpdate.beams;
  state.events.hits = bulletHits;
  state.enemiesDefeated += deadEnemyIds.length;

  stepWaves(state, deltaSeconds);

  const destroyed = updateEnemyBullets(state.bullets, entities, deltaSeconds, map);
  const buildingById = new Map(entities.map((entity) => [entity.id, entity] as const));
  for (const enemy of [...entities]) {
    if (isEnemyType(enemy.type) && entities.includes(enemy)) {
      const destroyedId = updateEnemyAI(enemy, entities, map, deltaSeconds, state.bullets, state.nextBulletId);
      const building = destroyedId === null ? undefined : buildingById.get(destroyedId);
      if (building !== undefined) {
        destroyed.push(building);
      }
      pushStuckEnemy(enemy, state.corePosition, deltaSeconds);
    }
  }
  separateEnemies(entities, map, deltaSeconds);
  for (const building of destroyed) {
    state.conveyorItems.delete(building.id);
    state.drillAccumulators.delete(building.id);
    state.events.destroyed.push({ ...getEntityCenter(building), tiles: building.width });
  }
  refillCheatResources(state);

  for (const sinking of state.sinkingItems) {
    state.events.sunk.push({
      x: sinking.block.x,
      y: sinking.block.y,
      direction: sinking.direction,
      type: sinking.item.type,
      speed: sinking.speed,
    });
  }
  state.sinkingItems.length = 0;

  if (isCoreDestroyed(entities)) {
    state.outcome = 'defeat';
  } else if (isMapComplete(state)) {
    state.outcome = 'complete';
  }
}

function isLastWave(state: GameState): boolean {
  return state.mode === 'survival' && state.waveNumber >= state.script.waveEnd;
}

function isMapComplete(state: GameState): boolean {
  return (
    isLastWave(state) &&
    state.spawnQueues.every((queue) => queue.enemies.length === 0) &&
    !state.entities.some((entity) => isEnemyType(entity.type))
  );
}

function stepWaves(state: GameState, deltaSeconds: number): void {
  state.waveCountdown -= deltaSeconds;
  while (state.waveCountdown <= 0 && !isLastWave(state)) {
    state.waveNumber += 1;
    state.waveCountdown += state.script.waveSpaceSeconds;
    queueWave(state);
  }
  if (isLastWave(state)) {
    state.waveCountdown = 0;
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
        enemies.push({ unit, level: wave + state.script.startLevel });
      }
    }
  }
}
