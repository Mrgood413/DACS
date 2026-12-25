import { describe, expect, it } from 'vitest';
import { ENV_WALL_NONE, TERRAIN_GRASS, TERRAIN_WATER } from '../config';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import type { EnvironmentMap } from '../types';
import { findPath } from './findPath';

function makeEmptyMap(width = 20, height = 20): EnvironmentMap {
  const map = createEnvironmentMap(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      map.terrain[y * width + x] = TERRAIN_GRASS;
      map.wall[y * width + x] = ENV_WALL_NONE;
    }
  }
  return map;
}

function makeWallMap(width = 20, height = 20): EnvironmentMap {
  const map = makeEmptyMap(width, height);
  for (let y = 0; y < height; y++) {
    if (y !== 10) {
      map.wall[y * width + 5] = 1;
    }
  }
  return map;
}

describe('findPath', () => {
  it('đường thẳng không có cản trở → trả về đường đi ngắn nhất', () => {
    const map = makeEmptyMap();
    const path = findPath({ x: 0, y: 0 }, { x: 5, y: 5 }, map);
    expect(path).not.toBeNull();
    const firstStep = path![0];
    expect(
      (firstStep.x === 1 && firstStep.y === 0) || (firstStep.x === 0 && firstStep.y === 1),
    ).toBe(true);
    expect(path![path!.length - 1]).toEqual({ x: 5, y: 5 });
  });

  it('cùng vị trí → trả về mảng rỗng', () => {
    const map = makeEmptyMap();
    const path = findPath({ x: 5, y: 5 }, { x: 5, y: 5 }, map);
    expect(path).toEqual([]);
  });

  it('đích ngoài ranh giới → trả về null', () => {
    const map = makeEmptyMap();
    const path = findPath({ x: 5, y: 5 }, { x: 100, y: 100 }, map);
    expect(path).toBeNull();
  });

  it('bắt đầu ngoài ranh giới → trả về null', () => {
    const map = makeEmptyMap();
    const path = findPath({ x: -1, y: 5 }, { x: 5, y: 5 }, map);
    expect(path).toBeNull();
  });

  it('có tường chặn đường thẳng → tìm đường đi vòng qua khe hở', () => {
    const map = makeWallMap();
    const path = findPath({ x: 0, y: 0 }, { x: 19, y: 0 }, map);
    expect(path).not.toBeNull();
    for (const p of path!) {
      const wall = map.wall[p.y * map.width + p.x];
      expect(wall).toBe(0);
    }
  });

  it('điểm đích bị bao vây hoàn toàn bằng tường → trả về null', () => {
    const map = makeEmptyMap();
    map.wall[9 * 20 + 10] = 1;
    map.wall[11 * 20 + 10] = 1;
    map.wall[10 * 20 + 9] = 1;
    map.wall[10 * 20 + 11] = 1;
    const path = findPath({ x: 0, y: 0 }, { x: 10, y: 10 }, map);
    expect(path).toBeNull();
  });

  it('không đi qua nước', () => {
    const map = makeEmptyMap();
    map.terrain[5 * 20 + 5] = TERRAIN_WATER;
    const path = findPath({ x: 4, y: 5 }, { x: 6, y: 5 }, map);
    expect(path).not.toBeNull();
    for (const p of path!) {
      expect(map.terrain[p.y * 20 + p.x]).not.toBe(TERRAIN_WATER);
    }
  });

  it('xuất phát từ vùng nước ở mép bản đồ vẫn đi qua nước lên bờ tới đích được', () => {
    const map = makeEmptyMap();
    for (let x = 0; x <= 4; x++) {
      map.terrain[5 * 20 + x] = TERRAIN_WATER;
    }
    const path = findPath({ x: 0, y: 5 }, { x: 10, y: 5 }, map);
    expect(path).not.toBeNull();
    expect(path![path!.length - 1]).toEqual({ x: 10, y: 5 });
  });

  it('toạ độ bắt đầu là số thực (vừa bước vào map) vẫn tìm được đường', () => {
    const map = makeEmptyMap();
    const path = findPath({ x: 2.02, y: 0.016 }, { x: 5, y: 5 }, map);
    expect(path).not.toBeNull();
    expect(path![path!.length - 1]).toEqual({ x: 5, y: 5 });
  });
});
