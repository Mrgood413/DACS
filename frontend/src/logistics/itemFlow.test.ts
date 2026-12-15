import { describe, expect, it } from 'vitest';
import {
  BUILDING_CONVEYOR,
  BUILDING_JUNCTION,
  BUILDING_ROUTER,
  CONVEYOR_SPEED_TILES_PER_SECOND,
  ITEM_COPPER,
  TILE_SIZE,
} from '../config';
import { createEntity } from '../entity/createEntity';
import type { ConveyorItems, Entity, Point } from '../types';
import { getItemPosition } from './getItemPosition';
import { updateConveyors } from './updateConveyors';
import { updateJunctions } from './updateJunctions';
import { updateRouters } from './updateRouters';

function trace(entities: Entity[], startId: number, frames: number): Point[] {
  const items: ConveyorItems = new Map([[startId, [{ type: ITEM_COPPER, progress: 0 }]]]);
  const path: Point[] = [];
  for (let frame = 0; frame < frames; frame++) {
    updateConveyors(entities, items, new Map(), 1 / 60);
    updateJunctions(entities, items, new Map(), 1 / 60);
    updateRouters(entities, items, 1 / 60);
    for (const block of entities) {
      for (const item of items.get(block.id) ?? []) path.push(getItemPosition(block, item, block.rotation));
      for (const [direction, lane] of block.junctionBuffers ?? []) {
        for (const item of lane) path.push(getItemPosition(block, item, direction));
      }
      const arriving = block.routerArrivals ?? [];
      for (const item of arriving) path.push(getItemPosition(block, item, 0));
      if (arriving.length === 0 && (block.routerInventory?.size ?? 0) > 0) {
        path.push(getItemPosition(block, { type: ITEM_COPPER, progress: 0.5 }, 0));
      }
    }
  }
  return path;
}

const longestJump = (path: Point[]): number =>
  Math.max(...path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, p.y - path[i].y)));

const step = (CONVEYOR_SPEED_TILES_PER_SECOND / 60) * TILE_SIZE;

const place = (type: number, x: number, y: number, rotation: number, id: number): Entity => ({
  ...createEntity(type, x, y, rotation),
  id,
});

describe('vật phẩm đi liền mạch', () => {
  it('băng thẳng → khúc rẽ', () => {
    const path = trace(
      [place(BUILDING_CONVEYOR, 1, 1, 1, 1), place(BUILDING_CONVEYOR, 2, 1, 2, 2), place(BUILDING_CONVEYOR, 2, 2, 2, 3)],
      1,
      160,
    );
    expect(longestJump(path)).toBeLessThan(step * 2.5);
    expect(path[path.length - 1].y).toBeGreaterThan(2 * TILE_SIZE);
  });

  it('băng → junction → băng', () => {
    const path = trace(
      [place(BUILDING_CONVEYOR, 1, 1, 1, 1), place(BUILDING_JUNCTION, 2, 1, 0, 2), place(BUILDING_CONVEYOR, 3, 1, 1, 3)],
      1,
      160,
    );
    expect(longestJump(path)).toBeLessThan(step * 2.5);
    expect(path[path.length - 1].x).toBeGreaterThan(3 * TILE_SIZE);
  });

  it('băng → router → băng', () => {
    const path = trace(
      [place(BUILDING_CONVEYOR, 1, 1, 1, 1), place(BUILDING_ROUTER, 2, 1, 1, 2), place(BUILDING_CONVEYOR, 3, 1, 1, 3)],
      1,
      200,
    );
    expect(longestJump(path)).toBeLessThan(step * 2.5);
    expect(path[path.length - 1].x).toBeGreaterThan(3 * TILE_SIZE);
  });
});
