import { Graphics } from 'pixi.js';
import {
  GRID_LINE_ALPHA,
  GRID_LINE_COLOR,
  GRID_LINE_WIDTH,
  TERRAIN_COPPER_ORE,
  TERRAIN_GRASS,
  TERRAIN_IRON_ORE,
  TERRAIN_SAND,
  TERRAIN_WATER,
  TILE_SIZE,
} from '../config';
import type { EnvironmentMap } from '../types';
import { getTerrainColor } from '../map/getTerrainColor';

export function drawEnvironmentTiles(map: EnvironmentMap): Graphics {
  const graphics = new Graphics();

  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const terrainId = map.terrain[y * map.width + x];
      const px = x * TILE_SIZE;
      const py = y * TILE_SIZE;
      graphics.rect(px, py, TILE_SIZE, TILE_SIZE).fill(getTerrainColor(terrainId));
      drawTerrainDetail(graphics, px, py, terrainId);
    }
  }

  for (let i = 0; i <= map.width; i++) {
    graphics.moveTo(i * TILE_SIZE, 0).lineTo(i * TILE_SIZE, map.height * TILE_SIZE);
  }
  for (let i = 0; i <= map.height; i++) {
    graphics.moveTo(0, i * TILE_SIZE).lineTo(map.width * TILE_SIZE, i * TILE_SIZE);
  }
  graphics.stroke({ width: GRID_LINE_WIDTH, color: GRID_LINE_COLOR, alpha: GRID_LINE_ALPHA });

  return graphics;
}

function drawTerrainDetail(graphics: Graphics, px: number, py: number, terrainId: number): void {
  switch (terrainId) {
    case TERRAIN_GRASS:
    case TERRAIN_SAND:
    case TERRAIN_WATER:
      break;

    case TERRAIN_IRON_ORE:
      graphics.rect(px, py, TILE_SIZE, TILE_SIZE).fill(0x76b947);
      graphics.roundRect(px + 4, py + 4, 8, 8, 2).fill(0x748ea4).stroke({ width: 1.2, color: 0x4f4b42 });
      graphics.roundRect(px + 19, py + 4, 7, 7, 1.5).fill(0x94b0c7).stroke({ width: 1.2, color: 0x4f4b42 });
      graphics.roundRect(px + 11, py + 11, 10, 10, 2).fill(0x748ea4).stroke({ width: 1.2, color: 0x4f4b42 });
      graphics.roundRect(px + 4, py + 19, 7, 7, 1.5).fill(0x94b0c7).stroke({ width: 1.2, color: 0x4f4b42 });
      graphics.roundRect(px + 20, py + 19, 8, 8, 2).fill(0x748ea4).stroke({ width: 1.2, color: 0x4f4b42 });
      break;

    case TERRAIN_COPPER_ORE:
      graphics.rect(px, py, TILE_SIZE, TILE_SIZE).fill(0x76b947);
      graphics.circle(px + 8, py + 8, 4).fill(0xd97a38).stroke({ width: 1.2, color: 0x4f4b42 });
      graphics.circle(px + 23, py + 7, 3.5).fill(0xee9958).stroke({ width: 1.2, color: 0x4f4b42 });
      graphics.circle(px + 16, py + 16, 5.5).fill(0xd97a38).stroke({ width: 1.2, color: 0x4f4b42 });
      graphics.circle(px + 7, py + 23, 3.5).fill(0xee9958).stroke({ width: 1.2, color: 0x4f4b42 });
      graphics.circle(px + 24, py + 23, 4).fill(0xd97a38).stroke({ width: 1.2, color: 0x4f4b42 });
      break;
  }
}
