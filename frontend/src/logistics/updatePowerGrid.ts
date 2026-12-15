import {
  BUILDING_ELECTRIC_TURRET,
  BUILDING_POWER_NODE,
  BUILDING_WINDMILL,
  ELECTRIC_TURRET_POWER_DEMAND,
  POWER_CLUSTER_GAP,
  POWER_NODE_MAX_LINKS,
  POWER_NODE_RANGE,
  TILE_SIZE,
  WINDMILL_POWER_OUTPUT,
} from '../config';
import { getEntityCenter } from '../entity/getEntityCenter';
import type { Entity, EntityType, EnvironmentMap, PowerGridState, PowerLink } from '../types';
import { getWireRoute } from './getWireRoute';

type CanWire = (a: Entity, b: Entity) => boolean;

export function isPowerBuilding(type: EntityType): boolean {
  return (
    type === BUILDING_WINDMILL ||
    type === BUILDING_POWER_NODE ||
    type === BUILDING_ELECTRIC_TURRET
  );
}

export function canPowerConnect(a: Entity, b: Entity): boolean {
  if (a.id === b.id) {
    return false;
  }
  if (a.constructing || b.constructing || a.hp <= 0 || b.hp <= 0) {
    return false;
  }
  if (!isPowerBuilding(a.type) || !isPowerBuilding(b.type)) {
    return false;
  }
  if (a.type !== BUILDING_POWER_NODE && b.type !== BUILDING_POWER_NODE) {
    return false;
  }
  const ca = getEntityCenter(a);
  const cb = getEntityCenter(b);
  const maxDistPx = POWER_NODE_RANGE * TILE_SIZE;
  return Math.hypot(ca.x - cb.x, ca.y - cb.y) <= maxDistPx + 1e-6;
}

function getGap(a: Entity, b: Entity): number {
  const dx = Math.max(0, a.x - (b.x + b.width), b.x - (a.x + a.width));
  const dy = Math.max(0, a.y - (b.y + b.height), b.y - (a.y + a.height));
  return Math.hypot(dx, dy);
}

function getDistance(a: Entity, b: Entity): number {
  const ca = getEntityCenter(a);
  const cb = getEntityCenter(b);
  return Math.hypot(ca.x - cb.x, ca.y - cb.y);
}

