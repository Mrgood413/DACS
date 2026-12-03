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
    expect(() => parseTiledMap(createTiledMap(Array(12).fill(0)))).toThrow('Map thiếu ô đánh dấu nhà chính');

    const onGround = Array(12).fill(0);
    onGround[1] = 17;
    onGround[10] = 17;
    expect(() => parseTiledMap(createTiledMap(onGround))).toThrow('chỉ được chứa một ô đánh dấu nhà chính');
  });
});
