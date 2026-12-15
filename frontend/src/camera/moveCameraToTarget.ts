import { CAMERA_SPEED, TILE_SIZE } from '../config';
import type { Camera, CameraTarget } from '../types';

export function moveCameraToTarget(camera: Camera, target: CameraTarget, deltaSeconds: number, map: { width: number; height: number }): Camera {
  const dx = target.x - camera.x;
  const dy = target.y - camera.y;
  const distance = Math.hypot(dx, dy);
  if (distance === 0) {
    return { x: camera.x, y: camera.y };
  }
  const step = Math.min(CAMERA_SPEED * deltaSeconds, distance);
  const x = camera.x + (dx / distance) * step;
  const y = camera.y + (dy / distance) * step;
  return {
    x: Math.max(0, Math.min(map.width * TILE_SIZE, x)),
    y: Math.max(0, Math.min(map.height * TILE_SIZE, y)),
  };
}
