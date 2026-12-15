import { BUILDING_CORE, ENV_WALL_NONE, TERRAIN_WATER } from '../config';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import type { Entity, EnvironmentMap, Point } from '../types';

const BREAK_HP_COST_WEIGHT = 1000;

export type BreakthroughPathResult = {
  path: Point[];
  targetEntity: Entity | null;
};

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

function isWalkableForEnemy(
  map: EnvironmentMap,
  entities: Entity[],
  x: number,
  y: number,
  enemyId: number,
): boolean {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) {
    return false;
  }

  const index = y * map.width + x;

  if (map.terrain[index] === TERRAIN_WATER) {
    return false;
  }

  if (map.wall[index] !== ENV_WALL_NONE) {
    return false;
  }

  return getBlockingBuildingAt(entities, x, y, enemyId) === undefined;
}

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
  visited[startIdx] = 1;
  queueX[tail] = startX;
  queueY[tail] = startY;
  tail++;

  const directions: Point[] = [
    { x: 0, y: 1 },
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: -1 },
  ];

  while (head < tail) {
    const px = queueX[head];
    const py = queueY[head];
    const pIdx = py * width + px;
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
        if (!isWalkableForEnemy(map, entities, nx, ny, enemyId)) {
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
  dist[startIdx] = 0;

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

    for (let d = 0; d < 4; d++) {
      const nx = px + dx[d];
      const ny = py + dy[d];
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
        continue;
      }
      const nIdx = ny * width + nx;
      if (nIdx !== goalIdx) {
        if (map.terrain[nIdx] === TERRAIN_WATER || map.wall[nIdx] !== ENV_WALL_NONE) {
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
