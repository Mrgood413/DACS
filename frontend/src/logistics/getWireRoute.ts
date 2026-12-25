import { POWER_DETOUR_LIMIT } from '../config';
import { isTerrainBuildable } from '../building/isTerrainBuildable';
import type { Entity, EnvironmentMap, Point } from '../types';

const STEPS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

const cache = new WeakMap<EnvironmentMap, Map<string, Point[] | null>>();

export function getWireRoute(map: EnvironmentMap, from: Point, to: Point): Point[] | null {
  let routes = cache.get(map);
  if (routes === undefined) {
    routes = new Map();
    cache.set(map, routes);
  }
  const key = `${from.x},${from.y},${to.x},${to.y}`;
  let route = routes.get(key);
  if (route === undefined) {
    route =
      tryCorner(map, from, { x: to.x, y: from.y }, to) ??
      tryCorner(map, from, { x: from.x, y: to.y }, to) ??
      findDetour(map, from, to);
    routes.set(key, route);
  }
  return route;
}

function tryCorner(map: EnvironmentMap, from: Point, corner: Point, to: Point): Point[] | null {
  for (const [a, b] of [
    [from, corner],
    [corner, to],
  ]) {
    const length = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
    for (let i = 0; i <= length; i++) {
      if (!isTerrainBuildable(map, a.x + Math.sign(b.x - a.x) * i, a.y + Math.sign(b.y - a.y) * i)) {
        return null;
      }
    }
  }
  return simplify([from, corner, to]);
}

function findDetour(map: EnvironmentMap, from: Point, to: Point): Point[] | null {
  const limit = Math.abs(to.x - from.x) + Math.abs(to.y - from.y) + POWER_DETOUR_LIMIT;
  const indexOf = (p: Point): number => p.y * map.width + p.x;
  const previous = new Map<number, Point | null>([[indexOf(from), null]]);
  let frontier = [from];
  for (let step = 0; step < limit && frontier.length > 0; step++) {
    const next: Point[] = [];
    for (const tile of frontier) {
      for (const [dx, dy] of STEPS) {
        const neighbour = { x: tile.x + dx, y: tile.y + dy };
        if (!isTerrainBuildable(map, neighbour.x, neighbour.y) || previous.has(indexOf(neighbour))) {
          continue;
        }
        previous.set(indexOf(neighbour), tile);
        if (neighbour.x === to.x && neighbour.y === to.y) {
          const path: Point[] = [];
          for (let at: Point | null = neighbour; at !== null; at = previous.get(indexOf(at)) ?? null) {
            path.unshift(at);
          }
          return simplify(path);
        }
        next.push(neighbour);
      }
    }
    frontier = next;
  }
  return null;
}

function simplify(path: Point[]): Point[] {
  const points = path.filter((p, i) => i === 0 || p.x !== path[i - 1].x || p.y !== path[i - 1].y);
  return points.filter((p, i) => {
    const before = points[i - 1];
    const after = points[i + 1];
    return !before || !after || !((before.x === p.x && p.x === after.x) || (before.y === p.y && p.y === after.y));
  });
}

type Segment = { x0: number; x1: number; y0: number; y1: number };

const COST_BLOCK = 10;
const COST_OVERLAP = 1;
const COST_CROSS = 1;
const COST_BEND = 2;
const COST_EXTRA_TILE = 1.5;
/** Khúc gấp lộ ra ngay cạnh khối 1×1, đáng lẽ phải nằm khuất dưới khối 2×2. */
const COST_JOG = 5;
const DETOUR_TILES = 2;

