import {
  TERRAIN_COPPER_ORE,
  TERRAIN_GRASS,
  TERRAIN_IRON_ORE,
  TERRAIN_SAND,
  TERRAIN_WATER,
  UNKNOWN_TILE_COLOR,
} from '../config';

/**
 * Bảng màu của từng loại địa hình — theo thiết kế Figma.
 * - Cỏ: #76B947.
 * - Quặng sắt: #748EA4.
 * - Quặng đồng: #D97A38.
 * - Cát: #E3CF8E.
 * - Nước: #4E9ED6.
 */
const TERRAIN_COLORS: Record<number, number> = {
  [TERRAIN_GRASS]: 0x76b947,
  [TERRAIN_IRON_ORE]: 0x748ea4,
  [TERRAIN_COPPER_ORE]: 0xd97a38,
  [TERRAIN_SAND]: 0xe3cf8e,
  [TERRAIN_WATER]: 0x4e9ed6,
};

/**
 * Trả về màu hiển thị của từng loại địa hình.
 * @param terrainId Mã địa hình (TERRAIN_*).
 * @returns Màu 0xRRGGBB, hoặc UNKNOWN_TILE_COLOR (hồng tím) nếu mã không hợp lệ.
 */
export function getTerrainColor(terrainId: number): number {
  return TERRAIN_COLORS[terrainId] ?? UNKNOWN_TILE_COLOR;
}
