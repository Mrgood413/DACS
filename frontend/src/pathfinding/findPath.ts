import { BUILDING_CORE, ENV_WALL_NONE, TERRAIN_WATER } from '../config';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import type { Entity, EnvironmentMap, Point } from '../types';

const BREAK_HP_COST_WEIGHT = 1000;

/** Kết quả tìm đường phá block yếu nhất khi đường tới Core bị chặn hoàn toàn. */
export type BreakthroughPathResult = {
  path: Point[];
  targetEntity: Entity | null;
};

/**
 * Tìm công trình (không tính Core) đang chiếm ô (x, y) và có thể bị enemy phá.
 * @param entities Danh sách thực thể hiện có.
 * @param x Toạ độ ô X.
 * @param y Toạ độ ô Y.
 * @param enemyId ID enemy để tránh tự chặn (tuỳ chọn).
 */
export function getBlockingBuildingAt(
  entities: Entity[],
  x: number,
  y: number,
  enemyId?: number,
): Entity | undefined {
  for (const entity of entities) {
    if (enemyId !== undefined && entity.id === enemyId) {
      continue;
    }
    if (entity.type === BUILDING_CORE) {
      continue;
    }
    if (getEntityDefinition(entity.type).group !== 'Architecture') {
      continue;
    }
    if (entity.hp <= 0 && !entity.constructing) {
      continue;
    }
    if (x >= entity.x && x < entity.x + entity.width && y >= entity.y && y < entity.y + entity.height) {
      return entity;
    }
  }
  return undefined;
}

/**
 * Kiểm tra xem một ô (x, y) có thể đi qua được cho enemy hay không.
 * - Phải nằm trong ranh giới bản đồ.
 * - Không phải nước.
 * - Không có tường môi trường.
 * - Không có công trình (trừ Core - đích cuối cùng của enemy).
 * @param map Map môi trường.
 * @param entities Danh sách thực thể hiện có.
 * @param x Toạ độ ô theo chiều ngang.
 * @param y Toạ độ ô theo chiều dọc.
 * @param enemyId ID của enemy hiện tại (để không chặn chính nó).
 * @returns true nếu ô có thể đi qua.
 */
function isWalkableForEnemy(
  map: EnvironmentMap,
  entities: Entity[],
  x: number,
  y: number,
  enemyId: number,
  allowWater: boolean,
): boolean {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) {
    return false;
  }

  const index = y * map.width + x;

  if (map.terrain[index] === TERRAIN_WATER && !allowWater) {
    return false;
  }

  if (map.wall[index] !== ENV_WALL_NONE) {
    return false;
  }

  return getBlockingBuildingAt(entities, x, y, enemyId) === undefined;
}

/**
 * Tìm đường đi ngắn nhất từ start đến goal cho enemy bằng thuật toán BFS.
 * Đường đi tránh qua nước, tường môi trường, công trình (trừ Core).
 * @param start Vị trí bắt đầu (ô của enemy).
 * @param goal Vị trí đích (ô của Core).
 * @param map Map môi trường.
 * @param entities Danh sách thực thể hiện có.
 * @param enemyId ID của enemy hiện tại.
 * @returns Mảng các ô từ start đến goal (không bao gồm start), hoặc null nếu không tìm được đường.
 */
