import { BUILDING_CORE, ENV_WALL_NONE, TERRAIN_WATER } from '../config';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import type { Entity, EnvironmentMap, Point } from '../types';

/** Công trình chắn đường quái; nhà chính là đích nên không tính. */
export function isBlockingBuilding(entity: Entity): boolean {
  return (
    entity.type !== BUILDING_CORE &&
    getEntityDefinition(entity.type).group === 'Architecture' &&
    (entity.hp > 0 || entity.constructing === true)
  );
}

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
    if (!isBlockingBuilding(entity)) {
      continue;
    }
    if (x >= entity.x && x < entity.x + entity.width && y >= entity.y && y < entity.y + entity.height) {
      return entity;
    }
  }
  return undefined;
}

function isWalkable(map: EnvironmentMap, x: number, y: number): boolean {
  const index = y * map.width + x;
  return map.terrain[index] !== TERRAIN_WATER && map.wall[index] === ENV_WALL_NONE;
}

/** Đường ngắn nhất theo địa hình, không tính công trình (đường của quái: xem findRoute). */
export function findPath(
  start: Point,
  goal: Point,
  map: EnvironmentMap,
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
        if (!isWalkable(map, nx, ny)) {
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
