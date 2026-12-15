import { Graphics } from 'pixi.js';
import { SELECTION_COLOR, SELECTION_FILL_ALPHA } from '../config';
import type { Rect } from '../types';

export function drawSelectionBox(graphics: Graphics, rect: Rect | null): void {
  graphics.clear();
  if (rect === null) {
    return;
  }
  graphics
    .rect(rect.x, rect.y, rect.width, rect.height)
    .fill({ color: SELECTION_COLOR, alpha: SELECTION_FILL_ALPHA })
    .stroke({ width: 1, color: SELECTION_COLOR });
}
