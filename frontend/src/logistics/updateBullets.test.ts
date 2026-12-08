import { describe, expect, it } from 'vitest';
import {
  BUILDING_CORE,
  TILE_SIZE,
  TURRET_BULLET_COLOR,
  TURRET_BULLET_SPEED,
  TURRET_DAMAGE,
  UNIT_BUG,
} from '../config';
import { createEntity } from '../entity/createEntity';
import { getEntityCenter } from '../entity/getEntityCenter';
import type { Bullet } from '../types';
import { updateBullets } from './updateBullets';

describe('updateBullets', () => {
  it('đạn bay trúng bug sẽ trừ đúng sát thương của đạn và biến mất', () => {
    const bug = createEntity(UNIT_BUG, 15, 10);
    bug.id = 2;
    bug.hp = 30;
    const entities = [bug];
    const center = getEntityCenter(bug);
    const speedPx = TURRET_BULLET_SPEED * TILE_SIZE;

    const bullets: Bullet[] = [
      {
        id: 1,
        x: center.x - TILE_SIZE,
        y: center.y,
        prevX: center.x - TILE_SIZE,
        prevY: center.y,
        vx: speedPx,
        vy: 0,
        targetId: bug.id,
        damage: TURRET_DAMAGE,
        remainingDistance: 10 * TILE_SIZE,
        color: TURRET_BULLET_COLOR,
      },
    ];

    const removed = updateBullets(bullets, entities, 0.1);
    expect(removed).toEqual([]);
    expect(bullets).toHaveLength(0);
    expect(bug.hp).toBe(30 - TURRET_DAMAGE);
    expect(entities).toHaveLength(1);
  });

  it('bug còn 1 HP trúng đạn → hp về 0 và bị xoá khỏi danh sách thực thể', () => {
    const core = createEntity(BUILDING_CORE, 20, 20);
    core.id = 1;
    const bug = createEntity(UNIT_BUG, 12, 10);
    bug.id = 2;
    bug.hp = 1;
    const entities = [core, bug];
    const center = getEntityCenter(bug);

    const bullets: Bullet[] = [
      {
        id: 1,
        x: center.x - 10,
        y: center.y,
        prevX: center.x - 10,
        prevY: center.y,
        vx: TURRET_BULLET_SPEED * TILE_SIZE,
        vy: 0,
        targetId: bug.id,
        damage: 1,
        remainingDistance: 5 * TILE_SIZE,
        color: TURRET_BULLET_COLOR,
      },
    ];

    const removed = updateBullets(bullets, entities, 0.05);
    expect(removed).toEqual([2]);
    expect(bullets).toHaveLength(0);
    expect(entities).toEqual([core]);
  });

  it('đạn bay hết tầm mà không trúng mục tiêu sẽ tự huỷ', () => {
    const bug = createEntity(UNIT_BUG, 50, 50);
    bug.id = 2;
    const bullets: Bullet[] = [
      {
        id: 1,
        x: 0,
        y: 0,
        prevX: 0,
        prevY: 0,
        vx: TURRET_BULLET_SPEED * TILE_SIZE,
        vy: 0,
        targetId: 999, // không tồn tại
        damage: 1,
        remainingDistance: 10,
        color: TURRET_BULLET_COLOR,
      },
    ];

    const removed = updateBullets(bullets, [bug], 0.1);
    expect(removed).toEqual([]);
    expect(bullets).toHaveLength(0);
  });
});
