import { describe, expect, it } from 'vitest';
import {
  BUILDING_TURRET,
  ENV_WALL_NONE,
  TERRAIN_WATER,
  TILE_SIZE,
  TURRET_MAX_AMMO,
  UNIT_BUG,
} from '../config';
import { createEntity } from '../entity/createEntity';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import { findPath } from '../pathfinding/findPath';
import type { Bullet } from '../types';
import { hasClearShot } from './hasClearShot';
import { updateBullets } from './updateBullets';
import { updateTurrets } from './updateTurrets';

const center = (x: number, y: number) => ({ x: (x + 0.5) * TILE_SIZE, y: (y + 0.5) * TILE_SIZE });

describe('nước và tường địa hình', () => {
  it('kẻ địch không đi qua nước, kể cả khi đang đứng trên nước', () => {
    const map = createEnvironmentMap(10, 5);
    for (let y = 0; y < 5; y++) {
      map.terrain[y * 10 + 4] = TERRAIN_WATER;
      map.terrain[y * 10 + 5] = TERRAIN_WATER;
    }
    expect(findPath({ x: 0, y: 2 }, { x: 9, y: 2 }, map, [], 1)).toBeNull();
    expect(findPath({ x: 4, y: 2 }, { x: 9, y: 2 }, map, [], 1)).toBeNull();
  });

  it('tường chắn đạn, nước thì không', () => {
    const map = createEnvironmentMap(20, 5);
    map.terrain[2 * 20 + 3] = TERRAIN_WATER;
    expect(hasClearShot(map, center(0, 2), center(6, 2))).toBe(true);
    map.wall[2 * 20 + 3] = ENV_WALL_NONE + 1;
    expect(hasClearShot(map, center(0, 2), center(6, 2))).toBe(false);
  });

  it('trụ súng bỏ qua con gần nhất bị tường chắn để bắn con bắn tới được; bị chắn hết thì giữ đạn', () => {
    const map = createEnvironmentMap(20, 20);
    map.wall[5 * 20 + 7] = ENV_WALL_NONE + 1;
    const turret = { ...createEntity(BUILDING_TURRET, 5, 5), id: 1, ammo: TURRET_MAX_AMMO };
    const behindWall = { ...createEntity(UNIT_BUG, 9, 5), id: 2 };
    const open = { ...createEntity(UNIT_BUG, 5, 11), id: 3 };
    const bullets: Bullet[] = [];
    updateTurrets([turret, behindWall, open], 0.1, bullets, { current: 1 }, map);
    expect(bullets.map((b) => b.targetId)).toEqual([3]);

    turret.cooldown = 0;
    updateTurrets([turret, behindWall], 0.1, bullets, { current: 2 }, map);
    expect(turret.ammo).toBe(TURRET_MAX_AMMO - 1);
  });

  it('đạn đang bay chạm tường thì mất, địch phía sau không bị thương', () => {
    const map = createEnvironmentMap(20, 5);
    map.wall[2 * 20 + 3] = ENV_WALL_NONE + 1;
    const bug = { ...createEntity(UNIT_BUG, 6, 2), id: 2 };
    const from = center(1, 2);
    const bullets: Bullet[] = [
      { id: 1, ...from, prevX: from.x, prevY: from.y, vx: 640, vy: 0, targetId: 2, damage: 10, remainingDistance: 500, color: 0 },
    ];
    for (let i = 0; i < 30; i++) {
      updateBullets(bullets, [bug], 0.05, [], map);
    }
    expect(bullets).toHaveLength(0);
    expect(bug.hp).toBe(bug.maxHp);
  });
});
