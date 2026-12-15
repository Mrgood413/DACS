import { SELECTION_DRAG_THRESHOLD } from '../config';
import type { Mouse, MouseAction } from '../types';

export function getMouseAction(mouse: Mouse): MouseAction {
  if (!mouse.leftDown) {
    return 'NONE';
  }
  const dx = mouse.x - mouse.dragStartX;
  const dy = mouse.y - mouse.dragStartY;
  const distance = Math.hypot(dx, dy);
  if (distance <= SELECTION_DRAG_THRESHOLD) {
    return 'CLICK_PENDING';
  }
  return 'DRAGGING';
}
