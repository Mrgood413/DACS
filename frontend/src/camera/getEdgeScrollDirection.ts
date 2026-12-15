import { EDGE_SCROLL_MARGIN } from '../config';
import type { Direction, Mouse } from '../types';

export function getEdgeScrollDirection(mouse: Mouse, screenWidth: number, screenHeight: number): Direction {
  if (!mouse.inside || mouse.leftDown) {
    return { x: 0, y: 0 };
  }
  let x = 0;
  if (mouse.x < EDGE_SCROLL_MARGIN) {
    x = -1;
  } else if (mouse.x >= screenWidth - EDGE_SCROLL_MARGIN) {
    x = 1;
  }
  let y = 0;
  if (mouse.y < EDGE_SCROLL_MARGIN) {
    y = -1;
  } else if (mouse.y >= screenHeight - EDGE_SCROLL_MARGIN) {
    y = 1;
  }
  return { x, y };
}
