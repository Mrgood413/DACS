import { describe, expect, it } from 'vitest';
import { BUILDING_CORE, ITEM_COPPER, UNIT_DRONE } from '../config';
import { createEntity } from '../entity/createEntity';
import { applySnapshot, createClientMirror, smoothMovers } from './clientMirror';
import type { Snapshot } from './snapshot';
import { toWireEntity } from './snapshot';

function snapshot(partial: Partial<Snapshot>): Snapshot {
  return {
    t: 'snap',
    full: false,
    tick: 1,
    outcome: 'playing',
    elapsed: 0,
    defeated: 0,
    resources: [],
    entities: [],
    removed: [],
    items: [],
    bullets: [],
    events: { muzzles: [], chains: [], hits: [], charges: [], beams: [], destroyed: [], sunk: [] },
    ...partial,
  };
}

describe('clientMirror', () => {
  it('snapshot đầy đủ dựng lại thực thể và tài nguyên', () => {
    const mirror = createClientMirror();
    const core = { ...createEntity(BUILDING_CORE, 5, 5), id: 1 };
    const changes = applySnapshot(
      mirror,
      snapshot({ full: true, entities: [toWireEntity(core)], resources: [[ITEM_COPPER, 12]], elapsed: 3.5, defeated: 2 }),
    );
    expect(changes.cleared).toBe(true);
    expect(changes.added.map((entity) => entity.id)).toEqual([1]);
    expect(mirror.entities).toHaveLength(1);
    expect(mirror.coreResources.get(ITEM_COPPER)).toBe(12);
    expect(mirror.elapsed).toBe(3.5);
    expect(mirror.defeated).toBe(2);
  });

  it('delta cập nhật tại chỗ giữ nguyên object, xóa theo danh sách removed', () => {
    const mirror = createClientMirror();
    const core = { ...createEntity(BUILDING_CORE, 5, 5), id: 1 };
    const drone = { ...createEntity(UNIT_DRONE, 8, 8), id: 2 };
    applySnapshot(mirror, snapshot({ full: true, entities: [toWireEntity(core), toWireEntity(drone)] }));
    const coreRef = mirror.entities[0];
    const hurt = { ...core, hp: 10 };
    const changes = applySnapshot(mirror, snapshot({ entities: [toWireEntity(hurt)], removed: [2] }));
    expect(mirror.entities).toHaveLength(1);
    expect(mirror.entities[0]).toBe(coreRef);
    expect(coreRef.hp).toBe(10);
    expect(changes.removedIds).toEqual([2]);
  });

  it('đơn vị di chuyển được làm mượt dần về vị trí server thay vì nhảy', () => {
    const mirror = createClientMirror();
    const drone = { ...createEntity(UNIT_DRONE, 8, 8), id: 2 };
    applySnapshot(mirror, snapshot({ full: true, entities: [toWireEntity(drone)] }));
    applySnapshot(mirror, snapshot({ entities: [toWireEntity({ ...drone, x: 9, y: 8 })] }));
    expect(mirror.entities[0].x).toBe(8);
    smoothMovers(mirror, 1 / 60);
    expect(mirror.entities[0].x).toBeGreaterThan(8);
    expect(mirror.entities[0].x).toBeLessThan(9);
    for (let i = 0; i < 60; i++) {
      smoothMovers(mirror, 1 / 60);
    }
    expect(mirror.entities[0].x).toBeCloseTo(9, 2);
  });

  it('món chui vào súng đi tiếp từ cuối ô băng, không hiện lại ở đầu ô', () => {
    const mirror = createClientMirror();
    const sunk = { x: 3, y: 3, direction: 2, type: ITEM_COPPER, speed: 2 };
    applySnapshot(mirror, snapshot({ events: { ...snapshot({}).events, sunk: [sunk] } }));
    expect(mirror.sinkingItems[0].item.progress).toBe(1);
    smoothMovers(mirror, 0.3);
    expect(mirror.sinkingItems).toHaveLength(0);
  });

  it('đạn được ngoại suy theo vận tốc giữa hai snapshot', () => {
    const mirror = createClientMirror();
    applySnapshot(mirror, snapshot({ bullets: [[7, 100, 50, 60, 0, 0xffe45e, 200]] }));
    smoothMovers(mirror, 0.5);
    expect(mirror.bullets[0].x).toBeCloseTo(130, 5);
  });
});
