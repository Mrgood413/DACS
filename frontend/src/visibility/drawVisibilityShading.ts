import { VISIBILITY_SHADE_ALPHA, TILE_SIZE } from '../config';
import type { EnvironmentMap } from '../types';
import type { Graphics } from 'pixi.js';

export function drawVisibilityShading(
  graphics: Graphics,
  map: Pick<EnvironmentMap, 'width' | 'height'>,
  visibility: Uint8Array,
  tilePixelSize = TILE_SIZE,
): void {
  graphics.clear();
  for (let y = 0; y < map.height; y++) {
    let hiddenStart = -1;
    for (let x = 0; x <= map.width; x++) {
      const hidden = x < map.width && visibility[y * map.width + x] !== 1;
      if (hidden && hiddenStart === -1) {
        hiddenStart = x;
      } else if (!hidden && hiddenStart !== -1) {
        graphics.rect(
          hiddenStart * tilePixelSize,
          y * tilePixelSize,
          (x - hiddenStart) * tilePixelSize,
          tilePixelSize,
        );
        hiddenStart = -1;
      }
    }
  }
  graphics.fill({ color: 0x000000, alpha: VISIBILITY_SHADE_ALPHA });
}
