import type { Camera } from '../types';

export function getMouseWorldPosition(
  mouseX: number,
  mouseY: number,
  world: { x: number; y: number; scale?: { x: number; y: number } },
  zoom?: number,
): { x: number; y: number } {
  const scaleX = zoom ?? world.scale?.x ?? 1;
  const scaleY = zoom ?? world.scale?.y ?? 1;
  return {
    x: (mouseX - world.x) / scaleX,
    y: (mouseY - world.y) / scaleY,
  };
}
