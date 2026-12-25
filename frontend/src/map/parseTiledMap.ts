import {
  ENV_WALL_NONE,
  ENV_WALL_STONE,
  TERRAIN_COAL_ORE,
  TERRAIN_COPPER_ORE,
  TERRAIN_CRYSTAL_ORE,
  TERRAIN_GRASS,
  TERRAIN_IRON_ORE,
  TERRAIN_SAND,
  TERRAIN_WATER,
  TILE_SIZE,
} from '../config';
import type { SpawnNode, SpawnNodeGroup } from '../spawn/types';
import type { EnvironmentMap, Point } from '../types';
import { createEnvironmentMap } from './createEnvironmentMap';

const TERRAIN_GIDS: Record<number, number> = {
  10: TERRAIN_GRASS,
  11: TERRAIN_SAND,
  12: TERRAIN_WATER,
  13: TERRAIN_COPPER_ORE,
  14: TERRAIN_IRON_ORE,
  16: TERRAIN_COAL_ORE,
};
const STONE_WALL_GID = 15;
const CRYSTAL_ORE_GID = 17;
const BASE_GID = 17;
const BASE_HEIGHT_IN_TILES = 3;

export type ParsedTiledMap = {
  environment: EnvironmentMap;
  corePosition: Point;
  spawnNodeGroups: SpawnNodeGroup[];
  mapId?: string;
};

type MapEdge = 'left' | 'right' | 'top' | 'bottom';

function readTiledProperty(entity: Record<string, unknown>, name: string): unknown {
  const properties = entity.properties;
  if (!Array.isArray(properties)) {
    return undefined;
  }
  for (const rawProp of properties) {
    if (rawProp !== null && typeof rawProp === 'object' && !Array.isArray(rawProp)) {
      const prop = rawProp as Record<string, unknown>;
      if (prop.name === name) {
        return prop.value;
      }
    }
  }
  return undefined;
}

function readObjectBoundsPx(obj: Record<string, unknown>): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  const baseX = typeof obj.x === 'number' && Number.isFinite(obj.x) ? obj.x : 0;
  const baseY = typeof obj.y === 'number' && Number.isFinite(obj.y) ? obj.y : 0;
  const points = Array.isArray(obj.polygon)
    ? obj.polygon
    : Array.isArray(obj.polyline)
      ? obj.polyline
      : null;

  if (points && points.length > 0) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const rawPoint of points) {
      const pt = asRecord(rawPoint, 'Điểm polygon spawnnode');
      const px = typeof pt.x === 'number' && Number.isFinite(pt.x) ? pt.x : 0;
      const py = typeof pt.y === 'number' && Number.isFinite(pt.y) ? pt.y : 0;
      minX = Math.min(minX, baseX + px);
      maxX = Math.max(maxX, baseX + px);
      minY = Math.min(minY, baseY + py);
      maxY = Math.max(maxY, baseY + py);
    }
    return { minX, maxX, minY, maxY };
  }

  const width = typeof obj.width === 'number' && Number.isFinite(obj.width) ? obj.width : 0;
  const height = typeof obj.height === 'number' && Number.isFinite(obj.height) ? obj.height : 0;
  return {
    minX: Math.min(baseX, baseX + width),
    maxX: Math.max(baseX, baseX + width),
    minY: Math.min(baseY, baseY + height),
    maxY: Math.max(baseY, baseY + height),
  };
}

function intervalDistanceToValue(min: number, max: number, value: number): number {
  if (min <= value && value <= max) {
    return 0;
  }
  return Math.min(Math.abs(min - value), Math.abs(max - value));
}

