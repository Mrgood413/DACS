import { Assets, Texture } from 'pixi.js';
import { BUILDING_BANNER, BUILDING_CORE, BUILDING_COPPER_WALL, BUILDING_DRILL, BUILDING_ELECTRIC_TURRET, BUILDING_IRON_WALL, BUILDING_JUNCTION, BUILDING_ROUTER, BUILDING_TURRET, ENV_WALL_BUSH, ENV_WALL_GRASS, ENV_WALL_STONE, UNIT_DRONE } from '../config';
import { ENEMY_PART_URLS } from '../entity/enemyParts';

/**
 * Bệ súng dùng chung cho tất cả các loại trụ súng (khi vào game chỉ cần lắp đầu súng lên trên).
 */
export const SHARED_TURRET_BASE_URL = './assets/buildings/turret_base/base.svg';

/**
 * Ảnh chính (hoặc bộ phận chính) của từng loại thực thể theo cấu trúc asset mới:
 * - Công trình: ./assets/buildings/<loại>/<bộ_phận>.svg hoặc .png
 * - Đơn vị người chơi: ./assets/units/<loại>/<bộ_phận>.png
 * - Kẻ thù: ./assets/enemies/<loại>/<bộ_phận>.svg hoặc .png
 * Ảnh gốc phong cách Mindustry (1 ô = 8 px), khi vẽ được co về kích thước thực thể (số ô × TILE_SIZE).
 * Trụ súng: ảnh chính là phần đầu súng (head.svg), lắp lên bệ chung SHARED_TURRET_BASE_URL.
 * Băng chuyền ghép khung và mặt băng từ các SVG riêng.
 * Nhện địch không có trong bảng này: nó được ghép từ 8 bộ phận rời (xem `entity/enemyParts.ts`).
 */
export const ENTITY_TEXTURE_URLS: Record<number, string> = {
  [BUILDING_CORE]: './assets/buildings/core/body.svg',
  [BUILDING_TURRET]: './assets/buildings/turret/head.svg',
  [BUILDING_ELECTRIC_TURRET]: './assets/buildings/arc_turret/head.svg',
  [BUILDING_DRILL]: './assets/buildings/drill/drill.svg',
  [BUILDING_IRON_WALL]: './assets/buildings/iron_wall/body.png',
  [BUILDING_COPPER_WALL]: './assets/buildings/copper_wall/body.png',
  [BUILDING_ROUTER]: './assets/buildings/router/body.svg',
  [BUILDING_JUNCTION]: './assets/buildings/junction/body.svg',
  [BUILDING_BANNER]: './assets/buildings/conveyor/belt.svg',
  [UNIT_DRONE]: './assets/units/drone/body.png',
};

/**
 * Ảnh bệ (vẽ dưới cùng, không xoay) — tất cả các dạng trụ súng dùng chung 1 bệ súng duy nhất.
 */
export const ENTITY_BASE_TEXTURE_URLS: Record<number, string> = {
  [BUILDING_BANNER]: './assets/buildings/conveyor/frame.svg',
  [BUILDING_TURRET]: SHARED_TURRET_BASE_URL,
  [BUILDING_ELECTRIC_TURRET]: SHARED_TURRET_BASE_URL,
};

/** Băng chuyền mới dùng cuộn texture của belt.svg, không cần asset khung hình rời. */
export const CONVEYOR_MOVE_TEXTURE_URLS: Record<number, string> = {};

/** Ảnh tường môi trường. Mỗi loại tường có một thư mục riêng trong public/assets/walls. */
export const ENV_WALL_TEXTURE_URLS: Record<number, string> = {
  [ENV_WALL_STONE]: './assets/walls/stone/stone.png',
  [ENV_WALL_GRASS]: './assets/walls/grass/grass.png',
  [ENV_WALL_BUSH]: './assets/walls/bush/bush.png',
};

/**
 * Tải song song toàn bộ texture trong một bảng đường dẫn vào map tra cứu theo mã.
 * Mục nào tải lỗi thì bỏ qua (không đưa vào map) — phần vẽ sẽ fallback hình vẽ Graphics.
 * @param urls Bảng { mã → đường dẫn sprite }.
 * @returns Map { mã → texture } chỉ chứa các texture tải thành công.
 */
export async function loadTextureMap(urls: Record<number, string>): Promise<Map<number, Texture>> {
  const textures = new Map<number, Texture>();
  await Promise.all(
    Object.entries(urls).map(async ([id, url]) => {
      try {
        const texture = await Assets.load<Texture>(url);
        // Giữ nét pixel art cho sprite nhỏ (8 px) và lọc mượt + mipmap cho tile vector độ phân giải cao (128 px).
        const isHighRes = texture.width >= 64;
        texture.source.scaleMode = isHighRes ? 'linear' : 'nearest';
        texture.source.autoGenerateMipmaps = isHighRes;
        textures.set(Number(id), texture);
      } catch {
        // Bỏ qua — mã này sẽ fallback hình vẽ Graphics.
      }
    }),
  );
  return textures;
}

/**
 * Tải toàn bộ bộ phận rời của kẻ địch (thân, mắt, 6 chân) để ghép thành một con trong `drawEntity`.
 * Ảnh vector 96×64 nên dùng lọc mượt, không dùng nearest như sprite pixel 8 px.
 * Thiếu ảnh nào thì bỏ qua ảnh đó; `drawEntity` sẽ fallback khi không đủ bộ.
 * @returns Map { đường dẫn → texture } chỉ chứa các ảnh tải thành công.
 */
export async function loadEnemyPartTextures(): Promise<Map<string, Texture>> {
  const textures = new Map<string, Texture>();
  await Promise.all(
    ENEMY_PART_URLS.map(async (url) => {
      try {
        const texture = await Assets.load<Texture>(url);
        texture.source.scaleMode = 'linear';
        texture.source.autoGenerateMipmaps = true;
        textures.set(url, texture);
      } catch {
        // Bỏ qua — thiếu bộ phận thì nhện fallback hình vẽ.
      }
    }),
  );
  return textures;
}
