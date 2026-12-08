import { describe, expect, it } from 'vitest';
import { applyBuildQueues } from '../building/applyBuildQueues';
import { applyCancelPlanAt } from '../building/applyCancelPlanAt';
import { getBlockedTiles } from '../building/getBlockedTiles';
import { getPlanGhosts } from '../building/getPlanGhosts';
import { cancelMining, getOreItem, toggleMinePlan } from '../building/mining';
import {
  BUILDING_CORE,
  BUILDING_DRILL,
  BUILDING_IRON_WALL,
  BUILDING_TURRET,
  DRONE_ACCELERATION,
  DRONE_CARGO_CAPACITY,
  ITEM_IRON,
  TERRAIN_IRON_ORE,
  UNIT_DRONE,
} from '../config';
import { createConstructionSite } from '../entity/createConstructionSite';
import { createEntity } from '../entity/createEntity';
import { getLockedTile, nudgeCursor } from '../input/buildCursor';
import { clearToolHotkeys, createToolHotkeys } from '../input/createToolHotkeys';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import type { BuildPlan, BuildQueues, CoreResources } from '../types';
import { applyUnitMovement, glideUnits } from './applyUnitMovement';

const map = createEnvironmentMap(30, 30);
map.terrain[5 * 30 + 5] = TERRAIN_IRON_ORE;
const drone = () => ({ ...createEntity(UNIT_DRONE, 5, 7), id: 1 });

describe('drone xây theo máu mỗi giây', () => {
  it('công trình thường được 10 máu mỗi giây: trụ súng 100 máu mất 10 giây', () => {
    const unit = drone();
    const site = createConstructionSite(2, BUILDING_TURRET, 5, 8);
    const queues: BuildQueues = new Map([[1, [{ type: BUILDING_TURRET, x: 5, y: 8, rotation: 0, entityId: 2 }]]]);
    applyBuildQueues(queues, [unit, site], new Map(), map, 6, 1);
    expect(site.hp).toBeCloseTo(10);
    applyBuildQueues(queues, [unit, site], new Map(), map, 6, 9);
    expect(site.constructing).toBe(false);
  });
});

describe('drone đào quặng', () => {
  const setup = () => {
    const queue: BuildPlan[] = [];
    toggleMinePlan(queue, { x: 5, y: 5 });
    return { queue, queues: new Map([[1, queue]]) as BuildQueues, resources: new Map() as CoreResources };
  };

  it('5 quặng/giây vào kho drone, tối đa 40; xa nhà chính thì chưa nộp', () => {
    const unit = drone();
    const core = { ...createEntity(BUILDING_CORE, 5, 20), id: 9 };
    const { queues, resources } = setup();

    applyBuildQueues(queues, [unit, core], new Map(), map, 6, 2, [], resources);
    expect(unit.cargoCount).toBe(10);
    expect(unit.miningTile).toEqual({ x: 5, y: 5 });
    applyBuildQueues(queues, [unit, core], new Map(), map, 6, 20, [], resources);
    expect(unit.cargoCount).toBe(DRONE_CARGO_CAPACITY);
    expect(resources.size).toBe(0);
  });

  it('đầy kho thì tự bay về, cách nhà chính 4 ô thì nộp rồi quay lại đào', () => {
    const unit = drone();
    const core = { ...createEntity(BUILDING_CORE, 5, 20), id: 9 };
    const { queues, resources } = setup();
    let deposited = false;
    let minedAgain = false;
    for (let i = 0; i < 1500 && !minedAgain; i++) {
      applyBuildQueues(queues, [unit, core], new Map(), map, 6, 1 / 60, [], resources);
      glideUnits([unit], map, 1 / 60);
      deposited ||= (resources.get(ITEM_IRON) ?? 0) === DRONE_CARGO_CAPACITY;
      minedAgain = deposited && unit.miningTile !== undefined;
    }
    expect(deposited).toBe(true);
    expect(minedAgain).toBe(true);
  });

  it('có việc khác thì ngừng đào nhưng vẫn giữ quặng đang mang', () => {
    const unit = drone();
    const { queue, queues, resources } = setup();
    applyBuildQueues(queues, [unit], new Map(), map, 6, 2, [], resources);
    queue.push({ type: BUILDING_IRON_WALL, x: 6, y: 7, rotation: 0, entityId: null });
    applyBuildQueues(queues, [unit], new Map(), map, 6, 0.1, [], resources);
    expect(queue.map((plan) => plan.action ?? 'build')).toEqual(['build']);
    expect(unit.cargoCount).toBe(10);
  });

  it('click lại ô đang đào hoặc ra lệnh di chuyển thì dừng', () => {
    const queue: BuildPlan[] = [];
    toggleMinePlan(queue, { x: 5, y: 5 });
    toggleMinePlan(queue, { x: 5, y: 5 });
    expect(queue).toHaveLength(0);

    toggleMinePlan(queue, { x: 5, y: 5 });
    const queues: BuildQueues = new Map([[1, queue]]);
    const unit = { ...drone(), cargoItem: ITEM_IRON, cargoCount: 12 };
    cancelMining(queues, [unit], [1]);
    expect(queues.size).toBe(0);
    expect(unit.cargoCount).toBe(0); // di chuyển chỗ khác thì mất quặng đang mang
  });

  it('lệnh đào không có bóng, không chặn đặt máy đào, không bị click huỷ; quặng có công trình thì không đào được', () => {
    const queue: BuildPlan[] = [];
    toggleMinePlan(queue, { x: 5, y: 5 });
    const queues: BuildQueues = new Map([[1, queue]]);
    expect(getPlanGhosts(queues)).toEqual([]);
    expect(getBlockedTiles(map, [], queue, BUILDING_DRILL, 5, 5)).toEqual([]);
    expect(applyCancelPlanAt(queues, [], { x: 5, y: 5 }).cancelled).toBe(false);

    expect(getOreItem(map, [], { x: 5, y: 5 })).toBe(ITEM_IRON);
    expect(getOreItem(map, [createEntity(BUILDING_DRILL, 5, 5)], { x: 5, y: 5 })).toBeNull();
    expect(getOreItem(map, [], { x: 0, y: 0 })).toBeNull();
  });
});

