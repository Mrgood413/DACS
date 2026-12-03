import { Container, Sprite, Texture } from 'pixi.js';
import { TILE_SIZE } from '../config';
import type { EnvironmentMap } from '../types';
import { getEnvironmentWallAppearance } from '../map/getEnvironmentWallAppearance';

/**
 * Vẽ các tường môi trường đè lên địa hình (dùng làm lớp riêng phía trên lớp địa hình,
 * nên dữ liệu địa hình bên dưới không bị xoá hay thay đổi).
 * Các loại tường có asset được vẽ bằng sprite; không tự vẽ hình thay thế khi thiếu ảnh.
 * @param map Map môi trường từ createEnvironmentMap.
 * @param getWallTexture Hàm tra texture theo mã tường.
 * @returns Container đã vẽ xong, chỉ chứa các ô có tường (ô không tường thì trống).
 */
export function drawEnvironmentWalls(map: EnvironmentMap, getWallTexture?: (wallId: number) => Texture | undefined): Container {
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
      const texture = getWallTexture?.(wallId);
      if (texture !== undefined) {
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
