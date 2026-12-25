import { describe, expect, it } from 'vitest';
import {
  BUILDING_LASER_TURRET,
  BUILDING_TURRET,
  BUILDING_TURRET_2,
  ENV_WALL_STONE,
  getStorage,
  LASER_CHARGE_SECONDS,
  STAT_BY_BUILDING,
  UNIT_BUG,
  UNIT_SNAIL,
} from '../config';
import { createEntity } from '../entity/createEntity';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import type { Bullet, Entity } from '../types';
import { updateBullets } from './updateBullets';
import { updateTurrets } from './updateTurrets';

const GUN = STAT_BY_BUILDING[BUILDING_TURRET].tag!.ShootBullet!;
const GUN_2 = STAT_BY_BUILDING[BUILDING_TURRET_2].tag!.ShootBullet!;
const LASER = STAT_BY_BUILDING[BUILDING_LASER_TURRET].tag!.ShootLaser!;
const FULL = getStorage(BUILDING_TURRET);

/** Trụ đã quay sẵn về hướng `angle` để bắn được ngay. */
function turretAt(type: number, x: number, y: number, angle: number, more: Partial<Entity> = {}): Entity {
  return { ...createEntity(type, x, y), id: 1, turretAimAngle: angle, ammo: getStorage(type), ...more };
}

const enemyAt = (id: number, x: number, y: number, type = UNIT_BUG): Entity => ({ ...createEntity(type, 0, 0), id, x, y, hp: 300, maxHp: 300 });

describe('updateTurrets: trụ súng', () => {
  it('có bug trong tầm và còn đạn → bắn 1 viên tốn 2 đồng, hạ nhiệt, giữ nòng về bug', () => {
    const turret = turretAt(BUILDING_TURRET, 10, 10, 0);
    const bullets: Bullet[] = [];
    updateTurrets([turret, enemyAt(2, 10 + GUN.range - 1, 10)], 0.1, bullets);

    expect(turret.ammo).toBe(FULL - 2);
    expect(turret.cooldown).toBeCloseTo(GUN.delayshot);
    expect(turret.turretAimAngle).toBeCloseTo(0);
    expect(bullets).toHaveLength(1);
    expect(bullets[0]).toMatchObject({ damage: GUN.damage, targetId: 2, style: 0 });
  });

  it('không có bug thì không bắn', () => {
    const turret = turretAt(BUILDING_TURRET, 10, 10, 0);
    const bullets: Bullet[] = [];
    updateTurrets([turret], 1, bullets);
    expect(turret.ammo).toBe(FULL);
    expect(bullets).toHaveLength(0);
  });

  it('bug đúng rìa tầm thì bắn được; ngoài tầm thì không bắn', () => {
    const turret = turretAt(BUILDING_TURRET, 10, 10, 0);
    const bullets: Bullet[] = [];
    updateTurrets([turret, enemyAt(2, 10 + GUN.range + 1, 10)], 1, bullets);
    expect(bullets).toHaveLength(0);

    updateTurrets([turret, enemyAt(3, 10 + GUN.range, 10)], 1, bullets);
    expect(turret.ammo).toBe(FULL - 2);
    expect(bullets).toHaveLength(1);
  });

  it('chọn bug gần nhất trong tầm để ngắm và bắn', () => {
    const turret = turretAt(BUILDING_TURRET, 10, 10, Math.PI / 2);
    const bullets: Bullet[] = [];
    updateTurrets([turret, enemyAt(2, 17, 10), enemyAt(3, 10, 13)], 0.1, bullets);
    expect(bullets.map((bullet) => bullet.targetId)).toEqual([3]);
    expect(turret.turretAimAngle).toBeCloseTo(Math.PI / 2);
  });

  it('quay 180 độ mỗi giây, thẳng hướng rồi mới bắn', () => {
    const turret = turretAt(BUILDING_TURRET, 10, 10, Math.PI);
    const bug = enemyAt(2, 14, 10);
    const bullets: Bullet[] = [];
    updateTurrets([turret, bug], 0.5, bullets);
    expect(Math.abs(turret.turretAimAngle!)).toBeCloseTo(Math.PI / 2);
    expect(bullets).toHaveLength(0);
    updateTurrets([turret, bug], 0.5, bullets);
    expect(turret.turretAimAngle).toBeCloseTo(0);
    expect(bullets).toHaveLength(1);
  });

  it('đạn bay trúng bug trừ đúng sát thương', () => {
    const turret = turretAt(BUILDING_TURRET, 10, 10, 0);
    const bug = enemyAt(2, 15, 10);
    const entities = [turret, bug];
    const bullets: Bullet[] = [];
    updateTurrets(entities, 0.05, bullets);
    for (let i = 0; i < 20 && bullets.length > 0; i++) {
      updateBullets(bullets, entities, 0.05);
    }
    expect(bullets).toHaveLength(0);
    expect(bug.hp).toBe(bug.maxHp - GUN.damage);
  });

  it('đang hạ nhiệt hoặc không đủ 2 đồng thì không bắn; hạ nhiệt xong thì bắn tiếp', () => {
    const turret = turretAt(BUILDING_TURRET, 10, 10, 0, { cooldown: GUN.delayshot });
    const bug = enemyAt(2, 11, 10);
    updateTurrets([turret, bug], 1);
    expect(turret.ammo).toBe(FULL);
    updateTurrets([turret, bug], GUN.delayshot);
    expect(turret.ammo).toBe(FULL - 2);

    turret.cooldown = 0;
    turret.ammo = 1;
    updateTurrets([turret, bug], 1);
    expect(turret.ammo).toBe(1);
  });
});

