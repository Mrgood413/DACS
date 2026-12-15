import { describe, expect, it } from 'vitest';
import { BUILDING_CORE, BUILDING_DRILL, BUILDING_IRON_WALL, UNIT_DRONE } from '../config';
import { createEntity } from '../entity/createEntity';
import type { BuildQueues, Entity } from '../types';
import {
  applyActionPlans,
  applyCancelPendingBuildPlansInRect,
  getActionPreviewGhosts,
  getActionTargets,
} from './getActionPreview';

function wallAt(id: number, x: number, y: number, hp = 100, constructing = false): Entity {
  const entity = { ...createEntity(BUILDING_IRON_WALL, x, y), id };
  entity.hp = hp;
  entity.constructing = constructing;
  return entity;
}

describe('getActionPreview', () => {
  it('getActionTargets (deconstruct) → chọn công trình trong vùng kéo, bỏ qua Core và drone', () => {
    const core = { ...createEntity(BUILDING_CORE, 2, 2), id: 1 };
    const drone = { ...createEntity(UNIT_DRONE, 6, 2), id: 2 };
    const w1 = wallAt(3, 6, 2);
    const w2 = wallAt(4, 7, 2);
    const w3 = wallAt(5, 10, 2);
    const entities = [core, drone, w1, w2, w3];

    const targets = getActionTargets(entities, [], 'deconstruct', { x: 2, y: 2 }, { x: 7, y: 2 });
    expect(targets.map((e) => e.id)).toEqual([3, 4]);
  });

  it('getActionTargets (deconstruct) → chọn được cả công trình 2x2 khi kéo chạm một góc', () => {
    const drill = { ...createEntity(BUILDING_DRILL, 5, 5), id: 10 };
    const targets = getActionTargets([drill], [], 'deconstruct', null, { x: 6, y: 6 });
    expect(targets.map((e) => e.id)).toEqual([10]);
  });

  it('getActionTargets (repair) → chỉ chọn công trình đã xây xong và mất máu (kể cả Core), bỏ qua công trình đầy máu hoặc đang xây', () => {
    const core = { ...createEntity(BUILDING_CORE, 2, 2), id: 1 };
    core.hp = 60;
    const damagedWall = wallAt(2, 6, 2, 50, false);
    const healthyWall = wallAt(3, 7, 2, 1800, false);
    const constructingWall = wallAt(4, 8, 2, 20, true);

    const targets = getActionTargets(
      [core, damagedWall, healthyWall, constructingWall],
      [],
      'repair',
      { x: 2, y: 2 },
      { x: 9, y: 3 },
    );
    expect(targets.map((e) => e.id)).toEqual([1, 2]);
  });

  it('getActionTargets → bỏ qua công trình đã có trong hàng chờ cùng hành động', () => {
    const w1 = wallAt(3, 6, 2, 50);
    const targets = getActionTargets(
      [w1],
      [{ type: BUILDING_IRON_WALL, x: 6, y: 2, rotation: 0, entityId: 3, action: 'deconstruct' }],
      'deconstruct',
      null,
      { x: 6, y: 2 },
    );
    expect(targets).toEqual([]);
  });

  it('applyActionPlans (deconstruct) → gỡ plan build đang xây dở trước khi thêm plan deconstruct', () => {
    const site = wallAt(8, 5, 5, 40, true);
    const queue = [{ type: BUILDING_IRON_WALL, x: 5, y: 5, rotation: 0, entityId: 8 }];
    const buildQueues: BuildQueues = new Map([[1, queue]]);

    const added = applyActionPlans(queue, [site], 'deconstruct', buildQueues);
    expect(added).toBe(1);
    expect(queue).toEqual([{ type: BUILDING_IRON_WALL, x: 5, y: 5, rotation: 0, entityId: 8, action: 'deconstruct' }]);
  });

  it('applyCancelPendingBuildPlansInRect → huỷ các bóng build chưa bắt đầu trong vùng kéo', () => {
    const buildQueues: BuildQueues = new Map([
      [
        1,
        [
          { type: BUILDING_IRON_WALL, x: 3, y: 3, rotation: 0, entityId: null },
          { type: BUILDING_IRON_WALL, x: 4, y: 3, rotation: 0, entityId: null },
          { type: BUILDING_IRON_WALL, x: 10, y: 3, rotation: 0, entityId: null },
          { type: BUILDING_IRON_WALL, x: 3, y: 3, rotation: 0, entityId: 99, action: 'repair' },
        ],
      ],
    ]);

    const cancelled = applyCancelPendingBuildPlansInRect(buildQueues, { x: 3, y: 3 }, { x: 5, y: 4 });
    expect(cancelled).toBe(2);
    expect(buildQueues.get(1)?.map((p) => [p.x, p.action ?? 'build'])).toEqual([
      [10, 'build'],
      [3, 'repair'],
    ]);
  });

  it('getActionPreviewGhosts → trả bóng valid=true cho mục tiêu trúng hoặc con trỏ valid=false khi ô trống', () => {
    const w1 = wallAt(3, 6, 2);
    const hitGhosts = getActionPreviewGhosts([w1], [], 'deconstruct', null, { x: 6, y: 2 });
    expect(hitGhosts).toHaveLength(1);
    expect(hitGhosts[0]?.valid).toBe(true);
    expect(hitGhosts[0]?.action).toBe('deconstruct');

    const missGhosts = getActionPreviewGhosts([w1], [], 'repair', null, { x: 0, y: 0 });
    expect(missGhosts).toHaveLength(1);
    expect(missGhosts[0]?.valid).toBe(false);
    expect(missGhosts[0]?.action).toBe('repair');
  });
});
