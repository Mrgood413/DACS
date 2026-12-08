import { Graphics } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import {
  BUILDING_ELECTRIC_TURRET,
  BUILDING_TURRET,
  ELECTRIC_CHAIN_TARGETS,
  ELECTRIC_TURRET_DAMAGE,
  TURRET_TURN_SECONDS,
  UNIT_BUG,
} from '../config';
import { createEntity } from '../entity/createEntity';
import { updateBullets, type BulletHit } from '../logistics/updateBullets';
import { updateTurrets } from '../logistics/updateTurrets';
import type { Bullet } from '../types';
import { CombatEffects } from './combatEffects';

const bugAt = (id: number, x: number, y: number) => ({ ...createEntity(UNIT_BUG, x, y), id, hp: 5 });

describe('giao chiến', () => {
  it('trụ điện: sét lan tối đa ELECTRIC_CHAIN_TARGETS kẻ địch gần nhau, không tạo đạn', () => {
    const turret = { ...createEntity(BUILDING_ELECTRIC_TURRET, 10, 10), id: 1, powerEfficiency: 1 };
    const bugs = [bugAt(2, 12, 10), bugAt(3, 13, 10), bugAt(4, 14, 10), bugAt(5, 15, 10)];
    const bullets: Bullet[] = [];
    const result = updateTurrets([turret, ...bugs], 0.1, bullets);
    expect(bullets).toHaveLength(0);
    expect(result.chains[0].enemyIds).toEqual([2, 3, 4].slice(0, ELECTRIC_CHAIN_TARGETS));
    expect(bugs[0].hp).toBe(5 - ELECTRIC_TURRET_DAMAGE);
    expect(bugs[3].hp).toBe(5);
  });

  it('trụ điện: kẻ địch chết vì sét bị xoá khỏi danh sách', () => {
    const turret = { ...createEntity(BUILDING_ELECTRIC_TURRET, 10, 10), id: 1, powerEfficiency: 1 };
    const entities = [turret, { ...bugAt(2, 12, 10), hp: ELECTRIC_TURRET_DAMAGE }];
    expect(updateTurrets(entities, 0.1).deadIds).toEqual([2]);
    expect(entities).toEqual([turret]);
  });

  it('trụ súng đạn: đổi mục tiêu lệch hướng thì xoay xong mới bắn', () => {
    const turret = { ...createEntity(BUILDING_TURRET, 10, 10), id: 1, ammo: 5, turretAimAngle: Math.PI };
    const entities = [turret, bugAt(2, 14, 10)];
    expect(updateTurrets(entities, 0.1).muzzles).toHaveLength(0);
    expect(updateTurrets(entities, TURRET_TURN_SECONDS).muzzles).toHaveLength(1);
  });

  it('đạn trúng địch thì báo điểm trúng; hiệu ứng tự tắt sau khi chạy hết', () => {
    const bug = bugAt(2, 12, 10);
    const turret = { ...createEntity(BUILDING_TURRET, 10, 10), id: 1, ammo: 1 };
    const entities = [turret, bug];
    const bullets: Bullet[] = [];
    const hits: BulletHit[] = [];
    const effects = new CombatEffects();
    const { muzzles } = updateTurrets(entities, 0.1, bullets);
    effects.addMuzzle(muzzles[0]);
    updateBullets(bullets, entities, 1, hits);
    expect(hits).toHaveLength(1);
    expect(hits[0].enemyId).toBe(2);
    effects.addImpact(hits[0]);
    effects.addChain({ points: [{ x: 0, y: 0 }, { x: 50, y: 0 }], enemyIds: [2] });
    expect(() => effects.draw(new Graphics())).not.toThrow();
    effects.update(1);
    expect(effects.size).toBe(0);
  });
});
