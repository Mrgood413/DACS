import { Graphics } from 'pixi.js';
import { MINIMAP_CAMERA_COLOR } from '../config';
import type { Rect } from '../types';

export function drawMinimapCameraRect(graphics: Graphics, rect: Rect): void {
  graphics.clear();
  graphics.rect(rect.x, rect.y, rect.width, rect.height).stroke({ width: 1, color: MINIMAP_CAMERA_COLOR });
}
