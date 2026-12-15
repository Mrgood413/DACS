import { Graphics } from 'pixi.js';
import { BORDER_COLOR, MINIMAP_BACKGROUND_COLOR, TILE_SIZE } from '../config';
import type { EnvironmentMap } from '../types';
import { getMinimapScale } from './getMinimapScale';
import { getTerrainColor } from '../map/getTerrainColor';
import { getEnvironmentWallAppearance } from '../map/getEnvironmentWallAppearance';

export function drawMinimap(map: EnvironmentMap, maxSize?: number): Graphics {
  const scale = getMinimapScale(map, maxSize);
  const tilePx = TILE_SIZE * scale;
  const width = map.width * tilePx;
  const height = map.height * tilePx;

  const graphics = new Graphics();

  graphics.rect(-2, -2, width + 4, height + 4).fill(MINIMAP_BACKGROUND_COLOR);

  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const index = y * map.width + x;
      const wall = getEnvironmentWallAppearance(map.wall[index] ?? 0);
      const color = wall !== null ? wall.color : getTerrainColor(map.terrain[index] ?? 0);
      graphics.rect(x * tilePx, y * tilePx, tilePx, tilePx).fill(color);
    }
  }

  graphics.rect(0, 0, width, height).stroke({ width: 1, color: BORDER_COLOR });

  return graphics;
}
