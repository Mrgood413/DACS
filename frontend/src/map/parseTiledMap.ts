import {
  ENV_WALL_STONE,
  TERRAIN_COPPER_ORE,
  TERRAIN_GRASS,
  TERRAIN_IRON_ORE,
  TERRAIN_SAND,
  TERRAIN_WATER,
  TILE_SIZE,
} from '../config';
import type { EnvironmentMap, Point } from '../types';
import { createEnvironmentMap } from './createEnvironmentMap';

const TERRAIN_GIDS: Record<number, number> = {
  10: TERRAIN_GRASS,
  11: TERRAIN_SAND,
  12: TERRAIN_WATER,
  13: TERRAIN_COPPER_ORE,
  14: TERRAIN_IRON_ORE,
};
const STONE_WALL_GID = 15;
const BASE_GID = 17;
const BASE_HEIGHT_IN_TILES = 3;

export type ParsedTiledMap = {
  environment: EnvironmentMap;
  corePosition: Point;
};

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label} trong map không hợp lệ.`);
  }
  return value as Record<string, unknown>;
}

function readPositiveInteger(value: unknown, label: string): number {
  if (!Number.isInteger(value) || typeof value !== 'number' || value <= 0) {
    throw new Error(`${label} trong map phải là số nguyên dương.`);
  }
  return value;
}

function readTileLayer(map: Record<string, unknown>, name: string, tileCount: number): number[] {
  const layers = map.layers;
  if (!Array.isArray(layers)) {
    throw new Error('Map không có danh sách layer hợp lệ.');
  }
  const layerValue = layers
    .map((layer) => asRecord(layer, 'Layer'))
    .find((layer) => layer.name === name);
  if (layerValue === undefined || layerValue.type !== 'tilelayer' || !Array.isArray(layerValue.data)) {
    throw new Error(`Map thiếu tile layer "${name}".`);
  }
  if (layerValue.data.length !== tileCount) {
    throw new Error(`Tile layer "${name}" không khớp kích thước map.`);
  }
  return layerValue.data.map((value, index) => {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 0xffffffff) {
      throw new Error(`GID tại ô ${index} của layer "${name}" không hợp lệ.`);
    }
    return value & 0x1fffffff;
  });
}

/**
 * Chuyển các GID của Tiled terrain.tsx thành dữ liệu map dùng bởi game.
 * GID 17 là base 3×3; tile lớn của Tiled được neo theo cạnh dưới ô dữ liệu.
 */
export function parseTiledMap(data: unknown): ParsedTiledMap {
  const source = asRecord(data, 'Dữ liệu map');
  const width = readPositiveInteger(source.width, 'Chiều rộng');
  const height = readPositiveInteger(source.height, 'Chiều cao');
  if (source.tilewidth !== TILE_SIZE || source.tileheight !== TILE_SIZE) {
    throw new Error(`Kích thước tile của map phải là ${TILE_SIZE}×${TILE_SIZE}.`);
  }

  const tileCount = width * height;
  const ground = readTileLayer(source, 'ground', tileCount);
  const onGround = readTileLayer(source, 'On ground', tileCount);
  const environment = createEnvironmentMap(width, height);

  for (let index = 0; index < tileCount; index++) {
    const terrainId = TERRAIN_GIDS[ground[index]];
    if (terrainId === undefined) {
      throw new Error(`GID ${ground[index]} không được hỗ trợ trong layer "ground" tại ô ${index}.`);
    }
    environment.terrain[index] = terrainId;
  }

  let baseIndex = -1;
  for (let index = 0; index < tileCount; index++) {
    const gid = onGround[index];
    if (gid === 0) {
      continue;
    }
    const terrainId = TERRAIN_GIDS[gid];
    if (terrainId !== undefined) {
      environment.terrain[index] = terrainId;
    } else if (gid === STONE_WALL_GID) {
      environment.wall[index] = ENV_WALL_STONE;
    } else if (gid === BASE_GID) {
      if (baseIndex !== -1) {
        throw new Error('Map chỉ được chứa một ô đánh dấu nhà chính.');
      }
      baseIndex = index;
    } else {
      throw new Error(`GID ${gid} không được hỗ trợ trong layer "On ground" tại ô ${index}.`);
    }
  }

  if (baseIndex === -1) {
    throw new Error('Map thiếu ô đánh dấu nhà chính (GID 17).');
  }
  const baseX = baseIndex % width;
  const baseY = Math.floor(baseIndex / width);
  const corePosition = { x: baseX, y: baseY - (BASE_HEIGHT_IN_TILES - 1) };
  if (
    corePosition.y < 0 ||
    corePosition.x + BASE_HEIGHT_IN_TILES > width ||
    corePosition.y + BASE_HEIGHT_IN_TILES > height
  ) {
    throw new Error('Vị trí nhà chính nằm ngoài kích thước map.');
  }

  return { environment, corePosition };
}