export function findPath(
  start: Point,
  goal: Point,
  map: EnvironmentMap,
  entities: Entity[],
  enemyId: number,
): Point[] | null {
  const { width, height } = map;

  if (
    start.x < 0 || start.x >= width || start.y < 0 || start.y >= height ||
    goal.x < 0 || goal.x >= width || goal.y < 0 || goal.y >= height
  ) {
    return null;
  }

  const startX = Math.floor(start.x);
  const startY = Math.floor(start.y);
  const goalX = Math.floor(goal.x);
  const goalY = Math.floor(goal.y);

  if (startX === goalX && startY === goalY) {
    return [];
  }

  const totalCells = width * height;
  const visited = new Uint8Array(totalCells);
  const parent = new Int32Array(totalCells).fill(-1);
  const queueX = new Int32Array(totalCells);
  const queueY = new Int32Array(totalCells);

  let head = 0;
  let tail = 0;
  const startIdx = startY * width + startX;
  const startedOnWater = map.terrain[startIdx] === TERRAIN_WATER;
  visited[startIdx] = 1;
  queueX[tail] = startX;
  queueY[tail] = startY;
  tail++;

  const directions: Point[] = [
    { x: 0, y: 1 },  // xuống (ưu tiên tiến vào hành lang thay vì đi ngang dọc mép border)
    { x: 1, y: 0 },  // phải
    { x: -1, y: 0 }, // trái
    { x: 0, y: -1 }, // lên
  ];

  while (head < tail) {
    const px = queueX[head];
    const py = queueY[head];
    const pIdx = py * width + px;
    const allowWater = startedOnWater && map.terrain[pIdx] === TERRAIN_WATER;
    head++;

    for (const dir of directions) {
      const nx = px + dir.x;
      const ny = py + dir.y;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
        continue;
      }

      const nIdx = ny * width + nx;
      if (visited[nIdx] === 1) {
        continue;
      }

      if (!(nx === goalX && ny === goalY)) {
        if (!isWalkableForEnemy(map, entities, nx, ny, enemyId, allowWater)) {
          continue;
        }
      }

      visited[nIdx] = 1;
      parent[nIdx] = pIdx;

      if (nx === goalX && ny === goalY) {
        const path: Point[] = [];
        let curr = nIdx;
        while (curr !== startIdx && curr !== -1) {
          const cx = curr % width;
          const cy = Math.floor(curr / width);
          path.push({ x: cx, y: cy });
          curr = parent[curr];
        }
        path.reverse();
        return path;
      }

      queueX[tail] = nx;
      queueY[tail] = ny;
      tail++;
    }
  }

  return null;
}

/**
 * Khi đường đi tự do tới Core bị chặn hoàn toàn, dùng Dijkstra tìm tuyến đường xuyên qua
 * các công trình của người chơi có tổng lượng máu cần phá nhỏ nhất (ưu tiên chỗ yếu nhất,
 * nếu máu bằng nhau thì chọn đường gần nhất). Không đi xuyên qua tường môi trường hay nước.
 * Trả về đường đi và công trình đầu tiên nằm trên tuyến để enemy tiến tới phá.
 */
