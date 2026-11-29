import type { Camera } from '../types';

/**
 * Chuyển toạ độ chuột trên màn hình thành toạ độ trong thế giới game.
 * @param mouseX Toạ độ x của chuột trên màn hình (pixel).
 * @param mouseY Toạ độ y của chuột trên màn hình (pixel).
 * @param world Vị trí thế giới game đang được dời (world.x, world.y từ applyCamera).
 * @returns Toạ độ thế giới game tương ứng điểm chuột.
 */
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