function findNearest(from: Entity, candidates: Iterable<Entity>): Entity | undefined {
  let best: Entity | undefined;
  let bestDistance = Infinity;
  for (const candidate of candidates) {
    const distance = getDistance(from, candidate);
    if (distance < bestDistance || (distance === bestDistance && candidate.id < (best?.id ?? Infinity))) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

function findBranch(
  cluster: Entity[],
  candidates: Entity[],
  canWire: CanWire,
): { from: Entity; to: Entity } | undefined {
  let best: { from: Entity; to: Entity; distance: number; rise: number } | undefined;
  for (const from of cluster) {
    for (const to of candidates) {
      if (getGap(from, to) > POWER_CLUSTER_GAP || !canWire(from, to)) {
        continue;
      }
      const distance = getDistance(from, to);
      const rise = Math.abs(getEntityCenter(to).y - getEntityCenter(from).y);
      const better =
        best === undefined ||
        distance < best.distance ||
        (distance === best.distance &&
          from === best.from &&
          (rise < best.rise || (rise === best.rise && to.id < best.to.id)));
      if (better) {
        best = { from, to, distance, rise };
      }
    }
  }
  return best;
}

function buildLinks(entities: Entity[], adj: Map<number, number[]>, canWire: CanWire): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  const poles: Entity[] = [];
  const waiting = new Set<Entity>();
  const rootOf = new Map<Entity, Entity>();
  const plugged = new Map<Entity, number>();
  const parent = new Map<number, number>();
  const findSet = (id: number): number => {
    const up = parent.get(id);
    return up === undefined ? id : findSet(up);
  };

  const isFull = (pole: Entity): boolean => (adj.get(pole.id)?.length ?? 0) >= POWER_NODE_MAX_LINKS;
  const hasSlot = (pole: Entity): boolean => !isFull(pole) && (plugged.get(pole) ?? 0) < POWER_NODE_MAX_LINKS - 1;
  const inRange = (pole: Entity, device: Entity): boolean => canPowerConnect(pole, device);

  const link = (from: Entity, to: Entity): void => {
    adj.get(from.id)?.push(to.id);
    adj.get(to.id)?.push(from.id);
    pairs.push([from.id, to.id]);
  };
  const attach = (from: Entity, device: Entity, root: Entity): void => {
    if (from === root) {
      plugged.set(root, (plugged.get(root) ?? 0) + 1);
    }
    link(from, device);
    rootOf.set(device, root);
    waiting.delete(device);
  };

  const connect = (device: Entity): void => {
    const openPoles = poles.filter((pole) => inRange(pole, device) && hasSlot(pole) && canWire(pole, device));
    const members = [...rootOf.keys()].filter(
      (member) => inRange(rootOf.get(member) as Entity, device) && canWire(member, device),
    );
    const near = members.filter((member) => getGap(member, device) <= POWER_CLUSTER_GAP);
    const from = findNearest(device, [...openPoles, ...near]) ?? findNearest(device, members);
    if (from !== undefined) {
      attach(from, device, rootOf.get(from) ?? from);
    }
  };

  const gather = (pole: Entity): void => {
    const reachable = (): Entity[] => [...waiting].filter((device) => inRange(pole, device));
    while (hasSlot(pole)) {
      const head = findNearest(pole, reachable().filter((device) => canWire(pole, device)));
      if (head === undefined) {
        break;
      }
      attach(pole, head, pole);
      const cluster = [head];
      for (
        let step = findBranch(cluster, reachable(), canWire);
        step !== undefined;
        step = findBranch(cluster, reachable(), canWire)
      ) {
        attach(step.from, step.to, pole);
        cluster.push(step.to);
      }
    }
    for (const device of reachable()) {
      connect(device);
    }
  };

  for (const entity of [...entities].sort((a, b) => a.id - b.id)) {
    if (entity.type !== BUILDING_POWER_NODE) {
      waiting.add(entity);
      connect(entity);
      continue;
    }
    for (const other of [...poles].sort((a, b) => getDistance(entity, a) - getDistance(entity, b) || a.id - b.id)) {
      if (isFull(entity) || isFull(other) || !canPowerConnect(entity, other) || !canWire(other, entity)) {
        continue;
      }
      const setA = findSet(entity.id);
      const setB = findSet(other.id);
      if (setA !== setB) {
        parent.set(setA, setB);
        link(other, entity);
      }
    }
    poles.push(entity);
    gather(entity);
  }
  return pairs;
}

export function computePowerGrid(
  entities: Entity[],
  map?: EnvironmentMap,
): {
  state: PowerGridState;
  efficiencyByEntityId: Map<number, number>;
  gridByEntityId: Map<number, { generated: number; demand: number }>;
} {
  const nodes = entities.filter(
    (e) => isPowerBuilding(e.type) && !e.constructing && e.hp > 0,
  );
  const nodeById = new Map<number, Entity>();
  const adj = new Map<number, number[]>();
  for (const node of nodes) {
    nodeById.set(node.id, node);
    adj.set(node.id, []);
  }

  const routeOf = (a: Entity, b: Entity) => (map === undefined ? undefined : getWireRoute(map, a, b));
  const rawPairs = buildLinks(nodes, adj, (a, b) => routeOf(a, b) !== null);

  const visited = new Set<number>();
  const poweredEntityIds = new Set<number>();
  const efficiencyByEntityId = new Map<number, number>();
  const gridByEntityId = new Map<number, { generated: number; demand: number }>();
  let totalGenerated = 0;
  let totalDemand = 0;

  for (const start of nodes) {
    if (visited.has(start.id)) {
      continue;
    }
    const component: Entity[] = [];
    const stack = [start.id];
    visited.add(start.id);
    while (stack.length > 0) {
      const id = stack.pop();
      if (id === undefined) {
        continue;
      }
      const entity = nodeById.get(id);
      if (entity !== undefined) {
        component.push(entity);
      }
      for (const nextId of adj.get(id) ?? []) {
        if (!visited.has(nextId)) {
          visited.add(nextId);
          stack.push(nextId);
        }
      }
    }

    let compGen = 0;
    let compDemand = 0;
    for (const entity of component) {
      if (entity.type === BUILDING_WINDMILL) {
        compGen += WINDMILL_POWER_OUTPUT;
      } else if (entity.type === BUILDING_ELECTRIC_TURRET) {
        compDemand += ELECTRIC_TURRET_POWER_DEMAND;
      }
    }

    totalGenerated += compGen;
    totalDemand += compDemand;

    const active = compGen > 0;
    const efficiency = !active ? 0 : compDemand <= 0 ? 1 : Math.min(1, compGen / compDemand);
    for (const entity of component) {
      if (active) {
        poweredEntityIds.add(entity.id);
      }
      efficiencyByEntityId.set(entity.id, efficiency);
      gridByEntityId.set(entity.id, { generated: compGen, demand: compDemand });
    }
  }

  const links: PowerLink[] = rawPairs.map(([fromId, toId]) => ({
    fromId,
    toId,
    active: poweredEntityIds.has(fromId) && poweredEntityIds.has(toId),
    route: routeOf(nodeById.get(fromId) as Entity, nodeById.get(toId) as Entity) ?? undefined,
  }));

  return {
    state: {
      links,
      poweredEntityIds,
      totalGenerated,
      totalDemand,
    },
    efficiencyByEntityId,
    gridByEntityId,
  };
}

export function updatePowerGrid(entities: Entity[], unlimited = false, map?: EnvironmentMap): PowerGridState {
  const { state, efficiencyByEntityId } = computePowerGrid(entities, map);

  if (unlimited) {
    for (const entity of entities) {
      if (isPowerBuilding(entity.type) && !entity.constructing) {
        state.poweredEntityIds.add(entity.id);
        efficiencyByEntityId.set(entity.id, 1);
      }
    }
    for (const link of state.links) {
      link.active = true;
    }
  }

  for (const entity of entities) {
    if (!isPowerBuilding(entity.type)) {
      continue;
    }
    entity.powered = state.poweredEntityIds.has(entity.id);
    if (entity.type === BUILDING_ELECTRIC_TURRET) {
      entity.powerEfficiency = efficiencyByEntityId.get(entity.id) ?? 0;
    }
  }

  return state;
}
