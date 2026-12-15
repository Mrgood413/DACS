import { SELECTION_DRAG_THRESHOLD } from '../config';

export function isClickRelease(startX: number, startY: number, endX: number, endY: number): boolean {
  return Math.hypot(endX - startX, endY - startY) <= SELECTION_DRAG_THRESHOLD;
}
