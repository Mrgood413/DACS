import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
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
} from '../config';
import { findPath } from '../pathfinding/findPath';
import { parseTiledMap } from './parseTiledMap';

function createTiledMap(onGround: number[]): Record<string, unknown> {
  return {
    width: 3,
    height: 4,
    tilewidth: 32,
    tileheight: 32,
    layers: [
      { name: 'ground', type: 'tilelayer', data: Array(12).fill(10) },
      { name: 'On ground', type: 'tilelayer', data: onGround },
    ],
  };
}

describe('parseTiledMap', () => {
  it('converts Tiled terrain and wall GIDs and locates the base marker', () => {
    const onGround = Array(12).fill(0);
    onGround[1] = 11;
    onGround[2] = 12;
    onGround[3] = 13;
    onGround[4] = 14;
    onGround[5] = 15;
    onGround[9] = 17;

    const { environment, corePosition } = parseTiledMap(createTiledMap(onGround));

    expect(environment.width).toBe(3);
    expect(environment.height).toBe(4);
    expect(Array.from(environment.terrain)).toEqual([
      TERRAIN_GRASS,
      TERRAIN_SAND,
      TERRAIN_WATER,
      TERRAIN_COPPER_ORE,
      TERRAIN_IRON_ORE,
      TERRAIN_GRASS,
      TERRAIN_GRASS,
      TERRAIN_GRASS,
      TERRAIN_GRASS,
      TERRAIN_GRASS,
      TERRAIN_GRASS,
      TERRAIN_GRASS,
    ]);
    expect(environment.wall[5]).toBe(ENV_WALL_STONE);
    expect(environment.wall[0]).toBe(ENV_WALL_NONE);
    expect(corePosition).toEqual({ x: 0, y: 1 });
  });

  it('rejects unknown tile IDs instead of silently drawing a fallback', () => {
    const onGround = Array(12).fill(0);
    onGround[10] = 17;
    onGround[0] = 99;

    expect(() => parseTiledMap(createTiledMap(onGround))).toThrow('GID 99 không được hỗ trợ');
  });

  it('rejects missing and duplicate base markers', () => {
    expect(() => parseTiledMap(createTiledMap(Array(12).fill(0)))).toThrow('Map thiếu layer "spawnbase"');

    const onGround = Array(12).fill(0);
    onGround[1] = 17;
    onGround[10] = 17;
    expect(() => parseTiledMap(createTiledMap(onGround))).toThrow('chỉ được chứa một ô đánh dấu nhà chính');
  });

  it('parses spawnnode edge frame from Tiled objectgroup and filters wall tiles', () => {
    const tiledMap = createTiledMap([0, 0, 0, 0, 0, 0, 0, 0, 0, 17, 0, 0]);
    (tiledMap.layers as unknown[]).push({
      name: 'spawnnode',
      type: 'objectgroup',
      objects: [
        {
          id: 4,
          x: -32,
          y: 32,
          width: 48,
          height: 64,
        },
      ],
    });

    const parsed = parseTiledMap(tiledMap);
    expect(parsed.spawnNodeGroups).toHaveLength(1);
    expect(parsed.spawnNodeGroups[0].id).toBe(4);
    expect(parsed.spawnNodeGroups[0].nodes.map((n) => n.position)).toEqual([
      { x: -1, y: 1 },
      { x: -1, y: 2 },
    ]);
    expect(parsed.spawnNodeGroups[0].nodes[0].inwardDirection).toEqual({ x: 1, y: 0 });
  });

  it('parses map-1/map.json spawnnode along left edge (y=10..23)', () => {
    const mapPath = resolve(process.cwd(), '../backend/maps/map-1/map.json');
    const rawMap = JSON.parse(readFileSync(mapPath, 'utf8'));
    const parsed = parseTiledMap(rawMap);

    expect(parsed.mapId).toBe('map-1');
    expect(parsed.corePosition).toEqual({ x: 20, y: 76 });
    expect(parsed.spawnNodeGroups).toHaveLength(1);
    expect(parsed.spawnNodeGroups[0].id).toBe(4);
    const ys = parsed.spawnNodeGroups[0].nodes.map((n) => n.position.y);
    expect(ys).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]);
    expect(parsed.spawnNodeGroups[0].nodes.every((n) => n.position.x === -1)).toBe(true);
    expect(parsed.spawnNodeGroups[0].nodes.every((n) => n.inwardDirection.x === 1 && n.inwardDirection.y === 0)).toBe(true);
  });

  it('map-2: có nhà chính, hai khung spawn hai bên, có than và tinh thể', () => {
    const rawMap = JSON.parse(readFileSync(resolve(process.cwd(), '../backend/maps/map-2/map.json'), 'utf8'));
    const parsed = parseTiledMap(rawMap);

    expect(parsed.mapId).toBe('map-2');
    expect(parsed.corePosition).toEqual({ x: 54, y: 74 });
    expect(parsed.spawnNodeGroups.map((group) => group.nodes[0].position.x)).toEqual([-1, 100]);
    expect(new Set(parsed.environment.terrain)).toEqual(new Set([TERRAIN_GRASS, TERRAIN_COPPER_ORE, TERRAIN_IRON_ORE, TERRAIN_COAL_ORE, TERRAIN_CRYSTAL_ORE]));
  });

  it('map-3: 200x200, nhà chính trên đảo, hai hướng chỉ gặp nhau trên đảo, tinh thể chỉ nằm trong tường', () => {
    const rawMap = JSON.parse(readFileSync(resolve(process.cwd(), '../backend/maps/map-3/map.json'), 'utf8'));
    const { mapId, corePosition, spawnNodeGroups, environment } = parseTiledMap(rawMap);

    expect(mapId).toBe('map-3');
    expect([environment.width, environment.height]).toEqual([200, 200]);
    expect(corePosition).toEqual({ x: 98, y: 98 });
    expect(spawnNodeGroups.map((group) => group.nodes[0].position.x)).toEqual([-1, 200]);
    const [west, east] = spawnNodeGroups.map(({ nodes: [{ position, inwardDirection }] }) =>
      findPath({ x: position.x + inwardDirection.x, y: position.y }, corePosition, environment),
    );
    const westTiles = new Set(west?.map(({ x, y }) => `${x},${y}`));
    const shared = east?.filter(({ x, y }) => westTiles.has(`${x},${y}`)) ?? [];
    expect(west?.length).toBeGreaterThan(150);
    expect(east?.length).toBeGreaterThan(150);
    expect(shared.every(({ x, y }) => Math.hypot(x - corePosition.x, y - corePosition.y) < 40)).toBe(true);
    const openCrystal = environment.terrain.filter(
      (terrain, index) => terrain === TERRAIN_CRYSTAL_ORE && environment.wall[index] === ENV_WALL_NONE,
    );
    expect(openCrystal).toHaveLength(0);
    expect(new Set(environment.terrain)).toContain(TERRAIN_CRYSTAL_ORE);
  });

  it('báo lỗi khi khung spawn bị nước hoặc tường chặn hết đường tới nhà chính', () => {
    const tiledMap = createTiledMap([]);
    Object.assign(tiledMap, { width: 3, height: 6 });
    const layers = tiledMap.layers as Array<Record<string, unknown>>;
    layers[0].data = Array(18).fill(10);
    layers[1].data = [0, 0, 0, 12, 12, 12, ...Array(12).fill(0)];
    layers.push(
      { name: 'spawnbase', type: 'objectgroup', objects: [{ id: 1, x: 0, y: 96, width: 96, height: 96 }] },
      { name: 'spawnnode', type: 'objectgroup', objects: [{ id: 2, x: 0, y: -16, width: 96, height: 32 }] },
    );
    expect(() => parseTiledMap(tiledMap)).toThrow('không có đường đi tới nhà chính');
  });
});
