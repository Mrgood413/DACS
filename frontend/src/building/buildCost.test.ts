import { describe, expect, it } from 'vitest';
import { BUILDING_CONVEYOR, BUILDING_TURRET, ITEM_COPPER, ITEM_IRON, UNIT_DRONE } from '../config';
import { createEntity } from '../entity/createEntity';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import type { BuildGhost, BuildPlan, BuildQueues, CoreResources } from '../types';
import { applyBuildStep } from './applyBuildStep';
import { applyCancelPlanAt } from './applyCancelPlanAt';
import { getBuildCost, getUnaffordableTypes, limitByResources } from './buildCost';

const map = createEnvironmentMap(20, 20);
const ghost = (x: number): BuildGhost => ({ type: BUILDING_CONVEYOR, x, y: 0, rotation: 1, valid: true, blockedTiles: [] });
const plan = (): BuildPlan => ({ type: BUILDING_TURRET, x: 5, y: 6, rotation: 0, entityId: null });
const rich = (): CoreResources => new Map([[ITEM_COPPER, 25], [ITEM_IRON, 20]]);

describe('tài nguyên để xây', () => {
  it('giá nhân theo số công trình khi kéo cả hàng', () => {
    expect(getBuildCost(BUILDING_TURRET, 2)).toEqual([
      { item: ITEM_COPPER, amount: 40 },
      { item: ITEM_IRON, amount: 40 },
    ]);
  });

  it('chỉ đặt được trong phạm vi kho, đã trừ phần dành cho công trình đang chờ', () => {
    const resources: CoreResources = new Map([[ITEM_COPPER, 20], [ITEM_IRON, 22]]);
    const ghosts = [ghost(0), ghost(1), ghost(2)];
    expect(limitByResources(ghosts, resources, []).map((g) => g.valid)).toEqual([true, true, true]);
    expect(limitByResources(ghosts, resources, [plan()]).map((g) => g.valid)).toEqual([true, true, false]);
    expect(limitByResources(ghosts, new Map(), []).every((g) => !g.valid)).toBe(true);
  });

  it('menu làm mờ đúng loại không đủ tài nguyên', () => {
    const types = [BUILDING_CONVEYOR, BUILDING_TURRET];
    expect(getUnaffordableTypes(types, new Map(), [])).toEqual(types);
    expect(getUnaffordableTypes(types, new Map([[ITEM_IRON, 5]]), [])).toEqual([BUILDING_TURRET]);
    expect(getUnaffordableTypes(types, rich(), [])).toEqual([]);
    expect(getUnaffordableTypes(types, rich(), [plan()])).toEqual(types);
  });

  it('khởi công mới trừ tài nguyên; huỷ công trình đang xây dở thì hoàn lại', () => {
    const drone = { ...createEntity(UNIT_DRONE, 5, 5), id: 1 };
    const entities = [drone];
    const queue = [plan()];
    const resources = rich();
    const site = applyBuildStep(drone, queue, entities, map, 6, 0.016, [], resources);
    expect(site).not.toBeNull();
    expect([resources.get(ITEM_COPPER), resources.get(ITEM_IRON)]).toEqual([5, 0]);

    const queues: BuildQueues = new Map([[1, queue]]);
    applyCancelPlanAt(queues, entities, { x: 5, y: 6 }, resources);
    expect([resources.get(ITEM_COPPER), resources.get(ITEM_IRON)]).toEqual([25, 20]);
  });

  it('không đủ tài nguyên thì drone chờ, không khởi công', () => {
    const drone = { ...createEntity(UNIT_DRONE, 5, 5), id: 1 };
    const queue = [plan()];
    expect(applyBuildStep(drone, queue, [drone], map, 6, 1, [], new Map())).toBeNull();
    expect(queue).toHaveLength(1);
  });
});
