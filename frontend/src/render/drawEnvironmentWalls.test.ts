import { describe, expect, it } from 'vitest';
import { Sprite, Texture } from 'pixi.js';
import { ENV_WALL_BUSH, ENV_WALL_GRASS, ENV_WALL_NONE, ENV_WALL_STONE, TILE_SIZE } from '../config';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import { drawEnvironmentWalls } from './drawEnvironmentWalls';

describe('drawEnvironmentWalls', () => {
  it('map không có tường nào → container trống', () => {
    const map = createEnvironmentMap(3, 3);
    const container = drawEnvironmentWalls(map, () => Texture.WHITE);
    expect(container.children).toHaveLength(0);
    expect(container.getLocalBounds().width).toBe(0);
  });

  it('tường được hiển thị bằng asset và chiếm đúng ô', () => {
    const map = createEnvironmentMap(3, 3);
    map.wall[1 * 3 + 1] = ENV_WALL_STONE;
    const container = drawEnvironmentWalls(map, () => Texture.WHITE);
    const wall = container.children[0] as Sprite;

    expect(wall).toBeInstanceOf(Sprite);
    expect(wall.x).toBe(TILE_SIZE);
    expect(wall.y).toBe(TILE_SIZE);
    expect(wall.width).toBe(TILE_SIZE);
    expect(wall.height).toBe(TILE_SIZE);
  });

  it('không tự vẽ hình thay thế khi tường thiếu texture', () => {
    const map = createEnvironmentMap(2, 1);
    map.wall[0] = ENV_WALL_STONE;
    map.wall[1] = ENV_WALL_GRASS;
    map.wall[2] = ENV_WALL_BUSH;

    const container = drawEnvironmentWalls(map);
    expect(container.children).toHaveLength(0);
  });

  it('đủ 3 loại tường vẽ bằng asset, không vượt kích thước map', () => {
    const map = createEnvironmentMap(2, 1);
    map.wall[0] = ENV_WALL_STONE;
    map.wall[1] = ENV_WALL_GRASS;
    map.wall[2] = ENV_WALL_BUSH;
    const container = drawEnvironmentWalls(map, () => Texture.WHITE);

    expect(container.children).toHaveLength(2);
    expect(container.children.every((child) => child instanceof Sprite)).toBe(true);
    expect(container.getLocalBounds().width).toBe(2 * TILE_SIZE);
  });

  it('đọc tường nhưng không thay đổi dữ liệu địa hình', () => {
    const map = createEnvironmentMap(2, 2);
    const terrainBefore = Uint8Array.from(map.terrain);
    map.wall[0] = ENV_WALL_BUSH;
    drawEnvironmentWalls(map, () => Texture.WHITE);
    expect(Uint8Array.from(map.terrain)).toEqual(terrainBefore);
    expect(map.wall[0]).toBe(ENV_WALL_BUSH);
    expect(map.wall[1]).toBe(ENV_WALL_NONE);
  });
});
