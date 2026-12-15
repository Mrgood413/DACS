import { Assets, Texture } from 'pixi.js';
import { ENV_WALL_BUSH, ENV_WALL_GRASS, ENV_WALL_STONE } from '../config';
import { getAllArtKeys, getArtUrl } from './buildingArt';


export const ENV_WALL_TEXTURE_URLS: Record<number, string> = {
  [ENV_WALL_STONE]: './assets/terrain/stone_wall/stone_wall.png',
  [ENV_WALL_GRASS]: './assets/terrain/grass_wall/grass_wall.png',
  [ENV_WALL_BUSH]: './assets/terrain/bush_wall/bush_wall.png',
};

export async function loadTextureMap(
  urls: Record<number, string>,
  smoothIds: ReadonlySet<number> = new Set(),
): Promise<Map<number, Texture>> {
  const textures = new Map<number, Texture>();
  await Promise.all(
    Object.entries(urls).map(async ([id, url]) => {
      const texture = await Assets.load<Texture>(url);
      texture.source.scaleMode = smoothIds.has(Number(id)) ? 'linear' : 'nearest';
      texture.source.autoGenerateMipmaps = false;
      textures.set(Number(id), texture);
    }),
  );
  return textures;
}

export async function loadArtTextures(): Promise<Map<string, Texture>> {
  const textures = new Map<string, Texture>();
  await Promise.all(
    getAllArtKeys().map(async (key) => {
      const texture = await Assets.load<Texture>(getArtUrl(key));
      texture.source.scaleMode = key.startsWith('enemies/') ? 'linear' : 'nearest';
      texture.source.autoGenerateMipmaps = false;
      textures.set(key, texture);
    }),
  );
  return textures;
}
