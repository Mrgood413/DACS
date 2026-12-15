import { isPointInRect } from '../geometry/isPointInRect';
import type { BuildMenuLayout } from '../types';

export function getBuildMenuSlotAt(layout: BuildMenuLayout, x: number, y: number): number | null {
  for (let i = 0; i < layout.slots.length; i++) {
    const slot = layout.slots[i];
    if (slot !== undefined && isPointInRect(slot, x, y)) {
      return i;
    }
  }
  return null;
}