function resolveSpawnEdge(
  bounds: { minX: number; maxX: number; minY: number; maxY: number },
  mapWidth: number,
  mapHeight: number,
): MapEdge {
  const mapPxW = mapWidth * TILE_SIZE;
  const mapPxH = mapHeight * TILE_SIZE;
  const spanX = bounds.maxX - bounds.minX;
  const spanY = bounds.maxY - bounds.minY;

  const candidates: Array<{ edge: MapEdge; dist: number; span: number }> = [
    { edge: 'left', dist: intervalDistanceToValue(bounds.minX, bounds.maxX, 0), span: spanY },
    { edge: 'right', dist: intervalDistanceToValue(bounds.minX, bounds.maxX, mapPxW), span: spanY },
    { edge: 'top', dist: intervalDistanceToValue(bounds.minY, bounds.maxY, 0), span: spanX },
    { edge: 'bottom', dist: intervalDistanceToValue(bounds.minY, bounds.maxY, mapPxH), span: spanX },
  ];

  candidates.sort((a, b) => {
    if (Math.abs(a.dist - b.dist) > 1e-6) {
      return a.dist - b.dist;
    }
    return b.span - a.span;
  });

  return candidates[0].edge;
}

function toTileSpan(minPx: number, maxPx: number, maxTiles: number): [number, number] {
  let start = Math.max(0, Math.round(minPx / TILE_SIZE));
  let end = Math.min(maxTiles - 1, Math.round(maxPx / TILE_SIZE) - 1);
  if (end < start) {
    start = Math.max(0, Math.min(maxTiles - 1, Math.floor(minPx / TILE_SIZE)));
    end = Math.max(0, Math.min(maxTiles - 1, Math.floor(Math.max(minPx, maxPx - 1e-6) / TILE_SIZE)));
  }
  return [start, end];
}

function parseSpawnNodeGroups(
  map: Record<string, unknown>,
  environment: EnvironmentMap,
): SpawnNodeGroup[] {
  const layers = map.layers;
  if (!Array.isArray(layers)) {
    return [];
  }
  const spawnLayer = layers
    .map((layer) => asRecord(layer, 'Layer'))
    .find((layer) => layer.name === 'spawnnode');
  if (spawnLayer === undefined) {
    return [];
  }
  if (spawnLayer.type !== 'objectgroup' || !Array.isArray(spawnLayer.objects)) {
    throw new Error('Layer "spawnnode" trong map phải là objectgroup hợp lệ.');
  }

  let nextNodeId = 1;
  const groups: SpawnNodeGroup[] = [];

  for (const rawObj of spawnLayer.objects) {
    const obj = asRecord(rawObj, 'Đối tượng spawnnode');
    const propGroupId = readTiledProperty(obj, 'spawnNodeGroupId');
    const objId = typeof obj.id === 'number' && Number.isInteger(obj.id) ? obj.id : groups.length + 1;
    const groupId = typeof propGroupId === 'number' && Number.isInteger(propGroupId) ? propGroupId : objId;

    const bounds = readObjectBoundsPx(obj);
    const edge = resolveSpawnEdge(bounds, environment.width, environment.height);
    const nodes: SpawnNode[] = [];

    if (edge === 'left' || edge === 'right') {
      const [startY, endY] = toTileSpan(bounds.minY, bounds.maxY, environment.height);
      const entryX = edge === 'left' ? 0 : environment.width - 1;
      const spawnX = edge === 'left' ? -1 : environment.width;
      const inwardDirection: Point = edge === 'left' ? { x: 1, y: 0 } : { x: -1, y: 0 };

      for (let y = startY; y <= endY; y++) {
        if (environment.wall[y * environment.width + entryX] !== ENV_WALL_NONE) {
          continue;
        }
        nodes.push({
          id: nextNodeId++,
          position: { x: spawnX, y },
          inwardDirection,
        });
      }
    } else {
      const [startX, endX] = toTileSpan(bounds.minX, bounds.maxX, environment.width);
      const entryY = edge === 'top' ? 0 : environment.height - 1;
      const spawnY = edge === 'top' ? -1 : environment.height;
      const inwardDirection: Point = edge === 'top' ? { x: 0, y: 1 } : { x: 0, y: -1 };

      for (let x = startX; x <= endX; x++) {
        if (environment.wall[entryY * environment.width + x] !== ENV_WALL_NONE) {
          continue;
        }
        nodes.push({
          id: nextNodeId++,
          position: { x, y: spawnY },
          inwardDirection,
        });
      }
    }

    if (nodes.length === 0) {
      throw new Error(`Spawnnode id=${groupId} nằm trên ô tường kín, không có lối mở ở mép bản đồ.`);
    }

    groups.push({
      id: groupId,
      nodes,
    });
  }

  return groups;
}

