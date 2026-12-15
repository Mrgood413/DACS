import type { MouseClicks } from '../types';

export function createMouseClicks(target: EventTarget): MouseClicks {
  const clicks: MouseClicks = {
    leftReleased: false,
    leftX: 0,
    leftY: 0,
    leftShift: false,
    rightPressed: false,
    rightX: 0,
    rightY: 0,
    escapePressed: false,
    rotateDelta: 0,
  };

  target.addEventListener('keydown', (event) => {
    const key = (event as KeyboardEvent).key;
    if (key === 'Escape') {
      clicks.escapePressed = true;
    }
  });

  target.addEventListener('wheel', (event) => {
    const e = event as WheelEvent;
    if (e.deltaY === 0) {
      return;
    }
    clicks.rotateDelta += e.deltaY > 0 ? 1 : -1;
  });

  target.addEventListener('mouseup', (event) => {
    const e = event as MouseEvent;
    if (e.button === 0) {
      clicks.leftReleased = true;
      clicks.leftX = e.clientX;
      clicks.leftY = e.clientY;
      clicks.leftShift = e.shiftKey === true;
    }
  });

  target.addEventListener('mousedown', (event) => {
    const e = event as MouseEvent;
    if (e.button === 2) {
      clicks.rightPressed = true;
      clicks.rightX = e.clientX;
      clicks.rightY = e.clientY;
    }
  });

  return clicks;
}
