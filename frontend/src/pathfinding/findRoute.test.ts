import { describe, expect, it } from 'vitest';
import { BUILDING_IRON_WALL, ENV_WALL_STONE } from '../config';
import { createEntity } from '../entity/createEntity';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import type { Entity } from '../types';
import { findPath } from './findPath';
import { DETOUR_TILES, findRoute } from './findRoute';

const core = { x: 10, y: 15 };
const start = { x: 10, y: 2 };

/** Hàng tường ngang ở y = 8, từ cột `left` tới cột `right`. */
function wallRow(left: number, right: number): Entity[] {
  return Array.from({ length: right - left + 1 }, (_, i) => ({
    ...createEntity(BUILDING_IRON_WALL, left + i, 8),
    id: 100 + i,
  }));
}

function countWalls(path: Array<{ x: number; y: number }> | null, walls: Entity[]): number {
  return (path ?? []).filter(({ x, y }) => walls.some((wall) => wall.x === x && wall.y === y)).length;
}

describe('findRoute', () => {
  const map = createEnvironmentMap(21, 21);

  it('không vướng công trình → giữ nguyên đường ngắn nhất', () => {
    expect(findRoute(start, core, wallRow(0, 3), map)).toEqual(findPath(start, core, map));
  });

  it('một bức tường giữa đường → đi vòng, dài thêm đúng 2 ô', () => {
    const walls = wallRow(10, 10);
    const path = findRoute(start, core, walls, map);
    expect(countWalls(path, walls)).toBe(0);
    expect(path).toHaveLength(13 + 2);
    expect(path?.at(-1)).toEqual(core);
  });

  it('bịt kín cả lối → đi thẳng qua đúng một ô tường để phá', () => {
    const walls = wallRow(0, 20);
    const path = findRoute(start, core, walls, map);
    expect(countWalls(path, walls)).toBe(1);
    expect(path).toHaveLength(13);
  });

  it('lối vòng xa quá thì phá tường cho nhanh', () => {
    const wide = createEnvironmentMap(200, 21);
    const nearGap = wallRow(0, 25);
    const farGap = wallRow(0, 10 + DETOUR_TILES);
    expect(countWalls(findRoute(start, core, nearGap, wide), nearGap)).toBe(0);
    expect(countWalls(findRoute(start, core, farGap, wide), farGap)).toBe(1);
  });

  it('phá thủng một ô thì cả đàn đi qua lỗ đó', () => {
    const walls = wallRow(0, 20);
    findRoute(start, core, walls, map);
    walls.splice(14, 1);
    const path = findRoute(start, core, walls, map);
    expect(countWalls(path, walls)).toBe(0);
    expect(path).toContainEqual({ x: 14, y: 8 });
  });

  it('địa hình chặn hết → null', () => {
    const closed = createEnvironmentMap(21, 21);
    closed.wall.fill(ENV_WALL_STONE, 10 * 21, 11 * 21);
    expect(findRoute(start, core, wallRow(10, 10), closed)).toBeNull();
  });
});
