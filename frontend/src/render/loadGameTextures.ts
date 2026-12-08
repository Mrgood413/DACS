import { Assets, Texture } from 'pixi.js';
import { ENV_WALL_BUSH, ENV_WALL_GRASS, ENV_WALL_STONE } from '../config';
import { getAllArtKeys, getArtUrl } from './buildingArt';


/** Ảnh tường môi trường. Mỗi loại tường có một thư mục riêng trong public/assets/walls. */
export const ENV_WALL_TEXTURE_URLS: Record<number, string> = {
  [ENV_WALL_STONE]: './assets/walls/stone/stone.png',
  [ENV_WALL_GRASS]: './assets/walls/grass/grass.png',
  [ENV_WALL_BUSH]: './assets/walls/bush/bush.png',
};

/**
 * Tải song song toàn bộ texture trong một bảng đường dẫn vào map tra cứu theo mã.
 * Thiếu asset thì báo lỗi thay vì để đối tượng biến mất hoặc dùng hình vẽ thay thế.
 * @param urls Bảng { mã → đường dẫn sprite }.
 * @param smoothIds Các mã dùng lọc linear (ảnh quay tròn); còn lại giữ nét pixel (nearest).
 * @returns Map { mã → texture }.
 */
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

/**
 * Tải toàn bộ ảnh công trình, đơn vị và kẻ địch (xem buildingArt.ts) vào một map tra theo khoá.
 * Ảnh đúng cỡ trong game (32 px mỗi ô) nên dùng nearest cho nét pixel, không bị mờ khi phóng to.
 * Thiếu asset thì báo lỗi thay vì để đối tượng biến mất hoặc dùng hình vẽ thay thế.
 * @returns Map { khoá ảnh → texture }.
 */
export async function loadArtTextures(): Promise<Map<string, Texture>> {
  const textures = new Map<string, Texture>();
  await Promise.all(
    getAllArtKeys().map(async (key) => {
      const texture = await Assets.load<Texture>(getArtUrl(key));
      // Nhện được xoay và thu nhỏ liên tục nên lọc linear cho đỡ vỡ hình.
      texture.source.scaleMode = key.startsWith('enemies/') ? 'linear' : 'nearest';
      texture.source.autoGenerateMipmaps = false;
      textures.set(key, texture);
    }),
  );
  return textures;
}
