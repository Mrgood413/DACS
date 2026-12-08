import { describe, expect, it } from 'vitest';
import {
  BUILDING_BANNER,
  BUILDING_CORE,
  BUILDING_JUNCTION,
  BUILDING_TURRET,
  ITEM_COPPER,
  TILE_SIZE,
  TURRET_COPPER_PER_AMMO,
} from '../config';
import { createEntity } from '../entity/createEntity';
import type { ConveyorItems } from '../types';
import { getItemCovers, subtractRects } from './itemCover';
import { updateSinkingItems, type SinkingItem } from './sinkingItems';
import { updateConveyors } from './updateConveyors';

const area = (rects: { width: number; height: number }[]) =>
  rects.reduce((sum, rect) => sum + rect.width * rect.height, 0);

describe('vật phẩm chui xuống dưới công trình', () => {
  it('junction và nhà chính có vùng che, băng chuyền thì không', () => {
    const covers = getItemCovers([
      createEntity(BUILDING_BANNER, 0, 0),
      createEntity(BUILDING_JUNCTION, 1, 0),
      createEntity(BUILDING_CORE, 3, 0),
    ]);
    expect(covers).toEqual([
      { x: TILE_SIZE + 3, y: 3, width: TILE_SIZE - 6, height: TILE_SIZE - 6 },
      { x: 3 * TILE_SIZE + 4, y: 4, width: 3 * TILE_SIZE - 8, height: 3 * TILE_SIZE - 8 },
    ]);
  });

  it('chỉ còn phần ló ra ngoài vùng che', () => {
    const cover = { x: 10, y: 0, width: 20, height: 20 };
    expect(area(subtractRects({ x: 0, y: 0, width: 8, height: 8 }, [cover]))).toBe(64); // chưa chạm
    expect(area(subtractRects({ x: 6, y: 6, width: 8, height: 8 }, [cover]))).toBe(32); // chui một nửa
    expect(subtractRects({ x: 15, y: 6, width: 8, height: 8 }, [cover])).toEqual([]); // khuất hẳn
  });

  it('item giao cho trụ súng được tính ngay, hình trôi tiếp tới giữa ô rồi biến mất', () => {
    const conveyor = createEntity(BUILDING_BANNER, 0, 0, 1);
    const turret = createEntity(BUILDING_TURRET, 1, 0);
    turret.id = 1;
    turret.ammoCharge = TURRET_COPPER_PER_AMMO - 1;
    const items: ConveyorItems = new Map([[conveyor.id, [{ type: ITEM_COPPER, progress: 1 }]]]);
    const sinking: SinkingItem[] = [];

    updateConveyors([conveyor, turret], items, new Map(), 0.01, sinking);
    expect(turret.ammo).toBe(1);
    expect(sinking).toHaveLength(1);

    updateSinkingItems(sinking, 0.1);
    expect(sinking).toHaveLength(1);
    updateSinkingItems(sinking, 1);
    expect(sinking).toHaveLength(0);
  });
});
