import { ENV_WALL_NONE, TERRAIN_WATER } from '../config';
import type { Entity, EnvironmentMap, Point } from '../types';
import { findPath, isBlockingBuilding } from './findPath';

/** Quái chịu đi vòng tối đa ngần này ô để khỏi phải phá một ô công trình. */
export const DETOUR_TILES = 40;
const STEP_COST = 1;
const BREAK_COST = STEP_COST + DETOUR_TILES;
const DIRECTIONS: Point[] = [
  { x: 0, y: 1 },
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: -1 },
];

type CostField = { map: EnvironmentMap; goal: number; buildings: Uint8Array; costs: Int32Array };

/** Dùng chung cho cả đàn: chỉ tính lại khi công trình thay đổi. */
const fields = new WeakMap<Entity[], CostField>();

function getBuildingTiles(entities: Entity[], map: EnvironmentMap): Uint8Array {
  const tiles = new Uint8Array(map.width * map.height);
  for (const entity of entities) {
    if (!isBlockingBuilding(entity)) {
      continue;
    }
    for (let y = entity.y; y < entity.y + entity.height; y++) {
      tiles.fill(1, y * map.width + entity.x, y * map.width + entity.x + entity.width);
    }
  }
  return tiles;
}

/** Chi phí từ mỗi ô tới nhà chính, loang ngược từ nhà chính ra; -1 là không tới được. */
function computeCosts(map: EnvironmentMap, goal: number, buildings: Uint8Array): Int32Array {
  const { width, height } = map;
  const costs = new Int32Array(width * height).fill(-1);
  const buckets: number[][] = [[goal]];
  const best = new Int32Array(width * height).fill(0x7fffffff);
  best[goal] = 0;
  for (let cost = 0; cost < buckets.length; cost++) {
    for (const tile of buckets[cost] ?? []) {
      if (costs[tile] !== -1) {
        continue;
      }
      costs[tile] = cost;
      const next = cost + (buildings[tile] === 1 ? BREAK_COST : STEP_COST);
      const x = tile % width;
      const y = Math.floor(tile / width);
      for (const direction of DIRECTIONS) {
        const nx = x + direction.x;
        const ny = y + direction.y;
        const index = ny * width + nx;
        if (
          nx < 0 || ny < 0 || nx >= width || ny >= height ||
          best[index] <= next ||
          map.terrain[index] === TERRAIN_WATER ||
          map.wall[index] !== ENV_WALL_NONE
        ) {
          continue;
        }
        best[index] = next;
        (buckets[next] ??= []).push(index);
      }
    }
  }
  return costs;
}

function getCostField(entities: Entity[], map: EnvironmentMap, goal: number, buildings: Uint8Array): CostField {
  const cached = fields.get(entities);
  if (
    cached !== undefined &&
    cached.map === map &&
    cached.goal === goal &&
    cached.buildings.every((value, index) => value === buildings[index])
  ) {
    return cached;
  }
  const field = { map, goal, buildings, costs: computeCosts(map, goal, buildings) };
  fields.set(entities, field);
  return field;
}

function followCosts(start: Point, { map, goal, buildings, costs }: CostField): Point[] | null {
  const { width, height } = map;
  const path: Point[] = [];
  let { x, y } = start;
  while (y * width + x !== goal) {
    let next: Point | undefined;
    let nextCost = Infinity;
    for (const direction of DIRECTIONS) {
      const nx = x + direction.x;
      const ny = y + direction.y;
      const index = ny * width + nx;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height || costs[index] === -1) {
        continue;
      }
      const cost = costs[index] + (buildings[index] === 1 ? BREAK_COST : STEP_COST);
      if (cost < nextCost) {
        next = { x: nx, y: ny };
        nextCost = cost;
      }
    }
    if (next === undefined) {
      return null;
    }
    path.push(next);
    ({ x, y } = next);
  }
  return path;
}

/** Đường của quái tới nhà chính: né công trình nếu còn lối gần đó, bị bịt kín thì đi xuyên qua công trình để phá. */
export function findRoute(start: Point, core: Point, entities: Entity[], map: EnvironmentMap): Point[] | null {
  const direct = findPath(start, core, map);
  if (direct === null) {
    return null;
  }
  const buildings = getBuildingTiles(entities, map);
  if (direct.every(({ x, y }) => buildings[y * map.width + x] === 0)) {
    return direct;
  }
  const field = getCostField(entities, map, core.y * map.width + core.x, buildings);
  return followCosts({ x: Math.floor(start.x), y: Math.floor(start.y) }, field);
}
