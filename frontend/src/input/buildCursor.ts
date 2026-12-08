import { CURSOR_LOCK_PIXELS } from '../config';
import type { Point } from '../types';

/** Ô xem trước đã được dịch bằng WASD: giữ nguyên cho tới khi chuột di chuyển khỏi điểm (screenX, screenY). */
export type CursorLock = { screenX: number; screenY: number; tile: Point };

/** Ô đang khoá nếu chuột (hoặc điểm click) vẫn ở chỗ cũ, ngược lại null (bám theo chuột). */
export function getLockedTile(lock: CursorLock | null, screenX: number, screenY: number): Point | null {
  if (lock === null || Math.hypot(screenX - lock.screenX, screenY - lock.screenY) > CURSOR_LOCK_PIXELS) {
    return null;
  }
  return lock.tile;
}

/**
 * Dịch ô xem trước đi (dx, dy) ô, không ra ngoài map.
 * @param hovered Ô đang nằm dưới chuột, dùng làm điểm bắt đầu khi chưa khoá.
 */
export function nudgeCursor(
  lock: CursorLock | null,
  screenX: number,
  screenY: number,
  hovered: Point,
  dx: number,
  dy: number,
  map: { width: number; height: number },
): CursorLock {
  const locked = getLockedTile(lock, screenX, screenY);
  const from = locked ?? hovered;
  return {
    screenX: locked !== null && lock !== null ? lock.screenX : screenX,
    screenY: locked !== null && lock !== null ? lock.screenY : screenY,
    tile: {
      x: Math.max(0, Math.min(map.width - 1, from.x + dx)),
      y: Math.max(0, Math.min(map.height - 1, from.y + dy)),
    },
  };
}