function checkSpawnExits(groups: SpawnNodeGroup[], map: EnvironmentMap, core: Point): void {
  const reached = new Uint8Array(map.width * map.height);
  const queue: Point[] = [core];
  reached[core.y * map.width + core.x] = 1;
  for (const { x, y } of queue) {
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const index = ny * map.width + nx;
      if (
        nx >= 0 && ny >= 0 && nx < map.width && ny < map.height &&
        reached[index] === 0 &&
        map.wall[index] === ENV_WALL_NONE &&
        map.terrain[index] !== TERRAIN_WATER
      ) {
        reached[index] = 1;
        queue.push({ x: nx, y: ny });
      }
    }
  }
  for (const group of groups) {
    const open = group.nodes.some(({ position, inwardDirection }) => {
      const x = position.x + inwardDirection.x;
      const y = position.y + inwardDirection.y;
      return reached[y * map.width + x] === 1;
    });
    if (!open) {
      throw new Error(`Spawnnode id=${group.id} không có đường đi tới nhà chính.`);
    }
  }
}

function hasLayer(map: Record<string, unknown>, name: string): boolean {
  return Array.isArray(map.layers) && map.layers.some((layer) => asRecord(layer, 'Layer').name === name);
}

function readSpawnBase(map: Record<string, unknown>): Point | undefined {
  if (!Array.isArray(map.layers)) {
    return undefined;
  }
  const layer = map.layers.map((raw) => asRecord(raw, 'Layer')).find((raw) => raw.name === 'spawnbase');
  if (layer === undefined) {
    return undefined;
  }
  if (!Array.isArray(layer.objects) || layer.objects.length !== 1) {
    throw new Error('Layer "spawnbase" phải có đúng một khung đánh dấu nhà chính.');
  }
  const bounds = readObjectBoundsPx(asRecord(layer.objects[0], 'Đối tượng spawnbase'));
  return { x: Math.round(bounds.minX / TILE_SIZE), y: Math.round(bounds.minY / TILE_SIZE) };
}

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

  const spawnBase = readSpawnBase(source);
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
    } else if (gid === CRYSTAL_ORE_GID && spawnBase !== undefined) {
      environment.terrain[index] = TERRAIN_CRYSTAL_ORE;
    } else if (gid === BASE_GID) {
      if (baseIndex !== -1) {
        throw new Error('Map chỉ được chứa một ô đánh dấu nhà chính.');
      }
      baseIndex = index;
    } else {
      throw new Error(`GID ${gid} không được hỗ trợ trong layer "On ground" tại ô ${index}.`);
    }
  }

  if (hasLayer(source, 'on wall')) {
    readTileLayer(source, 'on wall', tileCount).forEach((gid, index) => {
      const terrainId = gid === CRYSTAL_ORE_GID ? TERRAIN_CRYSTAL_ORE : TERRAIN_GIDS[gid];
      if (terrainId !== undefined) {
        environment.terrain[index] = terrainId;
      }
    });
  }

  if (spawnBase === undefined && baseIndex === -1) {
    throw new Error('Map thiếu layer "spawnbase" hoặc ô đánh dấu nhà chính (GID 17).');
  }
  const corePosition = spawnBase ?? {
    x: baseIndex % width,
    y: Math.floor(baseIndex / width) - (BASE_HEIGHT_IN_TILES - 1),
  };
  if (
    corePosition.x < 0 ||
    corePosition.y < 0 ||
    corePosition.x + BASE_HEIGHT_IN_TILES > width ||
    corePosition.y + BASE_HEIGHT_IN_TILES > height
  ) {
    throw new Error('Vị trí nhà chính nằm ngoài kích thước map.');
  }

  const spawnNodeGroups = parseSpawnNodeGroups(source, environment);
  checkSpawnExits(spawnNodeGroups, environment, corePosition);
  const rawMapId = readTiledProperty(source, 'mapId');

  return {
    environment,
    corePosition,
    spawnNodeGroups,
    mapId: typeof rawMapId === 'string' ? rawMapId : undefined,
  };
}
