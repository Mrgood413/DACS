import { Container, Sprite, Texture } from 'pixi.js';
import { TILE_SIZE } from '../config';
import type { EnvironmentMap } from '../types';
import { isOreTerrain } from '../map/isOreTerrain';
import { getEnvironmentWallAppearance } from '../map/getEnvironmentWallAppearance';

export function drawEnvironmentWalls(
  map: EnvironmentMap,
  getWallTexture?: (wallId: number) => Texture | undefined,
  getOreTexture?: (terrainId: number) => Texture | undefined,
): Container {
  const container = new Container();

  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const wallId = map.wall[y * map.width + x];
      const appearance = getEnvironmentWallAppearance(wallId);
      if (appearance === null) {
        continue;
      }
      const px = x * TILE_SIZE;
      const py = y * TILE_SIZE;
      const terrainId = map.terrain[y * map.width + x];
      const oreTexture = isOreTerrain(terrainId) ? getOreTexture?.(terrainId) : undefined;
      for (const texture of [getWallTexture?.(wallId), oreTexture]) {
        if (texture === undefined) {
          continue;
        }
        const sprite = new Sprite(texture);
        sprite.position.set(px, py);
        sprite.width = TILE_SIZE;
        sprite.height = TILE_SIZE;
        container.addChild(sprite);
      }
    }
  }

  return container;
}
