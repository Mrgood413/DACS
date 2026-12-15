import type { Camera } from '../types';

export function applyCamera(
  world: { x: number; y: number; scale?: { set: (x: number, y?: number) => void } },
  camera: Camera,
  screenWidth: number,
  screenHeight: number,
  zoom = 1,
): void {
  world.scale?.set(zoom);
  world.x = Math.round(screenWidth / 2 - camera.x * zoom);
  world.y = Math.round(screenHeight / 2 - camera.y * zoom);
}