export function findWeakestBreakPath(
  start: Point,
  goal: Point,
  map: EnvironmentMap,
  entities: Entity[],
  enemyId: number,
): BreakthroughPathResult | null {
  const { width, height } = map;

  if (
    start.x < 0 || start.x >= width || start.y < 0 || start.y >= height ||
    goal.x < 0 || goal.x >= width || goal.y < 0 || goal.y >= height
  ) {
    return null;
  }

  const startX = Math.floor(start.x);
  const startY = Math.floor(start.y);
  const goalX = Math.floor(goal.x);
  const goalY = Math.floor(goal.y);

  if (startX === goalX && startY === goalY) {
    return { path: [], targetEntity: null };
  }

  const totalCells = width * height;
  const blockerGrid = new Array<Entity | undefined>(totalCells);
  for (const entity of entities) {
    if (entity.id === enemyId || entity.type === BUILDING_CORE) {
      continue;
    }
    if (getEntityDefinition(entity.type).group !== 'Architecture') {
      continue;
    }
    if (entity.hp <= 0 && !entity.constructing) {
      continue;
    }
    const minY = Math.max(0, Math.floor(entity.y));
    const maxY = Math.min(height - 1, Math.floor(entity.y + entity.height - 1));
    const minX = Math.max(0, Math.floor(entity.x));
    const maxX = Math.min(width - 1, Math.floor(entity.x + entity.width - 1));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        blockerGrid[y * width + x] = entity;
      }
    }
  }

  const dist = new Float64Array(totalCells).fill(Infinity);
  const parent = new Int32Array(totalCells).fill(-1);
  const startIdx = startY * width + startX;
  const goalIdx = goalY * width + goalX;
  const startedOnWater = map.terrain[startIdx] === TERRAIN_WATER;
  dist[startIdx] = 0;

  // Binary min-heap lưu (cost, cellIndex) cho Dijkstra nhanh trên lưới 100×100.
  const heapCells: number[] = [startIdx];
  const heapCosts: number[] = [0];

  const swapHeap = (a: number, b: number) => {
    const tc = heapCells[a];
    heapCells[a] = heapCells[b];
    heapCells[b] = tc;
    const tk = heapCosts[a];
    heapCosts[a] = heapCosts[b];
    heapCosts[b] = tk;
  };

  const pushHeap = (cell: number, cost: number) => {
    let i = heapCells.length;
    heapCells.push(cell);
    heapCosts.push(cost);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapCosts[p] <= heapCosts[i]) {
        break;
      }
      swapHeap(p, i);
      i = p;
    }
  };

  const popHeap = (): [number, number] => {
    const cell = heapCells[0];
    const cost = heapCosts[0];
    const lastCell = heapCells.pop()!;
    const lastCost = heapCosts.pop()!;
    if (heapCells.length > 0) {
      heapCells[0] = lastCell;
      heapCosts[0] = lastCost;
      let i = 0;
      const n = heapCells.length;
      while (true) {
        let smallest = i;
        const left = i * 2 + 1;
        const right = i * 2 + 2;
        if (left < n && heapCosts[left] < heapCosts[smallest]) {
          smallest = left;
        }
        if (right < n && heapCosts[right] < heapCosts[smallest]) {
          smallest = right;
        }
        if (smallest === i) {
          break;
        }
        swapHeap(i, smallest);
        i = smallest;
      }
    }
    return [cell, cost];
  };

  const dx = [0, 1, -1, 0];
  const dy = [1, 0, 0, -1];

  while (heapCells.length > 0) {
    const [pIdx, pCost] = popHeap();
    if (pCost > dist[pIdx]) {
      continue;
    }
    if (pIdx === goalIdx) {
      break;
    }

    const px = pIdx % width;
    const py = Math.floor(pIdx / width);
    const prevBlocker = blockerGrid[pIdx];
    const allowWater = startedOnWater && map.terrain[pIdx] === TERRAIN_WATER;

    for (let d = 0; d < 4; d++) {
      const nx = px + dx[d];
      const ny = py + dy[d];
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
        continue;
      }
      const nIdx = ny * width + nx;
      if (nIdx !== goalIdx) {
        if ((map.terrain[nIdx] === TERRAIN_WATER && !allowWater) || map.wall[nIdx] !== ENV_WALL_NONE) {
          continue;
        }
      }

      const blocker = nIdx === goalIdx ? undefined : blockerGrid[nIdx];
      let stepCost = 1;
      if (blocker !== undefined && blocker !== prevBlocker) {
        stepCost += Math.max(1, blocker.hp) * BREAK_HP_COST_WEIGHT;
      }

      const nextCost = pCost + stepCost;
      if (nextCost < dist[nIdx]) {
        dist[nIdx] = nextCost;
        parent[nIdx] = pIdx;
        pushHeap(nIdx, nextCost);
      }
    }
  }

  if (dist[goalIdx] === Infinity) {
    return null;
  }

  const path: Point[] = [];
  let curr = goalIdx;
  while (curr !== startIdx && curr !== -1) {
    path.push({ x: curr % width, y: Math.floor(curr / width) });
    curr = parent[curr];
  }
  path.reverse();

  let targetEntity: Entity | null = null;
  for (const step of path) {
    const blocker = blockerGrid[step.y * width + step.x];
    if (blocker !== undefined) {
      targetEntity = blocker;
      break;
    }
  }

  return { path, targetEntity };
}
