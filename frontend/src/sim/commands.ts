import { applyActionPlans, applyCancelPendingBuildPlansInRect, getActionTargets } from '../building/getActionPreview';
import { applyCancelPlanAt } from '../building/applyCancelPlanAt';
import { applyPlacePlans } from '../building/applyPlacePlans';
import { getAllPlans } from '../building/getAllPlans';
import { getBuildPreview } from '../building/getBuildPreview';
import { limitByResources } from '../building/buildCost';
import { cancelMiningAndRepair, cancelRepairAt, dropCargo, getOreItem, toggleMinePlan } from '../building/mining';
import { getBuildableTypes } from '../entity/getBuildableTypes';
import { isSelectableUnit } from '../entity/isSelectableUnit';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import { BUILDING_SORTER, ITEM_TYPES, UNIT_DRONE } from '../config';
import { applyMoveCommand } from '../unit/applyMoveCommand';
import type { BuildQueues, Entity, Point } from '../types';
import type { GameState } from './gameState';

export type GameCommand =
  | { kind: 'build'; droneId: number; buildType: number; rotation: number; shift: boolean; dragStart: Point; release: Point }
  | { kind: 'deconstruct'; droneId: number; shift: boolean; dragStart: Point; release: Point }
  | { kind: 'interact'; droneId: number; shift: boolean; dragStart: Point; release: Point }
  | { kind: 'cancelAt'; tile: Point }
  | { kind: 'setFilter'; sorterId: number; item: number | null }
  | { kind: 'move'; ids: number[]; x: number; y: number };

export function hasPlanAt(buildQueues: BuildQueues, tile: Point): boolean {
  for (const queue of buildQueues.values()) {
    for (const plan of queue) {
      if (plan.action === 'mine') {
        continue;
      }
      const { width, height } = getEntityDefinition(plan.type);
      if (tile.x >= plan.x && tile.x < plan.x + width && tile.y >= plan.y && tile.y < plan.y + height) {
        return true;
      }
    }
  }
  return false;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function parseTile(value: unknown, state: GameState): Point | null {
  if (value === null || typeof value !== 'object') {
    return null;
  }
  const { x, y } = value as Record<string, unknown>;
  if (!Number.isInteger(x) || !Number.isInteger(y)) {
    return null;
  }
  const tile = { x: x as number, y: y as number };
  if (tile.x < -1000 || tile.y < -1000 || tile.x > state.map.width + 1000 || tile.y > state.map.height + 1000) {
    return null;
  }
  return tile;
}

function findDrone(entities: Entity[], droneId: unknown): Entity | undefined {
  return entities.find((entity) => entity.id === droneId && entity.type === UNIT_DRONE);
}

export function applyCommand(state: GameState, raw: unknown): boolean {
  if (state.outcome !== 'playing' || raw === null || typeof raw !== 'object') {
    return false;
  }
  const command = raw as Record<string, unknown>;
  const { entities, buildQueues, coreResources, map } = state;

  switch (command.kind) {
    case 'move': {
      if (!Array.isArray(command.ids) || !isFiniteNumber(command.x) || !isFiniteNumber(command.y)) {
        return false;
      }
      const ids = command.ids.filter(
        (id): id is number =>
          Number.isInteger(id) && entities.some((entity) => entity.id === id && isSelectableUnit(entity.type)),
      );
      applyMoveCommand(state.moveOrders, entities, ids, command.x, command.y, map);
      cancelMiningAndRepair(buildQueues, entities, ids);
      return true;
    }
    case 'setFilter': {
      const sorter = entities.find((entity) => entity.id === command.sorterId && entity.type === BUILDING_SORTER);
      const item = command.item;
      if (sorter === undefined || (item !== null && !ITEM_TYPES.includes(item as number))) {
        return false;
      }
      sorter.filterItem = item === null ? undefined : (item as number);
      return true;
    }
    case 'cancelAt': {
      const tile = parseTile(command.tile, state);
      if (tile === null) {
        return false;
      }
      const cancel = applyCancelPlanAt(buildQueues, entities, tile, coreResources);
      return cancel.cancelled;
    }
    case 'build': {
      const release = parseTile(command.release, state);
      const dragStart = parseTile(command.dragStart, state);
      const drone = findDrone(entities, command.droneId);
      const buildType = command.buildType;
      const rotation = command.rotation;
      if (
        release === null ||
        dragStart === null ||
        drone === undefined ||
        typeof buildType !== 'number' ||
        !getBuildableTypes().includes(buildType) ||
        !Number.isInteger(rotation) ||
        (rotation as number) < 0 ||
        (rotation as number) > 3
      ) {
        return false;
      }
      const shift = command.shift === true;
      if (!shift && applyCancelPlanAt(buildQueues, entities, release, coreResources).cancelled) {
        return true;
      }
      const ghosts = limitByResources(
        getBuildPreview(
          map,
          entities,
          getAllPlans(buildQueues),
          buildType,
          shift ? dragStart : null,
          release,
          rotation as number,
        ),
        coreResources,
        getAllPlans(buildQueues),
      );
      const queue = buildQueues.get(drone.id) ?? [];
      applyPlacePlans(queue, ghosts);
      buildQueues.set(drone.id, queue);
      return true;
    }
    case 'deconstruct': {
      const release = parseTile(command.release, state);
      const dragStart = parseTile(command.dragStart, state);
      const drone = findDrone(entities, command.droneId);
      if (release === null || dragStart === null || drone === undefined) {
        return false;
      }
      const startTile = command.shift === true ? dragStart : null;
      applyCancelPendingBuildPlansInRect(buildQueues, startTile, release);
      const targets = getActionTargets(entities, getAllPlans(buildQueues), 'deconstruct', startTile, release);
      if (targets.length > 0) {
        const queue = buildQueues.get(drone.id) ?? [];
        applyActionPlans(queue, targets, 'deconstruct', buildQueues);
        buildQueues.set(drone.id, queue);
      }
      return true;
    }
    case 'interact': {
      const release = parseTile(command.release, state);
      const dragStart = parseTile(command.dragStart, state);
      const drone = findDrone(entities, command.droneId);
      if (release === null || dragStart === null || drone === undefined) {
        return false;
      }
      const startTile = command.shift === true ? dragStart : null;
      if (startTile === null && cancelRepairAt(buildQueues, release)) {
        return true;
      }
      const targets = getActionTargets(entities, getAllPlans(buildQueues), 'repair', startTile, release);
      if (targets.length > 0) {
        const queue = buildQueues.get(drone.id) ?? [];
        applyActionPlans(queue, targets, 'repair', buildQueues);
        buildQueues.set(drone.id, queue);
      } else if (getOreItem(map, entities, release) !== null) {
        const queue = buildQueues.get(drone.id) ?? [];
        toggleMinePlan(queue, release);
        if (!queue.some((plan) => plan.action === 'mine')) {
          dropCargo(drone);
        }
        buildQueues.set(drone.id, queue);
      }
      return true;
    }
    default:
      return false;
  }
}
