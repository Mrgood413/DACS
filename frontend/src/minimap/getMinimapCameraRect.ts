import { TILE_SIZE } from '../config';
import type { Camera, Rect } from '../types';
import { getMinimapScale } from './getMinimapScale';

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function getMinimapCameraRect(
  camera: Camera,
  screenWidth: number,
  screenHeight: number,
  map: { width: number; height: number },
  maxSize?: number,
  zoom = 1,
): Rect {
  const scale = getMinimapScale(map, maxSize);
  const maxX = map.width * TILE_SIZE * scale;
  const maxY = map.height * TILE_SIZE * scale;
  const halfViewW = screenWidth / (2 * zoom);
  const halfViewH = screenHeight / (2 * zoom);
  const left = clamp((camera.x - halfViewW) * scale, 0, maxX);
  const right = clamp((camera.x + halfViewW) * scale, 0, maxX);
  const top = clamp((camera.y - halfViewH) * scale, 0, maxY);
  const bottom = clamp((camera.y + halfViewH) * scale, 0, maxY);
  return { x: left, y: top, width: right - left, height: bottom - top };
}