describe('updateTurrets: trụ súng 2', () => {
  it('hai nòng bắn luân phiên, mỗi phát 5 đồng', () => {
    const turret = turretAt(BUILDING_TURRET_2, 10, 10, 0);
    const snail = enemyAt(2, 16.5, 10.5, UNIT_SNAIL);
    const bullets: Bullet[] = [];
    const first = updateTurrets([turret, snail], 0.01, bullets).muzzles[0];
    const second = updateTurrets([turret, snail], GUN_2.delayshot, bullets).muzzles[0];
    expect(turret.ammo).toBe(getStorage(BUILDING_TURRET_2) - 10);
    expect(second.y - first.y).toBeCloseTo(12, 0);
    expect(first.scale).toBe(2);
    expect(bullets[0]).toMatchObject({ damage: GUN_2.damage, style: 1 });
  });
});

describe('updateTurrets: trụ laser', () => {
  const setup = (more: Partial<Entity> = {}) => turretAt(BUILDING_LASER_TURRET, 10, 10, 0, { powerEfficiency: 1, ...more });

  it('nạp xong mới bắn, tia xuyên qua mọi kẻ thù trên đường thẳng', () => {
    const turret = setup();
    const inLine = [enemyAt(2, 13.5, 10.5, UNIT_SNAIL), enemyAt(3, 18.5, 10.5, UNIT_SNAIL)];
    const aside = enemyAt(4, 15, 14, UNIT_SNAIL);
    const entities = [turret, ...inLine, aside];

    expect(updateTurrets(entities, 0.01).charges).toEqual([1]);
    expect(updateTurrets(entities, LASER_CHARGE_SECONDS / 2).beams).toHaveLength(0);
    const { beams } = updateTurrets(entities, LASER_CHARGE_SECONDS / 2);
    expect(beams[0].enemyIds).toEqual([2, 3]);
    expect(inLine.map((enemy) => enemy.hp)).toEqual([300 - LASER.damage, 300 - LASER.damage]);
    expect(aside.hp).toBe(300);
    expect(updateTurrets(entities, 1).charges).toEqual([]);
  });

  it('tường đá chặn tia', () => {
    const map = createEnvironmentMap(30, 30);
    for (const y of [10, 11]) {
      map.wall[y * 30 + 16] = ENV_WALL_STONE;
    }
    const near = enemyAt(2, 13.5, 10.5, UNIT_SNAIL);
    const far = enemyAt(3, 18.5, 10.5, UNIT_SNAIL);
    const entities = [setup(), near, far];
    updateTurrets(entities, 0.01, [], { current: 1 }, map);
    updateTurrets(entities, LASER_CHARGE_SECONDS, [], { current: 1 }, map);
    expect(near.hp).toBeLessThan(300);
    expect(far.hp).toBe(300);
  });

  it('không có điện thì không nạp; thiếu điện thì hạ nhiệt chậm theo tỉ lệ', () => {
    const enemy = enemyAt(2, 13.5, 10.5, UNIT_SNAIL);
    expect(updateTurrets([setup({ powerEfficiency: 0 }), enemy], 1).charges).toEqual([]);
    const half = setup({ powerEfficiency: 0.5, cooldown: 4 });
    updateTurrets([half, enemy], 2);
    expect(half.cooldown).toBeCloseTo(3);
  });
});
