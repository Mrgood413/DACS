import { ENV_WALL_BUSH, ENV_WALL_GRASS, ENV_WALL_NONE, ENV_WALL_STONE } from '../config';
import type { WallAppearance } from '../types';

/**
 * Bảng diện mạo của từng loại tường môi trường — theo thiết kế Figma.
 * - Tường đá: khối vuông xám sáng #9198A2 với viền #464A50.
 * - Cụm cỏ / bụi cây: xanh rêu #589E32.
 * - Tán cây: xanh tán lá #4E8E2C.
 */
const WALL_APPEARANCES: Record<number, WallAppearance> = {
  [ENV_WALL_STONE]: { shape: 'stone', color: 0x9198a2 },
  [ENV_WALL_GRASS]: { shape: 'grass', color: 0x589e32 },
  [ENV_WALL_BUSH]: { shape: 'bush', color: 0x4e8e2c },
};

/**
 * Lấy thông tin hiển thị của tường môi trường.
 * @param wallId Mã tường (ENV_WALL_*).
 * @returns WallAppearance của tường, hoặc null nếu là ENV_WALL_NONE / mã không hợp lệ.
 */
export function getEnvironmentWallAppearance(wallId: number): WallAppearance | null {
  return WALL_APPEARANCES[wallId] ?? null;
}
