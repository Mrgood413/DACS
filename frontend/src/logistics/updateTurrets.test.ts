import { describe, expect, it } from 'vitest';
import {
  BUILDING_TURRET,
  ENEMY_MAX_HP,
  TURRET_DAMAGE,
  TURRET_FIRE_INTERVAL,
  TURRET_MAX_AMMO,
  TURRET_RANGE,
  UNIT_BUG,
} from '../config';
import { createEntity } from '../entity/createEntity';
import type { Bullet } from '../types';
import { updateBullets } from './updateBullets';
import { updateTurrets } from './updateTurrets';

describe('updateTurrets', () => {
  it('có bug trong tầm và còn đạn → bắn 1 viên, hạ nhiệt 4 giây, xoay nòng về bug', () => {
    const turret = createEntity(BUILDING_TURRET, 10, 10);
    turret.id = 1;
    turret.ammo = TURRET_MAX_AMMO;
    const bug = createEntity(UNIT_BUG, 10 + TURRET_RANGE - 1, 10);
    bug.id = 2;
    const bullets: Bullet[] = [];
    updateTurrets([turret, bug], 0.1, bullets);

    expect(turret.ammo).toBe(TURRET_MAX_AMMO - 1);
    expect(turret.cooldown).toBeCloseTo(TURRET_FIRE_INTERVAL);
    expect(turret.turretAimAngle).toBeCloseTo(0);
    expect(bullets).toHaveLength(1);
    expect(bullets[0].damage).toBe(TURRET_DAMAGE);
    expect(bullets[0].targetId).toBe(2);
  });

  it('không có bug thì không bắn', () => {
    const turret = createEntity(BUILDING_TURRET, 10, 10);
    turret.ammo = TURRET_MAX_AMMO;
    const bullets: Bullet[] = [];
    updateTurrets([turret], 1, bullets);
    expect(turret.ammo).toBe(TURRET_MAX_AMMO);
    expect(bullets).toHaveLength(0);
  });

  it('bug đúng rìa tầm 10 block thì bắn được; ngoài 10 block thì không bắn', () => {
    const turret = createEntity(BUILDING_TURRET, 10, 10);
    turret.id = 1;
    turret.ammo = TURRET_MAX_AMMO;

    const outOfRangeBug = createEntity(UNIT_BUG, 10 + TURRET_RANGE + 1, 10);
    outOfRangeBug.id = 2;
    const bullets: Bullet[] = [];
    updateTurrets([turret, outOfRangeBug], 1, bullets);
    expect(turret.ammo).toBe(TURRET_MAX_AMMO);
    expect(bullets).toHaveLength(0);

    const exactEdgeBug = createEntity(UNIT_BUG, 10 + TURRET_RANGE, 10);
    exactEdgeBug.id = 3;
    updateTurrets([turret, exactEdgeBug], 1, bullets);
    expect(turret.ammo).toBe(TURRET_MAX_AMMO - 1);
    expect(bullets).toHaveLength(1);
  });

  it('chọn bug gần nhất trong tầm để ngắm và bắn', () => {
    const turret = createEntity(BUILDING_TURRET, 10, 10);
    turret.id = 1;
    turret.ammo = TURRET_MAX_AMMO;
    const farBug = createEntity(UNIT_BUG, 18, 10);
    farBug.id = 2;
    const nearBug = createEntity(UNIT_BUG, 10, 13);
    nearBug.id = 3;
    const bullets: Bullet[] = [];
    updateTurrets([turret, farBug, nearBug], 0.1, bullets);

    expect(bullets).toHaveLength(1);
    expect(bullets[0].targetId).toBe(3);
    expect(turret.turretAimAngle).toBeCloseTo(Math.PI / 2);
  });

  it('đạn bay trúng bug trừ đúng 1 HP và bắn nhiều phát tới khi hạ bug', () => {
    const turret = createEntity(BUILDING_TURRET, 10, 10);
    turret.id = 1;
    turret.ammo = TURRET_MAX_AMMO;
    const bug = createEntity(UNIT_BUG, 15, 10);
    bug.id = 2;
    bug.hp = ENEMY_MAX_HP;

    const entities = [turret, bug];
    const bullets: Bullet[] = [];
    updateTurrets(entities, 0.05, bullets);
    expect(bullets).toHaveLength(1);

    // Cho đạn bay đủ xa trong vài bước nhỏ để va chạm bug.
    for (let i = 0; i < 20 && bullets.length > 0; i++) {
      updateBullets(bullets, entities, 0.05);
    }
    expect(bullets).toHaveLength(0);
    expect(bug.hp).toBe(ENEMY_MAX_HP - TURRET_DAMAGE);
  });

  it('đang hạ nhiệt hoặc hết đạn thì không bắn; hạ nhiệt xong thì bắn tiếp', () => {
    const turret = createEntity(BUILDING_TURRET, 10, 10);
    turret.ammo = TURRET_MAX_AMMO;
    turret.cooldown = TURRET_FIRE_INTERVAL;
    const bug = createEntity(UNIT_BUG, 11, 10);
    updateTurrets([turret, bug], 1);
    expect(turret.ammo).toBe(TURRET_MAX_AMMO);
    updateTurrets([turret, bug], TURRET_FIRE_INTERVAL);
    expect(turret.ammo).toBe(TURRET_MAX_AMMO - 1);

    turret.cooldown = 0;
    turret.ammo = 0;
    updateTurrets([turret, bug], 1);
    expect(turret.ammo).toBe(0);
  });
});
