import { describe, expect, it } from 'vitest';
import { ENEMY_UNITS } from '../config';
import { updateEnemyAI } from '../enemy/enemyAI';
import { createStartingEntities } from '../entity/createStartingEntities';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import type { Entity } from '../types';
import { createSpawnStrip, drainSpawnQueue, findFreeSpot } from './autospawn';
import type { QueuedEnemy, SpawnNodeGroup } from './types';

const BIG = ENEMY_UNITS.spider.radius;
const SMALL = ENEMY_UNITS.small_spider.radius;

function leftFrame(...tiles: number[]): SpawnNodeGroup {
  return {
    id: 1,
    nodes: tiles.map((y) => ({ id: y, position: { x: -1, y }, inwardDirection: { x: 1, y: 0 } })),
  };
}

describe('autospawn', () => {
  it('dải hẹp chỉ chứa 1 con, hết chỗ trả về null', () => {
    const strip = createSpawnStrip(leftFrame(5));
    expect(findFreeSpot(strip, BIG, [])).toBe(5.5);
    expect(findFreeSpot(strip, SMALL, [{ center: 5.5, radius: BIG }])).toBeNull();
  });

  it('con nhỏ lấp khe còn con to không chen vào', () => {
    const strip = createSpawnStrip(leftFrame(0, 1, 2));
    const bodies = [{ center: 0.625, radius: BIG }];
    expect(findFreeSpot(strip, BIG, bodies)).toBe(1.875);
    bodies.push({ center: 2.375, radius: BIG });
    expect(findFreeSpot(strip, BIG, bodies)).toBeNull();
    expect(findFreeSpot(strip, SMALL, bodies)).toBe(1.5);
  });

  it('ô tường giữa khung tách dải thành hai đoạn', () => {
    expect(createSpawnStrip(leftFrame(3, 4, 6)).segments).toEqual([
      { start: 3, end: 5 },
      { start: 6, end: 7 },
    ]);
  });

  it.each([
    ['trái', -1, 0, { x: 1, y: 0 }],
    ['phải', 30, 0, { x: -1, y: 0 }],
    ['trên', 0, -1, { x: 0, y: 1 }],
    ['dưới', 0, 30, { x: 0, y: -1 }],
  ])('mép %s: con kế chỉ ra khi con trước đã rời dải, không chồng lên con nào', (_, edgeX, edgeY, inwardDirection) => {
    const map = createEnvironmentMap(30, 30);
    const entities: Entity[] = createStartingEntities({ x: 14, y: 14 });
    const started = entities.length;
    const strip = createSpawnStrip({
      id: 1,
      nodes: [5, 6].map((tile) => ({
        id: tile,
        position: { x: edgeX === 0 ? tile : edgeX, y: edgeY === 0 ? tile : edgeY },
        inwardDirection,
      })),
    });
    const queue: QueuedEnemy[] = Array.from({ length: 5 }, () => ({ unit: 'spider', level: 1 }));

    for (let step = 0; step < 200 && queue.length > 0; step++) {
      const before = entities.length;
      drainSpawnQueue(queue, strip, 1, entities, {});
      expect(entities.length - before).toBeLessThanOrEqual(1);
      if (entities.length > before) {
        const spawned = entities[entities.length - 1];
        for (const other of entities.slice(started, -1)) {
          expect(Math.hypot(other.x - spawned.x, other.y - spawned.y)).toBeGreaterThanOrEqual(2 * BIG - 1e-6);
        }
      }
      for (const enemy of entities.slice(started)) {
        updateEnemyAI(enemy, entities, map, 0.1);
      }
    }
    expect(queue).toHaveLength(0);
    expect(entities.length - started).toBe(5);
  });

  it('quái lấy máu và sát thương theo level lúc xếp hàng', () => {
    const entities: Entity[] = createStartingEntities({ x: 20, y: 5 });
    const growth = { begin: 2, space: 2, add: 10, cap: null };
    drainSpawnQueue([{ unit: 'spider', level: 10 }], createSpawnStrip(leftFrame(5)), 1, entities, {
      spider: { hp: growth, damage: growth },
    });
    const enemy = entities[entities.length - 1];
    expect([enemy.hp, enemy.maxHp, enemy.enemyDamageScale]).toEqual([45, 45, 1.5]);
  });
});
