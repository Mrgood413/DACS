import { POWER_DETOUR_LIMIT } from '../config';
import { isTerrainBuildable } from '../building/isTerrainBuildable';
import type { EnvironmentMap, Point } from '../types';

const STEPS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** Địa hình không đổi trong trận nên đường dây đã tìm được giữ lại cho các khung hình sau. */
const cache = new WeakMap<EnvironmentMap, Map<string, Point[] | null>>();

/**
 * Đường dây đi theo ô từ ô from tới ô to, né nước và tường môi trường.
 * Ưu tiên chữ L ngang trước, rồi chữ L dọc trước, cuối cùng mới đi vòng theo đường ngắn nhất.
 * @returns Các ô đầu, ô rẽ và ô cuối; null nếu không có đường hoặc phải vòng dài hơn POWER_DETOUR_LIMIT ô.
 */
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

/** Chữ L qua ô rẽ corner nếu mọi ô trên đường đều trống. */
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

/** Tìm đường ngắn nhất (BFS 4 hướng), không đi quá độ dài cho phép. */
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

/** Bỏ các điểm nằm giữa một đoạn thẳng, chỉ giữ hai đầu và các ô rẽ. */
function simplify(path: Point[]): Point[] {
  const points = path.filter((p, i) => i === 0 || p.x !== path[i - 1].x || p.y !== path[i - 1].y);
  return points.filter((p, i) => {
    const before = points[i - 1];
    const after = points[i + 1];
    return !before || !after || !((before.x === p.x && p.x === after.x) || (before.y === p.y && p.y === after.y));
  });
}
