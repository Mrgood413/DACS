import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ENV_WALL_NONE,
  ENV_WALL_STONE,
  TERRAIN_COPPER_ORE,
  TERRAIN_GRASS,
  TERRAIN_IRON_ORE,
  TERRAIN_SAND,
  TERRAIN_WATER,
} from '../config';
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

  it('parses green-map/map.json spawnnode along left edge (y=28..40)', () => {
    const mapPath = resolve(process.cwd(), '../backend/maps/big-lake-map/map.json');
    const rawMap = JSON.parse(readFileSync(mapPath, 'utf8'));
    const parsed = parseTiledMap(rawMap);

    expect(parsed.mapId).toBe('green-map');
    expect(parsed.waveFile).toBe('wave.json');
    expect(parsed.corePosition).toEqual({ x: 28, y: 82 });
    expect(parsed.spawnNodeGroups).toHaveLength(1);
    expect(parsed.spawnNodeGroups[0].id).toBe(4);
    const ys = parsed.spawnNodeGroups[0].nodes.map((n) => n.position.y);
    expect(ys).toEqual([28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40]);
    expect(parsed.spawnNodeGroups[0].nodes.every((n) => n.position.x === -1)).toBe(true);
    expect(parsed.spawnNodeGroups[0].nodes.every((n) => n.inwardDirection.x === 1 && n.inwardDirection.y === 0)).toBe(true);
  });
});
