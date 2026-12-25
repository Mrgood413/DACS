import { describe, expect, it } from 'vitest';
import { BUILDING_CONVEYOR, BUILDING_CORE, BUILDING_DUCT, ITEM_COPPER } from '../config';
import { createEntity } from '../entity/createEntity';
import type { ConveyorItems, CoreResources } from '../types';
import { updateConveyors } from './updateConveyors';

/** Giữ ô đầu luôn có hàng rồi đếm số item tới nhà chính trong 10 giây, sau 5 giây chạy đà. */
function countPerSecond(type: number): number {
  const line = [0, 1, 2, 3].map((x) => ({ ...createEntity(type, x, 1, 1), id: x + 1 }));
  const core = { ...createEntity(BUILDING_CORE, 4, 0), id: 9 };
  const items: ConveyorItems = new Map();
  const resources: CoreResources = new Map();
  const seconds = 1 / 150;
  let before = 0;
  for (let step = 0; step < 15 * 150; step++) {
    const first = items.get(1) ?? [];
    if (first.every((item) => item.progress >= 0.25)) {
      items.set(1, [{ type: ITEM_COPPER, progress: 0 }, ...first]);
    }
    updateConveyors([...line, core], items, resources, seconds);
    if (step === 5 * 150) {
      before = resources.get(ITEM_COPPER) ?? 0;
    }
  }
  return ((resources.get(ITEM_COPPER) ?? 0) - before) / 10;
}

describe('tốc độ vận chuyển theo delayout', () => {
  it('băng chuyền 5 item/s, ống dẫn nhanh gấp 5', () => {
    const belt = countPerSecond(BUILDING_CONVEYOR);
    const duct = countPerSecond(BUILDING_DUCT);
    expect(belt).toBeGreaterThan(4.5);
    expect(belt).toBeLessThanOrEqual(5.1);
    expect(duct).toBeGreaterThan(20);
    expect(duct).toBeLessThanOrEqual(25.5);
  });
});