describe('drone bay có quán tính', () => {
  it('tăng tốc dần, hãm lại và dừng đúng đích, không vượt quá', () => {
    const unit = createEntity(UNIT_DRONE, 0, 0);
    const dt = 1 / 60;
    applyUnitMovement(unit, { x: 8, y: 0 }, 6, dt);
    expect(unit.vx).toBeCloseTo(DRONE_ACCELERATION * dt);

    let arrived = false;
    let furthest = 0;
    for (let i = 0; i < 300 && !arrived; i++) {
      arrived = applyUnitMovement(unit, { x: 8, y: 0 }, 6, dt);
      furthest = Math.max(furthest, unit.x);
    }
    expect(arrived).toBe(true);
    expect(furthest).toBe(8);
    expect(unit.vx).toBe(0);
  });

  it('thôi điều khiển thì trượt chậm dần rồi đứng', () => {
    const unit = { ...createEntity(UNIT_DRONE, 5, 5), vx: 6, vy: 0 };
    glideUnits([unit], map, 0.1);
    expect(unit.x).toBeGreaterThan(5);
    expect(unit.vx).toBeCloseTo(6 - DRONE_ACCELERATION * 0.1);
    glideUnits([unit], map, 1);
    expect(unit.vx).toBeCloseTo(0);
  });
});

describe('WASD dịch ô muốn xây', () => {
  it('giữ phím thì cộng dồn (kể cả sự kiện lặp), xoá sau mỗi khung hình', () => {
    const target = new EventTarget();
    const hotkeys = createToolHotkeys(target);
    const press = (code: string, repeat = false) =>
      target.dispatchEvent(Object.assign(new Event('keydown'), { code, key: '', repeat }));
    press('KeyD');
    press('KeyD', true);
    press('KeyW');
    expect([hotkeys.nudgeX, hotkeys.nudgeY]).toEqual([2, -1]);
    clearToolHotkeys(hotkeys);
    expect([hotkeys.nudgeX, hotkeys.nudgeY]).toEqual([0, 0]);
  });

  it('ô giữ nguyên khi chuột đứng yên, chuột đi xa thì bám lại theo chuột', () => {
    let lock = nudgeCursor(null, 100, 100, { x: 3, y: 3 }, 1, 0, map);
    lock = nudgeCursor(lock, 102, 100, { x: 3, y: 3 }, 0, 1, map);
    expect(getLockedTile(lock, 101, 101)).toEqual({ x: 4, y: 4 });
    expect(getLockedTile(lock, 200, 100)).toBeNull();
    expect(nudgeCursor(null, 0, 0, { x: 0, y: 0 }, -1, 0, map).tile).toEqual({ x: 0, y: 0 });
  });
});
