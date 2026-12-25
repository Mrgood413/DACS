import {
  BUILDING_POWER_NODE,
  BUILDING_POWER_PLANT,
  POWER_CLUSTER_GAP,
  POWER_NODE_RANGE,
  STAT_BY_BUILDING,
  TILE_SIZE,
} from '../config';
import { getEntityCenter } from '../entity/getEntityCenter';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import type { Entity, EntityType, EnvironmentMap, Point, PowerGridState, PowerLink, Wire } from '../types';
import { chooseWireRoute, getWireRoute } from './getWireRoute';

type CanWire = (a: Entity, b: Entity) => boolean;
type Link = { from: Entity; to: Entity; route?: Point[] };

function getPowerUsage(type: EntityType): number {
  return STAT_BY_BUILDING[type]?.powerusage ?? 0;
}

export function isPowerBuilding(type: EntityType): boolean {
  return type === BUILDING_POWER_NODE || getPowerUsage(type) !== 0;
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

function buildLinks(entities: Entity[], adj: Map<number, number[]>, canWire: CanWire): Link[] {
  const links: Link[] = [];
  const poles: Entity[] = [];
  const waiting = new Set<Entity>();
  const rootOf = new Map<Entity, Entity>();
  const parent = new Map<number, number>();
  const findSet = (id: number): number => {
    const up = parent.get(id);
    return up === undefined ? id : findSet(up);
  };

  const inRange = (pole: Entity, device: Entity): boolean => canPowerConnect(pole, device);

  const link = (from: Entity, to: Entity, route?: Point[]): void => {
    adj.get(from.id)?.push(to.id);
    adj.get(to.id)?.push(from.id);
    links.push({ from, to, route });
  };
  const attach = (from: Entity, device: Entity, root: Entity): void => {
    link(from, device);
    rootOf.set(device, root);
    waiting.delete(device);
  };

  const connect = (device: Entity): void => {
    const openPoles = poles.filter((pole) => inRange(pole, device) && canWire(pole, device));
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
    for (;;) {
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

  const sorted = [...entities].sort((a, b) => a.id - b.id);
  const isPole = (entity: Entity): boolean => entity.type === BUILDING_POWER_NODE;

  /** Giữ dây đang có; cụm bị đứt khỏi trụ thì chỉ kéo một dây nối lại, không nối được mới tháo ra. */
  const restoreLinks = (): void => {
    const byId = new Map(sorted.map((entity) => [entity.id, entity]));
    const old: Link[] = sorted.flatMap((to) =>
      (to.wires ?? []).flatMap(({ id, route }) => {
        const from = byId.get(id);
        return from === undefined ? [] : [{ from, to, route }];
      }),
    );
    const neighbours = new Map<Entity, Entity[]>();
    for (const { from, to } of old) {
      neighbours.set(from, [...(neighbours.get(from) ?? []), to]);
      neighbours.set(to, [...(neighbours.get(to) ?? []), from]);
      if (isPole(from) && isPole(to)) {
        parent.set(findSet(to.id), findSet(from.id));
      }
    }
    const spread = (start: Entity): Entity[] => {
      const found = new Set([start]);
      for (const entity of found) {
        for (const next of neighbours.get(entity) ?? []) {
          if (!isPole(next)) {
            found.add(next);
          }
        }
      }
      return [...found];
    };

    poles.push(...sorted.filter((entity) => isPole(entity) && neighbours.has(entity)));
    for (const pole of poles) {
      for (const device of spread(pole).slice(1)) {
        rootOf.set(device, pole);
      }
    }
    const dropped = new Set<Entity>();
    const bridges: Link[] = [];
    for (const start of neighbours.keys()) {
      if (isPole(start) || rootOf.has(start) || dropped.has(start)) {
        continue;
      }
      const group = spread(start);
      let best: { from: Entity; to: Entity; root: Entity; distance: number } | undefined;
      for (const from of [...sorted.filter(isPole), ...rootOf.keys()]) {
        const root = rootOf.get(from) ?? from;
        if (!group.every((device) => inRange(root, device))) {
          continue;
        }
        for (const to of group) {
          const distance = getDistance(from, to);
          const near = isPole(from) || getGap(from, to) <= POWER_CLUSTER_GAP;
          if (near && distance < (best?.distance ?? Infinity) && canWire(from, to)) {
            best = { from, to, root, distance };
          }
        }
      }
      for (const device of group) {
        if (best === undefined) {
          dropped.add(device);
        } else {
          rootOf.set(device, best.root);
        }
      }
      if (best !== undefined) {
        if (!poles.includes(best.root)) {
          poles.push(best.root);
        }
        bridges.push({ from: best.from, to: best.to });
      }
    }
    for (const { from, to, route } of [...old, ...bridges]) {
      if (!dropped.has(from) && !dropped.has(to)) {
        link(from, to, route);
      }
    }
  };

  restoreLinks();
  const restored = new Set<Entity>([...poles, ...rootOf.keys()]);
  // Trụ có sẵn dây xét trước, để khối xây xong muộn không giành chỗ của dây cũ.
  for (const entity of [...sorted.filter((e) => restored.has(e)), ...sorted.filter((e) => !restored.has(e))]) {
    if (!isPole(entity)) {
      if (restored.has(entity)) {
        continue;
      }
      waiting.add(entity);
      connect(entity);
      continue;
    }
    for (const other of [...poles].sort((a, b) => getDistance(entity, a) - getDistance(entity, b) || a.id - b.id)) {
      if (other === entity || !canPowerConnect(entity, other) || !canWire(other, entity)) {
        continue;
      }
      const setA = findSet(entity.id);
      const setB = findSet(other.id);
      if (setA !== setB) {
        parent.set(setA, setB);
        link(other, entity);
      }
    }
    if (!restored.has(entity)) {
      poles.push(entity);
    }
    gather(entity);
  }
  return links;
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

  const rawLinks = buildLinks(nodes, adj, (a, b) => map === undefined || getWireRoute(map, a, b) !== null);
  if (map !== undefined) {
    const routes = rawLinks.flatMap(({ route }) => (route === undefined ? [] : [route]));
    let blocks: Entity[] | undefined;
    for (const link of rawLinks) {
      if (link.route === undefined) {
        blocks ??= entities.filter((entity) => getEntityDefinition(entity.type).group === 'Architecture');
        link.route = chooseWireRoute(map, link.from, link.to, blocks, routes);
        routes.push(link.route);
      }
    }
  }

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
      const usage = getPowerUsage(entity.type);
      if (usage < 0) {
        compDemand -= usage;
      } else if (entity.type !== BUILDING_POWER_PLANT || entity.working) {
        compGen += usage;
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

  const links: PowerLink[] = rawLinks.map(({ from, to, route }) => ({
    fromId: from.id,
    toId: to.id,
    active: poweredEntityIds.has(from.id) && poweredEntityIds.has(to.id),
    route,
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
  const wiresByEntityId = new Map<number, Wire[]>();
  for (const { fromId, toId, route } of state.links) {
    const wires = wiresByEntityId.get(toId) ?? [];
    wires.push({ id: fromId, route });
    wiresByEntityId.set(toId, wires);
  }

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
    entity.wires = wiresByEntityId.get(entity.id) ?? [];
    entity.powered = state.poweredEntityIds.has(entity.id);
    if (getPowerUsage(entity.type) < 0) {
      entity.powerEfficiency = efficiencyByEntityId.get(entity.id) ?? 0;
    }
  }

  return state;
}
