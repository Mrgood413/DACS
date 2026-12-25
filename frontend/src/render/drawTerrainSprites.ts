import { Container, Graphics, Sprite } from 'pixi.js';
import type { Texture } from 'pixi.js';
import { loadTextureMap } from './loadGameTextures';
import {
  GRID_LINE_ALPHA,
  GRID_LINE_COLOR,
  GRID_LINE_WIDTH,
  TERRAIN_COAL_ORE,
  TERRAIN_COPPER_ORE,
  TERRAIN_CRYSTAL_ORE,
  TERRAIN_GRASS,
  TERRAIN_IRON_ORE,
  TERRAIN_SAND,
  TERRAIN_WATER,
  TILE_SIZE,
} from '../config';
import type { EnvironmentMap } from '../types';
import { isOreTerrain } from '../map/isOreTerrain';

export const TERRAIN_TEXTURE_URLS: Record<number, string> = {
  [TERRAIN_GRASS]: './assets/terrain/grass/grass.svg',
  [TERRAIN_IRON_ORE]: './assets/terrain/iron_ore/iron_ore.svg',
  [TERRAIN_COPPER_ORE]: './assets/terrain/copper_ore/copper_ore.svg',
  [TERRAIN_COAL_ORE]: './assets/terrain/coal_ore/coal_ore.svg',
  [TERRAIN_CRYSTAL_ORE]: './assets/terrain/crystal_ore/crystal_ore.svg',
  [TERRAIN_SAND]: './assets/terrain/sand/sand.svg',
  [TERRAIN_WATER]: './assets/terrain/water/water.svg',
};

export async function drawTerrainSprites(map: EnvironmentMap): Promise<Container> {
  const textures = await loadTextureMap(TERRAIN_TEXTURE_URLS);
  return buildTerrainSprites(map, (terrainId) => textures.get(terrainId));
}

export function buildTerrainSprites(map: EnvironmentMap, getTexture: (terrainId: number) => Texture | undefined): Container {
  const container = new Container();
  const baseLayer = new Container();
  const oreLayer = new Container();

  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const terrainId = map.terrain[y * map.width + x];
      const px = x * TILE_SIZE;
      const py = y * TILE_SIZE;
      const baseTerrainId = isOreTerrain(terrainId) ? TERRAIN_GRASS : terrainId;
      const baseTexture = getTexture(baseTerrainId);
      if (baseTexture !== undefined) {
        const sprite = new Sprite(baseTexture);
        sprite.position.set(px, py);
        sprite.width = TILE_SIZE;
        sprite.height = TILE_SIZE;
        baseLayer.addChild(sprite);
      }

      if (isOreTerrain(terrainId)) {
        const oreTexture = getTexture(terrainId);
        if (oreTexture !== undefined) {
          const sprite = new Sprite(oreTexture);
          sprite.position.set(px, py);
          sprite.width = TILE_SIZE;
          sprite.height = TILE_SIZE;
          oreLayer.addChild(sprite);
        }
      }
    }
  }
  container.addChild(baseLayer, oreLayer);

  const grid = new Graphics();
  for (let i = 0; i <= map.width; i++) {
    grid.moveTo(i * TILE_SIZE, 0).lineTo(i * TILE_SIZE, map.height * TILE_SIZE);
  }
  for (let i = 0; i <= map.height; i++) {
    grid.moveTo(0, i * TILE_SIZE).lineTo(map.width * TILE_SIZE, i * TILE_SIZE);
  }
  grid.stroke({ width: GRID_LINE_WIDTH, color: GRID_LINE_COLOR, alpha: GRID_LINE_ALPHA, pixelLine: true });
  container.addChild(grid);

  return container;
}
