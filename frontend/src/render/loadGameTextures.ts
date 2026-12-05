import { Assets, Texture } from 'pixi.js';
import {
  BUILDING_BANNER,
  BUILDING_CORE,
  BUILDING_COPPER_WALL,
  BUILDING_DRILL,
  BUILDING_ELECTRIC_TURRET,
  BUILDING_IRON_WALL,
  BUILDING_JUNCTION,
  BUILDING_POWER_NODE,
  BUILDING_ROUTER,
  BUILDING_TURRET,
  BUILDING_WINDMILL,
  ENV_WALL_BUSH,
  ENV_WALL_GRASS,
  ENV_WALL_STONE,
  UNIT_BUG,
  UNIT_DRONE,
  UNIT_SMALL_SPIDER,
} from '../config';

/**
 * Bệ súng dùng chung cho tất cả các loại trụ súng (khi vào game chỉ cần lắp đầu súng lên trên).
 */
export const SHARED_TURRET_BASE_URL = './assets/buildings/turret_base/base.png';

/**
 * Ảnh chính cho từng loại thực thể, lấy từ bộ PNG mới trong thư mục preview.
 * Trụ súng dùng thêm ảnh bệ riêng; các loại còn lại dùng ảnh hoàn chỉnh.
 */
export const ENTITY_TEXTURE_URLS: Record<number, string> = {
  [BUILDING_CORE]: './assets/buildings/core/body.png',
  [BUILDING_TURRET]: './assets/buildings/turret/head.png',
  [BUILDING_ELECTRIC_TURRET]: './assets/buildings/arc_turret/head.png',
  [BUILDING_DRILL]: './assets/buildings/drill/drill.png',
  [BUILDING_IRON_WALL]: './assets/buildings/iron_wall/body.png',
  [BUILDING_COPPER_WALL]: './assets/buildings/copper_wall/body.png',
  [BUILDING_ROUTER]: './assets/buildings/router/body.png',
  [BUILDING_JUNCTION]: './assets/buildings/junction/body.png',
  [BUILDING_BANNER]: './assets/buildings/conveyor/body.png',
  [BUILDING_WINDMILL]: './assets/buildings/windmill/body.png',
  [BUILDING_POWER_NODE]: './assets/buildings/power_node/body.png',
  [UNIT_DRONE]: './assets/units/drone/drone.png',
  [UNIT_BUG]: './assets/enemies/Spider/Spider.png',
  [UNIT_SMALL_SPIDER]: './assets/enemies/Smaller spider/Smaller Spider.png',
};

/**
 * Ảnh bệ (vẽ dưới cùng, không xoay) — tất cả các dạng trụ súng dùng chung 1 bệ súng duy nhất.
 */
export const ENTITY_BASE_TEXTURE_URLS: Record<number, string> = {
  [BUILDING_TURRET]: SHARED_TURRET_BASE_URL,
  [BUILDING_ELECTRIC_TURRET]: SHARED_TURRET_BASE_URL,
};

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
 * @returns Map { mã → texture }.
 */
export async function loadTextureMap(urls: Record<number, string>): Promise<Map<number, Texture>> {
  const textures = new Map<number, Texture>();
  await Promise.all(
    Object.entries(urls).map(async ([id, url]) => {
      const texture = await Assets.load<Texture>(url);
      texture.source.scaleMode = 'nearest';
      texture.source.autoGenerateMipmaps = false;
      textures.set(Number(id), texture);
    }),
  );
  return textures;
}
