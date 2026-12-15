import { Graphics } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { BUILDING_CORE, UNIT_BUG, UNIT_DRONE } from '../config';
import { createEntity } from '../entity/createEntity';
import { drawMinimapEntities } from './drawMinimapEntities';

describe('drawMinimapEntities', () => {
  it('vẽ công trình và quái nhìn thấy, bỏ qua drone và quái trong sương mù', () => {
    const graphics = new Graphics();
    const core = { ...createEntity(BUILDING_CORE, 2, 2), id: 1 };
    const drone = { ...createEntity(UNIT_DRONE, 40, 40), id: 2 };
    const seen = { ...createEntity(UNIT_BUG, 20, 2), id: 3 };
    const hidden = { ...createEntity(UNIT_BUG, 2, 30), id: 4 };
    drawMinimapEntities(graphics, [core, drone, seen, hidden], new Set([3]), 2);
    const bounds = graphics.getLocalBounds();
    expect(bounds.x).toBe(3);
    expect(bounds.maxX).toBeLessThan(80);
    expect(bounds.maxY).toBeLessThan(60);
    expect(bounds.maxX).toBeGreaterThanOrEqual(42);
  });
});
