import { describe, expect, it } from 'vitest';
import { BUILDING_CORE, BUILDING_IRON_WALL, UNIT_DRONE } from '../config';
import { createEntity } from '../entity/createEntity';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import type { BuildPlan, Entity } from '../types';
import { applyBuildStep } from './applyBuildStep';

const map = createEnvironmentMap(20, 20);
const wallPlan = (x: number, y: number): BuildPlan => ({ type: BUILDING_IRON_WALL, x, y, rotation: 0, entityId: null });

/** Drone id 1 đứng sẵn đúng trên ô (x, y). */
function droneAt(x: number, y: number): Entity {
  return { ...createEntity(UNIT_DRONE, x, y), id: 1 };
}

describe('applyBuildStep', () => {
  it('hàng chờ rỗng → không làm gì', () => {
    const drone = droneAt(0, 0);
    expect(applyBuildStep(drone, [], [drone], map, 6, 1)).toBeNull();
    expect(drone.x).toBe(0);
  });

  it('công trình ngoài tầm 5 ô (cách 10 ô) → drone bay về phía nó, chưa tạo công trình', () => {
    const drone = droneAt(0, 0);
    const entities = [drone];
    expect(applyBuildStep(drone, [wallPlan(10, 0)], entities, map, 6, 0.5)).toBeNull();
    expect(drone.x).toBeCloseTo(3);
    expect(entities).toHaveLength(1);
  });

  it('công trình trong tầm (cách 4 ô) → xây luôn, drone không di chuyển', () => {
    const drone = droneAt(0, 0);
    const entities = [drone];
    const site = applyBuildStep(drone, [wallPlan(4, 0)], entities, map, 6, 0.5);
    expect(site).not.toBeNull();
    expect(drone.x).toBe(0);
    expect(drone.y).toBe(0);
  });

  it('công trình cách đúng 5 ô (sát mép tầm) → vẫn xây được', () => {
    const drone = droneAt(0, 0);
    expect(applyBuildStep(drone, [wallPlan(5, 0)], [drone], map, 6, 0.5)).not.toBeNull();
    expect(drone.x).toBe(0);
  });

  it('drone đã tới → tạo công trình 0 máu, đang xây, id mới; plan nhớ id đó', () => {
    const drone = droneAt(5, 5);
    const entities = [drone];
    const queue = [wallPlan(5, 5)];
    const site = applyBuildStep(drone, queue, entities, map, 6, 0.016);
    expect(site).not.toBeNull();
    expect(site?.id).toBe(2);
    expect(site?.hp).toBe(0);
    expect(site?.constructing).toBe(true);
    expect(entities).toContain(site);
    expect(queue[0]?.entityId).toBe(2);
  });

  it('đang xây 0.5 giây → tường được ×20: 10 × 20 × 0.5 = 100 máu', () => {
    const drone = droneAt(5, 5);
    const entities = [drone];
    const queue = [wallPlan(5, 5)];
    const site = applyBuildStep(drone, queue, entities, map, 6, 0.016);
    applyBuildStep(drone, queue, entities, map, 6, 0.5);
    expect(site?.hp).toBeCloseTo(100);
    expect(site?.constructing).toBe(true);
    expect(queue).toHaveLength(1);
  });

  it('tường xây đủ 4 giây → đầy máu, xong, bỏ khỏi hàng chờ', () => {
    const drone = droneAt(5, 5);
    const entities = [drone];
    const queue = [wallPlan(5, 5), wallPlan(6, 5)];
    const site = applyBuildStep(drone, queue, entities, map, 6, 0.016);
    applyBuildStep(drone, queue, entities, map, 6, 4);
    expect(site?.hp).toBe(800);
    expect(site?.constructing).toBe(false);
    expect(queue.map((p) => p.x)).toEqual([6]);
  });

  it('chỗ đã bị công trình khác chiếm trước khi bắt đầu → bỏ plan, không tạo gì', () => {
    const drone = droneAt(5, 5);
    const core = { ...createEntity(BUILDING_CORE, 4, 4), id: 7 };
    const entities = [drone, core];
    const queue = [wallPlan(5, 5)];
    expect(applyBuildStep(drone, queue, entities, map, 6, 0.016)).toBeNull();
    expect(queue).toHaveLength(0);
    expect(entities).toHaveLength(2);
  });

  it('deconstruct → drone bay vào tầm rồi rút máu dần xuống 0 và xoá công trình khỏi entities + ghi removedIds', () => {
    const drone = droneAt(0, 0);
    const wall = { ...createEntity(BUILDING_IRON_WALL, 8, 0), id: 2 };
    const entities = [drone, wall];
    const queue: BuildPlan[] = [{ type: BUILDING_IRON_WALL, x: 8, y: 0, rotation: 0, entityId: 2, action: 'deconstruct' }];
    const removedIds: number[] = [];

    // Cách 8 ô > tầm 5 → bay tới gần, chưa rút máu.
    applyBuildStep(drone, queue, entities, map, 6, 0.5, removedIds);
    expect(drone.x).toBeGreaterThan(0);
    expect(wall.hp).toBe(800);
    expect(removedIds).toEqual([]);

    // Đứng cạnh tường → rút máu theo tốc độ maxHp / 1s.
    drone.x = 6;
    applyBuildStep(drone, queue, entities, map, 6, 0.4, removedIds);
    expect(wall.hp).toBeCloseTo(480);
    expect(entities).toContain(wall);
    expect(queue).toHaveLength(1);

    // Rút phần máu còn lại → xoá công trình và pop hàng chờ.
    applyBuildStep(drone, queue, entities, map, 6, 0.6, removedIds);
    expect(wall.hp).toBe(0);
    expect(entities).not.toContain(wall);
    expect(removedIds).toEqual([2]);
    expect(queue).toHaveLength(0);
  });

  it('deconstruct Core → bị từ chối và bỏ khỏi hàng chờ', () => {
    const drone = droneAt(5, 5);
    const core = { ...createEntity(BUILDING_CORE, 4, 4), id: 2 };
    const entities = [drone, core];
    const queue: BuildPlan[] = [{ type: BUILDING_CORE, x: 4, y: 4, rotation: 0, entityId: 2, action: 'deconstruct' }];
    const removedIds: number[] = [];

    applyBuildStep(drone, queue, entities, map, 6, 0.5, removedIds);
    expect(entities).toContain(core);
    expect(removedIds).toEqual([]);
    expect(queue).toHaveLength(0);
  });

  it('repair → hồi 10 máu mỗi giây (tường cũng không được nhân) và xong khi đạt maxHp', () => {
    const drone = droneAt(5, 5);
    const wall = { ...createEntity(BUILDING_IRON_WALL, 6, 5), id: 2 };
    wall.hp = 792;
    const entities = [drone, wall];
    const queue: BuildPlan[] = [{ type: BUILDING_IRON_WALL, x: 6, y: 5, rotation: 0, entityId: 2, action: 'repair' }];

    applyBuildStep(drone, queue, entities, map, 6, 0.3);
    expect(wall.hp).toBeCloseTo(795);
    expect(queue).toHaveLength(1);

    applyBuildStep(drone, queue, entities, map, 6, 0.5);
    expect(wall.hp).toBe(800);
    expect(queue).toHaveLength(0);
  });
});
