import { ENV_WALL_NONE, isEnemyType } from '../config';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import type { Entity, EnvironmentMap } from '../types';

/**
 * Tính các ô đang nhìn thấy từ mọi công trình và đơn vị đồng minh, theo bán kính và vật cản.
 * @param map Bản đồ địa hình và tường môi trường.
 * @param entities Các thực thể hiện có.
 * @param sightRange Tầm nhìn tính bằng ô.
 * @returns Mảng phẳng Uint8Array; giá trị 1 là nhìn thấy, 0 là bị che.
 */
export function getVisibilityMap(
  map: EnvironmentMap,
  entities: Entity[],
  sightRange: number,
): Uint8Array {
  const visibility = new Uint8Array(map.width * map.height);
  if (!Number.isFinite(sightRange) || sightRange < 0) {
    throw new RangeError('Tầm nhìn phải là số hữu hạn không âm');
  }

  const buildingBlockers = new Uint8Array(map.width * map.height);
  const sources = entities.filter((entity) => !isEnemyType(entity.type));
  for (const entity of entities) {
    if (getEntityDefinition(entity.type).group !== 'Architecture') {
      continue;
    }
    const minX = Math.max(0, Math.floor(entity.x));
    const minY = Math.max(0, Math.floor(entity.y));
    const maxX = Math.min(map.width, Math.ceil(entity.x + entity.width));
    const maxY = Math.min(map.height, Math.ceil(entity.y + entity.height));
    for (let y = minY; y < maxY; y++) {
      for (let x = minX; x < maxX; x++) {
        buildingBlockers[y * map.width + x] = 1;
      }
    }
  }

  const sightRangeSquared = sightRange * sightRange;
  for (const source of sources) {
    const sourceX = source.x + source.width / 2;
    const sourceY = source.y + source.height / 2;
    const originX = Math.floor(sourceX);
    const originY = Math.floor(sourceY);
    if (originX < 0 || originX >= map.width || originY < 0 || originY >= map.height) {
      continue;
    }

    const minX = Math.max(0, Math.floor(sourceX - sightRange - 0.5));
    const maxX = Math.min(map.width - 1, Math.ceil(sourceX + sightRange - 0.5));
    const minY = Math.max(0, Math.floor(sourceY - sightRange - 0.5));
    const maxY = Math.min(map.height - 1, Math.ceil(sourceY + sightRange - 0.5));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dx = x + 0.5 - sourceX;
        const dy = y + 0.5 - sourceY;
        if (dx * dx + dy * dy > sightRangeSquared) {
          continue;
        }
        if (hasLineOfSight(map, buildingBlockers, source, originX, originY, x, y)) {
          visibility[y * map.width + x] = 1;
        }
      }
    }
  }

  return visibility;
}

function hasLineOfSight(
  map: EnvironmentMap,
  buildingBlockers: Uint8Array,
  source: Entity,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
): boolean {
  let x = startX;
  let y = startY;
  const dx = Math.abs(endX - startX);
  const stepX = startX < endX ? 1 : -1;
  const dy = Math.abs(endY - startY);
  const stepY = startY < endY ? 1 : -1;
  let error = dx - dy;

  while (x !== endX || y !== endY) {
    const doubledError = error * 2;
    if (doubledError > -dy) {
      error -= dy;
      x += stepX;
    }
    if (doubledError < dx) {
      error += dx;
      y += stepY;
    }
    if (x === endX && y === endY) {
      return true;
    }

    const index = y * map.width + x;
    const isSourceBuilding =
      x >= source.x &&
      x < source.x + source.width &&
      y >= source.y &&
      y < source.y + source.height;
    if (
      map.wall[index] !== ENV_WALL_NONE ||
      (buildingBlockers[index] === 1 && !isSourceBuilding)
    ) {
      return false;
    }
  }
  return true;
}
