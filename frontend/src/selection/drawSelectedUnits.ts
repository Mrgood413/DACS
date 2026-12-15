import type { Graphics } from 'pixi.js';
import { TILE_SIZE, UNIT_SELECTED_COLOR } from '../config';
import type { Entity } from '../types';

export function drawSelectedUnits(graphics: Graphics, entities: Entity[], selectedIds: number[]): void {
  graphics.clear();
  for (const entity of entities) {
    if (!selectedIds.includes(entity.id)) {
      continue;
    }
    graphics
      .rect(entity.x * TILE_SIZE - 2, entity.y * TILE_SIZE - 2, entity.width * TILE_SIZE + 4, entity.height * TILE_SIZE + 4)
      .stroke({ width: 2, color: UNIT_SELECTED_COLOR });
  }
}
