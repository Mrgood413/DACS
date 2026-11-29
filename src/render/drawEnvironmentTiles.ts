import { Graphics } from 'pixi.js';
import {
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

/**
 * Vẽ toàn bộ ô địa hình của map môi trường và đường lưới giữa các ô.
 * Màu nền lấy từ getTerrainColor (bảng màu artstyle.png); mỗi loại ô có chi tiết nhỏ
 * vẽ đè theo artstyle: cỏ = đốm cỏ tối, quặng sắt = đá sáng, quặng đồng = cục quặng cam,
 * cát = đốm cát, nước = gợn sóng ngang.
 * @param map Map môi trường từ createEnvironmentMap.
 * @returns Graphics đã vẽ xong, góc trên-trái của ô (0, 0) ở toạ độ (0, 0).
 */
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
  graphics.stroke({ width: GRID_LINE_WIDTH, color: GRID_LINE_COLOR });

  return graphics;
}

/**
 * Vẽ chi tiết nhỏ của một ô địa hình theo artstyle.png (nằm trọn trong ô, không đè lưới).
 * @param graphics Graphics để vẽ vào.
 * @param px Toạ độ pixel góc trên-trái của ô (trục ngang).
 * @param py Toạ độ pixel góc trên-trái của ô (trục dọc).
 * @param terrainId Mã địa hình của ô.
 */
function drawTerrainDetail(graphics: Graphics, px: number, py: number, terrainId: number): void {
  switch (terrainId) {
    case TERRAIN_GRASS:
    case TERRAIN_SAND:
    case TERRAIN_WATER:
      // Nền phẳng đồng nhất theo thiết kế Figma.
      break;

    case TERRAIN_IRON_ORE:
      // Phủ nền cỏ phía dưới rồi đặt các khối sắt bo góc viền #4F4B42 lên trên.
      graphics.rect(px, py, TILE_SIZE, TILE_SIZE).fill(0x76b947);
      graphics.roundRect(px + 4, py + 4, 8, 8, 2).fill(0x748ea4).stroke({ width: 1.2, color: 0x4f4b42 });
      graphics.roundRect(px + 19, py + 4, 7, 7, 1.5).fill(0x94b0c7).stroke({ width: 1.2, color: 0x4f4b42 });
      graphics.roundRect(px + 11, py + 11, 10, 10, 2).fill(0x748ea4).stroke({ width: 1.2, color: 0x4f4b42 });
      graphics.roundRect(px + 4, py + 19, 7, 7, 1.5).fill(0x94b0c7).stroke({ width: 1.2, color: 0x4f4b42 });
      graphics.roundRect(px + 20, py + 19, 8, 8, 2).fill(0x748ea4).stroke({ width: 1.2, color: 0x4f4b42 });
      break;

    case TERRAIN_COPPER_ORE:
      // Phủ nền cỏ phía dưới rồi đặt các khối đồng cam viền #4F4B42 lên trên.
      graphics.rect(px, py, TILE_SIZE, TILE_SIZE).fill(0x76b947);
      graphics.circle(px + 8, py + 8, 4).fill(0xd97a38).stroke({ width: 1.2, color: 0x4f4b42 });
      graphics.circle(px + 23, py + 7, 3.5).fill(0xee9958).stroke({ width: 1.2, color: 0x4f4b42 });
      graphics.circle(px + 16, py + 16, 5.5).fill(0xd97a38).stroke({ width: 1.2, color: 0x4f4b42 });
      graphics.circle(px + 7, py + 23, 3.5).fill(0xee9958).stroke({ width: 1.2, color: 0x4f4b42 });
      graphics.circle(px + 24, py + 23, 4).fill(0xd97a38).stroke({ width: 1.2, color: 0x4f4b42 });
      break;
  }
}
