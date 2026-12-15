import { CAMERA_SPEED, TILE_SIZE } from '../config';
import type { Camera, Direction } from '../types';

export function moveCamera(
  camera: Camera,
  direction: Direction,
  deltaSeconds: number,
  map: { width: number; height: number },
  zoom = 1,
): Camera {
  const speed = CAMERA_SPEED / zoom;
  const x = camera.x + direction.x * speed * deltaSeconds;
  const y = camera.y + direction.y * speed * deltaSeconds;
  return {
    x: Math.max(0, Math.min(map.width * TILE_SIZE, x)),
    y: Math.max(0, Math.min(map.height * TILE_SIZE, y)),
  };
}