/** Chọn đường nối tâm hai khối: ít chui qua khối khác, ít đè dây có sẵn, ít gấp khúc. Toạ độ tính theo tâm ô. */
export function chooseWireRoute(
  map: EnvironmentMap,
  a: Entity,
  b: Entity,
  blocks: Entity[],
  routes: Point[][],
): Point[] {
  const from = getTileCenter(a);
  const to = getTileCenter(b);
  const others = blocks.filter((block) => block.id !== a.id && block.id !== b.id);
  const wires = routes.flatMap(getSegments);
  const shortest = Math.abs(to.x - from.x) + Math.abs(to.y - from.y);

  let best: Point[] | undefined;
  let bestCost = Infinity;
  for (const path of getCandidates(from, to)) {
    const segments = getSegments(path);
    if (!segments.every((segment) => isClear(map, segment))) {
      continue;
    }
    const length = segments.reduce((sum, segment) => sum + getLength(segment), 0);
    let cost = COST_BEND * (path.length - 2) + COST_EXTRA_TILE * (length - shortest);
    if (path.length > 2) {
      if (a.width === 1 && getLength(segments[0]) < 1) {
        cost += COST_JOG;
      }
      if (b.width === 1 && getLength(segments[segments.length - 1]) < 1) {
        cost += COST_JOG;
      }
    }
    cost += COST_BLOCK * others.filter((block) => segments.some((segment) => hitsBlock(segment, block))).length;
    for (const segment of segments) {
      for (const wire of wires) {
        cost += getWireCost(segment, wire);
      }
    }
    if (cost < bestCost - 1e-9) {
      best = path;
      bestCost = cost;
    }
  }
  return best ?? simplify([from, ...(getWireRoute(map, a, b) ?? []).map(({ x, y }) => ({ x, y })), to]);
}

function getTileCenter(entity: Entity): Point {
  return { x: entity.x + (entity.width - 1) / 2, y: entity.y + (entity.height - 1) / 2 };
}

function getCandidates(from: Point, to: Point): Point[][] {
  const paths = [
    [from, { x: to.x, y: from.y }, to],
    [from, { x: from.x, y: to.y }, to],
  ];
  for (let x = Math.ceil(Math.min(from.x, to.x)) - DETOUR_TILES; x <= Math.max(from.x, to.x) + DETOUR_TILES; x++) {
    paths.push([from, { x, y: from.y }, { x, y: to.y }, to]);
  }
  for (let y = Math.ceil(Math.min(from.y, to.y)) - DETOUR_TILES; y <= Math.max(from.y, to.y) + DETOUR_TILES; y++) {
    paths.push([from, { x: from.x, y }, { x: to.x, y }, to]);
  }
  return paths.map(simplify);
}

function getSegments(path: Point[]): Segment[] {
  return path.slice(1).map((b, i) => {
    const a = path[i];
    return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) };
  });
}

function getLength(segment: Segment): number {
  return segment.x1 - segment.x0 + segment.y1 - segment.y0;
}

function isClear(map: EnvironmentMap, segment: Segment): boolean {
  for (let y = Math.floor(segment.y0); y <= Math.ceil(segment.y1); y++) {
    for (let x = Math.floor(segment.x0); x <= Math.ceil(segment.x1); x++) {
      if (!isTerrainBuildable(map, x, y)) {
        return false;
      }
    }
  }
  return true;
}

function hitsBlock(segment: Segment, block: Entity): boolean {
  return (
    segment.x1 > block.x - 0.5 &&
    segment.x0 < block.x + block.width - 0.5 &&
    segment.y1 > block.y - 0.5 &&
    segment.y0 < block.y + block.height - 0.5
  );
}

function getWireCost(a: Segment, b: Segment): number {
  const x = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const y = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  if (x < 0 || y < 0) {
    return 0;
  }
  if (x > 0 || y > 0) {
    return COST_OVERLAP * (x + y);
  }
  const inside = (segment: Segment): boolean =>
    segment.x0 === segment.x1
      ? Math.max(a.y0, b.y0) > segment.y0 && Math.min(a.y1, b.y1) < segment.y1
      : Math.max(a.x0, b.x0) > segment.x0 && Math.min(a.x1, b.x1) < segment.x1;
  return inside(a) && inside(b) ? COST_CROSS : 0;
}
