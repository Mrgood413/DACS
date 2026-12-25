import { describe, expect, it } from 'vitest';
import { BUILDING_CONVEYOR, BUILDING_CORE, BUILDING_JUNCTION, BUILDING_SORTER, ITEM_COAL, ITEM_IRON } from '../config';
import { createEntity } from '../entity/createEntity';
import { getConveyorShape } from '../entity/getConveyorShape';
import { getJunctionFlow } from '../entity/getJunctionFlow';
import type { ConveyorItems, Entity } from '../types';
import { getTargetAt } from './getConveyorTarget';
import { tryDeliverItem } from './tryDeliverItem';
import { updateConveyors } from './updateConveyors';

const RIGHT = 1;
const at = (type: number, x: number, y: number, rotation: number, id: number) => ({ ...createEntity(type, x, y, rotation), id });

/** Vào từ trái (1), bộ lọc (2), ra trước (3), trên (4), dưới (5). */
function createLine(filterItem?: number): { sorter: Entity; entities: Entity[] } {
  const sorter = { ...at(BUILDING_SORTER, 5, 5, RIGHT, 2), filterItem };
  const entities = [
    at(BUILDING_CONVEYOR, 4, 5, RIGHT, 1),
    sorter,
    at(BUILDING_CONVEYOR, 6, 5, RIGHT, 3),
    at(BUILDING_CONVEYOR, 5, 4, 0, 4),
    at(BUILDING_CONVEYOR, 5, 6, 2, 5),
  ];
  return { sorter, entities };
}

/** Đưa lần lượt từng item vào băng chuyền đầu, trả về số item [than, sắt] nằm ở mỗi lối ra. */
function run(entities: Entity[], items: number[], seconds = 12): Record<number, [number, number]> {
  const belts: ConveyorItems = new Map();
  const waiting = [...items];
  const out: Record<number, [number, number]> = { 3: [0, 0], 4: [0, 0], 5: [0, 0] };
  for (let i = 0; i < seconds * 60; i++) {
    const list = belts.get(1) ?? [];
    if (waiting.length > 0 && (list.length === 0 || list[0].progress >= 0.5)) {
      belts.set(1, [{ type: waiting.shift() as number, progress: 0 }, ...list]);
    }
    updateConveyors(entities, belts, new Map(), 1 / 60);
    for (const id of [3, 4, 5]) {
      const done = (belts.get(id) ?? []).filter((item) => item.progress >= 0.9999);
      for (const item of done) {
        out[id][item.type === ITEM_COAL ? 0 : 1]++;
      }
      belts.set(id, (belts.get(id) ?? []).filter((item) => !done.includes(item)));
    }
  }
  return out;
}

describe('bộ lọc', () => {
  const mixed = [ITEM_COAL, ITEM_IRON, ITEM_COAL, ITEM_IRON, ITEM_COAL, ITEM_IRON, ITEM_COAL, ITEM_IRON];

  it('item đang lọc đi thẳng, item khác luân phiên hai bên', () => {
    expect(run(createLine(ITEM_COAL).entities, mixed)).toEqual({ 3: [4, 0], 4: [0, 2], 5: [0, 2] });
  });

  it('chưa chọn item thì đi thẳng hết', () => {
    expect(run(createLine().entities, mixed)).toEqual({ 3: [4, 4], 4: [0, 0], 5: [0, 0] });
  });

  it('thiếu một bên thì dồn sang bên kia; không bên nào nhận thì chờ, không đi sai đường', () => {
    const { entities } = createLine(ITEM_COAL);
    expect(run(entities.filter((entity) => entity.id !== 4), mixed)).toEqual({ 3: [4, 0], 4: [0, 0], 5: [0, 4] });
    expect(run(entities.filter((entity) => entity.id < 4), mixed)).toEqual({ 3: [1, 0], 4: [0, 0], 5: [0, 0] });
  });

  it('chỉ nhận từ phía sau, chứa tối đa 4 item', () => {
    const { sorter, entities } = createLine(ITEM_COAL);
    const target = getTargetAt(entities, sorter.x, sorter.y);
    const give = (x: number, y: number, rotation: number, belts: ConveyorItems) =>
      tryDeliverItem(target, ITEM_COAL, at(BUILDING_CONVEYOR, x, y, rotation, 9), belts, new Map());
    expect(give(5, 4, 2, new Map())).toBe(false);
    expect(give(5, 6, 0, new Map())).toBe(false);
    expect(give(6, 5, 3, new Map())).toBe(false);
    expect(give(4, 5, RIGHT, new Map())).toBe(true);
    const full = [0.25, 0.5, 0.75, 1].map((progress) => ({ type: ITEM_COAL, progress }));
    expect(give(4, 5, RIGHT, new Map([[sorter.id, full]]))).toBe(false);
  });

  it('nhận item bên hông của băng chuyền quay ngược hướng bộ lọc', () => {
    const { entities } = createLine(ITEM_COAL);
    entities[3] = at(BUILDING_CONVEYOR, 5, 4, 3, 4);
    expect(run(entities, mixed)[4]).toEqual([0, 2]);
  });

  it('đưa thẳng vào nhà chính', () => {
    const core = at(BUILDING_CORE, 6, 4, 0, 3);
    const resources = new Map<number, number>();
    const belts: ConveyorItems = new Map([[2, [{ type: ITEM_COAL, progress: 0.9 }]]]);
    updateConveyors([createLine(ITEM_COAL).sorter, core], belts, resources, 0.2);
    expect(resources.get(ITEM_COAL)).toBe(1);
  });

  it('băng chuyền cạnh bộ lọc uốn cong đúng, băng chuyền phía sau thì không', () => {
    const { sorter } = createLine();
    const find = (x: number, y: number) => (x === sorter.x && y === sorter.y ? sorter : undefined);
    expect(getConveyorShape({ x: 5, y: 4, rotation: 0 }, find)).toBe('straight');
    expect(getConveyorShape({ x: 5, y: 4, rotation: 1 }, find)).toBe('curve_right');
    expect(getConveyorShape({ x: 4, y: 5, rotation: 0 }, find)).toBe('straight');
    expect(getJunctionFlow(at(BUILDING_JUNCTION, 5, 6, 0, 8), find)).toBe(2);
    expect(getJunctionFlow(at(BUILDING_JUNCTION, 4, 5, 0, 8), find)).toBeNull();
  });
});
