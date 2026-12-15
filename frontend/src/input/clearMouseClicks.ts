import type { MouseClicks } from '../types';

export function clearMouseClicks(clicks: MouseClicks): void {
  clicks.leftReleased = false;
  clicks.rightPressed = false;
  clicks.escapePressed = false;
  clicks.rotateDelta = 0;
}
